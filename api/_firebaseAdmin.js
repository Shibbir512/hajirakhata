import admin from 'firebase-admin';
import { getFirestore, FieldValue } from 'firebase-admin/firestore';
import { readFileSync } from 'node:fs';

const SUPER_ADMIN_EMAILS = ['shibbir.ahma.2025@gmail.com'];
const ANDROID_NOTIFICATION_CHANNEL_ID = 'hajirakhata_alerts';

let cachedDatabaseId = null;

function getFirestoreDatabaseId() {
  if (cachedDatabaseId !== null) return cachedDatabaseId;

  if (process.env.FIREBASE_FIRESTORE_DATABASE_ID) {
    cachedDatabaseId = process.env.FIREBASE_FIRESTORE_DATABASE_ID;
    return cachedDatabaseId;
  }

  try {
    const raw = readFileSync(new URL('../firebase-applet-config.json', import.meta.url), 'utf8');
    const parsed = JSON.parse(raw);
    cachedDatabaseId = parsed.firestoreDatabaseId || '(default)';
  } catch {
    cachedDatabaseId = '(default)';
  }
  return cachedDatabaseId;
}

export function getFirebaseAdminContext() {
  const rawKey = process.env.FIREBASE_SERVICE_ACCOUNT_KEY || process.env.FIREBASE_SERVICE_ACCOUNT;
  if (!rawKey) {
    throw new Error('Missing FIREBASE_SERVICE_ACCOUNT_KEY environment variable');
  }

  if (!admin.apps.length) {
    const serviceAccount = typeof rawKey === 'string' ? JSON.parse(rawKey) : rawKey;
    admin.initializeApp({
      credential: admin.credential.cert(serviceAccount),
    });
  }

  const app = admin.app();
  const databaseId = getFirestoreDatabaseId();
  const db = databaseId && databaseId !== '(default)' ? getFirestore(app, databaseId) : getFirestore(app);
  const messaging = admin.messaging(app);
  const auth = admin.auth(app);

  return { app, db, messaging, auth };
}

const ALLOWED_ORIGINS = new Set([
  'https://hajirakhata.vercel.app',
  'https://localhost',
  'http://localhost',
  'capacitor://localhost',
]);

export function applyCorsHeaders(req, res) {
  const origin = req.headers?.origin;
  if (origin && (ALLOWED_ORIGINS.has(origin) || /^http:\/\/localhost(:\d+)?$/.test(origin) || /^https:\/\/hajirakhata.*\.vercel\.app$/.test(origin))) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
  }
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
}

export function isSuperAdminEmail(email) {
  return typeof email === 'string' && SUPER_ADMIN_EMAILS.includes(email.toLowerCase());
}

export async function isOrgPushAllowed(db, orgId) {
  if (!orgId || typeof orgId !== 'string') {
    return { allowed: false, reason: 'Invalid organization ID' };
  }

  const allowlistRaw = process.env.ALLOWED_PUSH_ORG_IDS;
  if (allowlistRaw && allowlistRaw.trim()) {
    const allowedIds = new Set(
      allowlistRaw
        .split(',')
        .map((id) => id.trim())
        .filter(Boolean)
    );
    if (!allowedIds.has(orgId)) {
      return { allowed: false, reason: 'Push notifications are restricted to approved organizations only.' };
    }
  }

  const orgSnap = await db.collection('organizations').doc(orgId).get();
  if (!orgSnap.exists) {
    return { allowed: false, reason: 'Organization not found.' };
  }

  const orgData = orgSnap.data() || {};
  if (orgData.isBlocked === true) {
    return { allowed: false, reason: 'Organization is blocked.' };
  }
  if (orgData.status === 'pending' || orgData.status === 'rejected' || orgData.isApproved === false) {
    return { allowed: false, reason: 'Organization is not active.' };
  }
  if (orgData.pushNotificationsAllowed !== true) {
    return { allowed: false, reason: 'Push notifications are not enabled for this organization.' };
  }

  return { allowed: true };
}

export function extractUserFcmTokens(userData) {
  if (!userData || userData.pushNotificationsEnabled === false) {
    return [];
  }

  const tokens = new Set();
  if (Array.isArray(userData.fcmTokens)) {
    for (const token of userData.fcmTokens) {
      if (typeof token === 'string' && token.trim()) {
        tokens.add(token.trim());
      }
    }
  }
  if (typeof userData.fcmToken === 'string' && userData.fcmToken.trim()) {
    tokens.add(userData.fcmToken.trim());
  }
  return Array.from(tokens);
}

export async function sendMulticastWithCleanup({ db, messaging, userDocs, title, body, route }) {
  const tokenToOwners = new Map();

  for (const docSnap of userDocs) {
    const userData = typeof docSnap.data === 'function' ? docSnap.data() : docSnap;
    const userId = docSnap.id;
    const tokens = extractUserFcmTokens(userData);
    for (const token of tokens) {
      if (!tokenToOwners.has(token)) {
        tokenToOwners.set(token, []);
      }
      tokenToOwners.get(token).push({
        userId,
        isPrimaryToken: userData.fcmToken === token,
      });
    }
  }

  const uniqueTokens = Array.from(tokenToOwners.keys());
  if (uniqueTokens.length === 0) {
    return { sentCount: 0, targetTokenCount: 0 };
  }

  let sentCount = 0;
  const staleUpdates = new Map();

  for (let i = 0; i < uniqueTokens.length; i += 500) {
    const chunk = uniqueTokens.slice(i, i + 500);
    const message = {
      notification: { title, body },
      data: {
        ...(route ? { route } : {}),
      },
      android: {
        priority: 'high',
        notification: {
          channelId: ANDROID_NOTIFICATION_CHANNEL_ID,
          sound: 'default',
        },
      },
      tokens: chunk,
    };

    const response = await messaging.sendEachForMulticast(message);
    sentCount += response.successCount;

    if (response.failureCount > 0) {
      response.responses.forEach((resp, idx) => {
        if (resp.success) return;
        const code = resp.error?.code;
        if (
          code === 'messaging/invalid-registration-token' ||
          code === 'messaging/registration-token-not-registered'
        ) {
          const staleToken = chunk[idx];
          const owners = tokenToOwners.get(staleToken) || [];
          for (const owner of owners) {
            if (!staleUpdates.has(owner.userId)) {
              staleUpdates.set(owner.userId, { tokens: [], clearPrimary: false });
            }
            const entry = staleUpdates.get(owner.userId);
            entry.tokens.push(staleToken);
            if (owner.isPrimaryToken) {
              entry.clearPrimary = true;
            }
          }
        }
      });
    }
  }

  if (staleUpdates.size > 0) {
    const entries = Array.from(staleUpdates.entries());
    for (let i = 0; i < entries.length; i += 400) {
      const batch = db.batch();
      const slice = entries.slice(i, i + 400);
      for (const [userId, info] of slice) {
        const updatePayload = {
          fcmTokens: FieldValue.arrayRemove(...info.tokens),
        };
        if (info.clearPrimary) {
          updatePayload.fcmToken = FieldValue.delete();
        }
        batch.update(db.collection('users').doc(userId), updatePayload);
      }
      await batch.commit();
    }
  }

  return { sentCount, targetTokenCount: uniqueTokens.length };
}
