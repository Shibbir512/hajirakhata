import {
  extractUserFcmTokens,
  getFirebaseAdminContext,
  isOrgPushAllowed,
  sendMulticastWithCleanup,
} from './_firebaseAdmin.js';

function getBangladeshDateContext(now = new Date()) {
  const bdOffsetMs = 6 * 60 * 60 * 1000;
  const bdTime = new Date(now.getTime() + bdOffsetMs);
  const currentHours = bdTime.getUTCHours().toString().padStart(2, '0');
  const day = bdTime.getUTCDate().toString().padStart(2, '0');
  const month = (bdTime.getUTCMonth() + 1).toString().padStart(2, '0');
  const year = bdTime.getUTCFullYear().toString();

  const bdDayStartUtcMs =
    Date.UTC(bdTime.getUTCFullYear(), bdTime.getUTCMonth(), bdTime.getUTCDate(), 0, 0, 0, 0) - bdOffsetMs;
  const bdDayEndUtcMs =
    Date.UTC(bdTime.getUTCFullYear(), bdTime.getUTCMonth(), bdTime.getUTCDate(), 23, 59, 59, 999) - bdOffsetMs;

  return {
    currentHours,
    todayFormatted: `${day} ${month} ${year}`,
    isFriday: bdTime.getUTCDay() === 5,
    bdDayStartUtcMs,
    bdDayEndUtcMs,
  };
}

export default async function handler(req, res) {
  if (req.method !== 'GET' && req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  // Disabled by default until explicitly enabled via environment variable
  if (process.env.ENABLE_ATTENDANCE_REMINDER_PUSH !== 'true') {
    return res.status(200).json({
      success: true,
      sentCount: 0,
      message: 'Attendance reminder push notifications are disabled.',
    });
  }

  if (process.env.CRON_SECRET) {
    const authHeader = req.headers?.authorization || '';
    if (authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
      return res.status(401).json({ error: 'Unauthorized cron invocation' });
    }
  }

  try {
    const { db, messaging } = getFirebaseAdminContext();
    const { currentHours, todayFormatted, isFriday, bdDayStartUtcMs, bdDayEndUtcMs } = getBangladeshDateContext();

    if (isFriday && req.query?.includeFriday !== '1') {
      return res.status(200).json({
        success: true,
        sentCount: 0,
        message: 'Skipped daily attendance reminders on Friday.',
      });
    }

    const matchHourOnly = req.query?.matchHour === '1';

    const usersSnapshot = await db
      .collection('users')
      .where('attendanceReminderEnabled', '==', true)
      .get();

    const candidateUsers = usersSnapshot.docs
      .map((docSnap) => ({
        id: docSnap.id,
        ref: docSnap,
        data: docSnap.data(),
        orgId: docSnap.data().organizationId || docSnap.data().orgId || docSnap.data().lastPushOrgId || null,
      }))
      .filter((entry) => {
        if (!entry.orgId) return false;
        if (extractUserFcmTokens(entry.data).length === 0) return false;
        if (matchHourOnly) {
          const reminderHour = entry.data.attendanceReminderTime?.split(':')?.[0];
          return reminderHour === currentHours;
        }
        return true;
      });

    if (candidateUsers.length === 0) {
      return res.status(200).json({
        success: true,
        sentCount: 0,
        message: 'No eligible reminder subscribers found.',
      });
    }

    const uniqueOrgIds = Array.from(new Set(candidateUsers.map((u) => u.orgId)));
    const skippedOrgs = new Set();

    await Promise.all(
      uniqueOrgIds.map(async (currOrgId) => {
        const pushCheck = await isOrgPushAllowed(db, currOrgId);
        if (!pushCheck.allowed) {
          skippedOrgs.add(currOrgId);
          return;
        }

        const [attSnapshot, holidaySnapshot] = await Promise.all([
          db
            .collection('organizations')
            .doc(currOrgId)
            .collection('attendance_sessions')
            .where('date', '==', todayFormatted)
            .limit(1)
            .get(),
          db
            .collection('organizations')
            .doc(currOrgId)
            .collection('holidays')
            .where('endDate', '>=', bdDayStartUtcMs)
            .get(),
        ]);

        const hasHolidayToday = holidaySnapshot.docs.some((docSnap) => {
          const h = docSnap.data();
          return typeof h.startDate === 'number' && h.startDate <= bdDayEndUtcMs;
        });

        if (!attSnapshot.empty || hasHolidayToday) {
          skippedOrgs.add(currOrgId);
        }
      })
    );

    const targetDocs = candidateUsers
      .filter((u) => !skippedOrgs.has(u.orgId))
      .map((u) => u.ref);

    if (targetDocs.length === 0) {
      return res.status(200).json({
        success: true,
        sentCount: 0,
        message: 'No authorized organizations eligible for reminders right now.',
      });
    }

    const { sentCount, targetTokenCount } = await sendMulticastWithCleanup({
      db,
      messaging,
      userDocs: targetDocs,
      title: 'হাজিরা নেওয়ার সময় হয়েছে!',
      body: 'আজ কি হাজিরা নিয়েছেন? শিক্ষার্থীদের দৈনিক উপস্থিতি নেওয়ার সময় হয়েছে।',
      route: '/attendance',
    });

    return res.status(200).json({
      success: true,
      sentCount,
      targetTokenCount,
      message: `Sent ${sentCount} reminders via FCM.`,
    });
  } catch (error) {
    console.error('Cron reminder error:', error);
    return res.status(500).json({ error: error?.message || 'Internal server error' });
  }
}
