import {
  applyCorsHeaders,
  getFirebaseAdminContext,
  isOrgPushAllowed,
  isSuperAdminEmail,
  sendMulticastWithCleanup,
} from './_firebaseAdmin.js';

function getCallerOrgRole(userData, orgId) {
  if (!userData) return null;
  if (userData.roles && typeof userData.roles === 'object' && userData.roles[orgId]) {
    return userData.roles[orgId];
  }
  if ((userData.organizationId === orgId || userData.orgId === orgId) && userData.role) {
    return userData.role;
  }
  return null;
}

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

    const { orgId, title, body, senderName } = req.body || {};
    if (!orgId || !title || !body) {
      return res.status(400).json({ error: 'Missing required fields: orgId, title, body' });
    }

    const callerSnap = await db.collection('users').doc(decodedToken.uid).get();
    const callerData = callerSnap.exists ? callerSnap.data() : null;
    const callerRole = getCallerOrgRole(callerData, orgId);
    const isAuthorized =
      isSuperAdminEmail(decodedToken.email) ||
      callerRole === 'admin' ||
      callerRole === 'super_admin';

    if (!isAuthorized) {
      return res.status(403).json({ error: 'Only organization admins can send announcement pushes' });
    }

    const pushPermission = await isOrgPushAllowed(db, orgId);
    if (!pushPermission.allowed) {
      return res.status(403).json({ error: pushPermission.reason });
    }

    const [byOrgIdSnap, byLegacyOrgSnap, byLastPushOrgSnap] = await Promise.all([
      db.collection('users').where('organizationId', '==', orgId).get(),
      db.collection('users').where('orgId', '==', orgId).get(),
      db.collection('users').where('lastPushOrgId', '==', orgId).get(),
    ]);

    const userDocsMap = new Map();
    for (const snap of [byOrgIdSnap, byLegacyOrgSnap, byLastPushOrgSnap]) {
      for (const docSnap of snap.docs) {
        userDocsMap.set(docSnap.id, docSnap);
      }
    }

    const notificationBody = senderName ? `${senderName}: ${body}` : body;
    const { sentCount, targetTokenCount } = await sendMulticastWithCleanup({
      db,
      messaging,
      userDocs: Array.from(userDocsMap.values()),
      title,
      body: notificationBody,
      route: '/announcements',
    });

    return res.status(200).json({
      success: true,
      sentCount,
      targetTokenCount,
      message: `Sent ${sentCount} notifications.`,
    });
  } catch (error) {
    console.error('Announcement notification error:', error);
    return res.status(500).json({ error: error?.message || 'Internal server error' });
  }
}
