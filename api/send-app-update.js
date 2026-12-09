import {
  applyCorsHeaders,
  getFirebaseAdminContext,
  isSuperAdminEmail,
  sendMulticastWithCleanup,
} from './_firebaseAdmin.js';

export default async function handler(req, res) {
  applyCorsHeaders(req, res);

  if (req.method === 'OPTIONS') {
    return res.status(204).end();
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const { db, messaging, auth } = getFirebaseAdminContext();

    const authHeader = req.headers?.authorization || '';
    const idToken = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
    if (!idToken) {
      return res.status(401).json({ error: 'Missing Authorization bearer token' });
    }

    let decodedToken;
    try {
      decodedToken = await auth.verifyIdToken(idToken);
    } catch {
      return res.status(401).json({ error: 'Invalid or expired auth token' });
    }

    if (!isSuperAdminEmail(decodedToken.email)) {
      return res.status(403).json({ error: 'Only super admins can broadcast app update notifications' });
    }

    const { title, body, route } = req.body || {};
    if (!title || !body) {
      return res.status(400).json({ error: 'Missing required fields: title, body' });
    }

    // Only include organizations explicitly approved for push notifications
    const approvedOrgsSnap = await db
      .collection('organizations')
      .where('pushNotificationsAllowed', '==', true)
      .get();

    const approvedOrgIds = approvedOrgsSnap.docs
      .filter((docSnap) => {
        const d = docSnap.data() || {};
        return d.isBlocked !== true && d.status !== 'pending' && d.status !== 'rejected' && d.isApproved !== false;
      })
      .map((docSnap) => docSnap.id);

    const allowlistRaw = process.env.ALLOWED_PUSH_ORG_IDS;
    const envAllowedSet =
      allowlistRaw && allowlistRaw.trim()
        ? new Set(allowlistRaw.split(',').map((id) => id.trim()).filter(Boolean))
        : null;

    const targetOrgIds = envAllowedSet
      ? approvedOrgIds.filter((id) => envAllowedSet.has(id))
      : approvedOrgIds;

    if (targetOrgIds.length === 0) {
      return res.status(200).json({
        success: true,
        sentCount: 0,
        targetTokenCount: 0,
        message: 'No push-approved organizations found.',
      });
    }

    const userDocsMap = new Map();
    for (let i = 0; i < targetOrgIds.length; i += 10) {
      const orgChunk = targetOrgIds.slice(i, i + 10);
      const [byOrgSnap, byLastPushSnap] = await Promise.all([
        db.collection('users').where('organizationId', '==', orgChunk[0]).get(),
        db.collection('users').where('lastPushOrgId', '==', orgChunk[0]).get(),
      ]);
      for (const snap of [byOrgSnap, byLastPushSnap]) {
        for (const docSnap of snap.docs) {
          userDocsMap.set(docSnap.id, docSnap);
        }
      }
      if (orgChunk.length > 1) {
        const rest = orgChunk.slice(1);
        const [restOrgSnap, restLastPushSnap] = await Promise.all([
          db.collection('users').where('organizationId', 'in', rest).get(),
          db.collection('users').where('lastPushOrgId', 'in', rest).get(),
        ]);
        for (const snap of [restOrgSnap, restLastPushSnap]) {
          for (const docSnap of snap.docs) {
            userDocsMap.set(docSnap.id, docSnap);
          }
        }
      }
    }

    const safeRoute = typeof route === 'string' && route.startsWith('/') && !route.startsWith('//') ? route : '/settings';
    const { sentCount, targetTokenCount } = await sendMulticastWithCleanup({
      db,
      messaging,
      userDocs: Array.from(userDocsMap.values()),
      title,
      body,
      route: safeRoute,
    });

    return res.status(200).json({
      success: true,
      sentCount,
      targetTokenCount,
      message: `Sent ${sentCount} app update notifications.`,
    });
  } catch (error) {
    console.error('App update push error:', error);
    return res.status(500).json({ error: error?.message || 'Internal server error' });
  }
}
