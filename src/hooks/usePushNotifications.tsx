import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Capacitor, type PluginListenerHandle } from '@capacitor/core';
import {
  PushNotifications,
  type ActionPerformed,
  type PushNotificationSchema,
  type Token,
} from '@capacitor/push-notifications';
import { arrayRemove, arrayUnion, deleteField, doc, serverTimestamp, setDoc } from 'firebase/firestore';
import toast from 'react-hot-toast';
import { Bell, X } from 'lucide-react';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { useAuth } from './useAuth';

export type PushPermissionState = 'prompt' | 'prompt-with-rationale' | 'granted' | 'denied' | 'unsupported';

interface PushNotificationContextValue {
  isNative: boolean;
  isAllowedForOrg: boolean;
  permissionStatus: PushPermissionState;
  isRegistered: boolean;
  isRegistering: boolean;
  isEnabled: boolean;
  fcmToken: string | null;
  errorMessage: string | null;
  enablePushNotifications: () => Promise<boolean>;
  disablePushNotifications: () => Promise<void>;
  refreshRegistration: () => Promise<void>;
}

const PUSH_DISABLED_STORAGE_KEY = 'hajirakhata_native_push_disabled';
export const ANDROID_NOTIFICATION_CHANNEL_ID = 'hajirakhata_alerts';

const defaultContextValue: PushNotificationContextValue = {
  isNative: false,
  isAllowedForOrg: false,
  permissionStatus: 'unsupported',
  isRegistered: false,
  isRegistering: false,
  isEnabled: false,
  fcmToken: null,
  errorMessage: null,
  enablePushNotifications: async () => false,
  disablePushNotifications: async () => {},
  refreshRegistration: async () => {},
};

const PushNotificationContext = createContext<PushNotificationContextValue>(defaultContextValue);

function getSafeInternalRoute(rawRoute: unknown): string | null {
  if (typeof rawRoute !== 'string') return null;
  const trimmed = rawRoute.trim();
  if (!trimmed.startsWith('/') || trimmed.startsWith('//')) return null;
  return trimmed;
}

export const PushNotificationProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, orgId, pushNotificationsAllowed } = useAuth();
  const navigate = useNavigate();

  const isNative = Capacitor.isNativePlatform();
  const [permissionStatus, setPermissionStatus] = useState<PushPermissionState>(
    isNative ? 'prompt' : 'unsupported'
  );
  const [isRegistered, setIsRegistered] = useState(false);
  const [isRegistering, setIsRegistering] = useState(false);
  const [isEnabled, setIsEnabled] = useState<boolean>(() => {
    if (!isNative) return false;
    try {
      return localStorage.getItem(PUSH_DISABLED_STORAGE_KEY) !== '1';
    } catch {
      return true;
    }
  });
  const [fcmToken, setFcmToken] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const tokenRef = useRef<string | null>(null);
  const userIdRef = useRef<string | null>(null);
  const orgIdRef = useRef<string | null>(null);
  const navigateRef = useRef(navigate);

  userIdRef.current = user?.uid ?? null;
  orgIdRef.current = orgId ?? null;
  navigateRef.current = navigate;

  const ensureAndroidChannel = useCallback(async () => {
    if (!isNative || Capacitor.getPlatform() !== 'android') return;
    try {
      await PushNotifications.createChannel({
        id: ANDROID_NOTIFICATION_CHANNEL_ID,
        name: 'হাজিরা খাতা নোটিফিকেশন',
        description: 'ঘোষণা, উপস্থিতি রিমাইন্ডার এবং অ্যাপ আপডেট নোটিফিকেশন',
        importance: 5,
        visibility: 1,
        sound: 'default',
        vibration: true,
        lights: true,
      });
    } catch (error) {
      console.warn('Could not create Android notification channel:', error);
    }
  }, [isNative]);

  const persistTokenToFirestore = useCallback(async (uid: string, tokenValue: string) => {
    if (!db) return;
    const userPath = `users/${uid}`;
    try {
      await setDoc(
        doc(db, 'users', uid),
        {
          fcmToken: tokenValue,
          fcmTokens: arrayUnion(tokenValue),
          fcmPlatform: Capacitor.getPlatform(),
          pushNotificationsEnabled: true,
          ...(orgIdRef.current ? { lastPushOrgId: orgIdRef.current } : {}),
          fcmUpdatedAt: serverTimestamp(),
        },
        { merge: true }
      );
    } catch (error) {
      try {
        handleFirestoreError(error, OperationType.UPDATE, userPath);
      } catch {
        // Already logged cleanly via handleFirestoreError; avoid crashing UI
      }
    }
  }, []);

  const registerDevice = useCallback(
    async (requestIfNeeded: boolean): Promise<boolean> => {
      if (!isNative || !user?.uid || !pushNotificationsAllowed) return false;

      setIsRegistering(true);
      setErrorMessage(null);

      try {
        await ensureAndroidChannel();

        let permStatus = await PushNotifications.checkPermissions();
        let receive = permStatus.receive as PushPermissionState;

        if ((receive === 'prompt' || receive === 'prompt-with-rationale') && requestIfNeeded) {
          permStatus = await PushNotifications.requestPermissions();
          receive = permStatus.receive as PushPermissionState;
        }

        setPermissionStatus(receive);

        if (receive !== 'granted') {
          setIsRegistered(false);
          setIsRegistering(false);
          if (receive === 'denied') {
            setErrorMessage(
              'নোটিফিকেশন অনুমতি বন্ধ আছে। ফোনের Settings > Apps > হাজিরা খাতা > Notifications থেকে চালু করুন।'
            );
          }
          return false;
        }

        await PushNotifications.register();
        return true;
      } catch (error) {
        console.warn('Push notification registration failed:', error);
        setIsRegistered(false);
        setIsRegistering(false);
        setErrorMessage(
          'পুশ নোটিফিকেশন নিবন্ধন করা যায়নি। Android অ্যাপে google-services.json সঠিকভাবে যুক্ত আছে কিনা যাচাই করুন।'
        );
        return false;
      }
    },
    [ensureAndroidChannel, isNative, pushNotificationsAllowed, user?.uid]
  );

  // Set up native Capacitor push notification listeners once per signed-in user
  useEffect(() => {
    if (!isNative || !user?.uid || !pushNotificationsAllowed) {
      setIsRegistered(false);
      setIsRegistering(false);
      return;
    }

    let isCancelled = false;
    const handles: PluginListenerHandle[] = [];

    const setupListeners = async () => {
      try {
        const regHandle = await PushNotifications.addListener('registration', async (token: Token) => {
          if (isCancelled) return;
          tokenRef.current = token.value;
          setFcmToken(token.value);
          setIsRegistered(true);
          setIsRegistering(false);
          setIsEnabled(true);
          setErrorMessage(null);

          const activeUid = userIdRef.current;
          if (activeUid) {
            await persistTokenToFirestore(activeUid, token.value);
          }
        });
        handles.push(regHandle);

        const regErrHandle = await PushNotifications.addListener('registrationError', (err: unknown) => {
          if (isCancelled) return;
          console.warn('Push registration error:', err);
          setIsRegistered(false);
          setIsRegistering(false);
          setErrorMessage(
            'ফায়ারবেস পুশ টোকেন পাওয়া যায়নি। Android অ্যাপে google-services.json এবং ইন্টারনেট সংযোগ যাচাই করুন।'
          );
        });
        handles.push(regErrHandle);

        const receivedHandle = await PushNotifications.addListener(
          'pushNotificationReceived',
          (notification: PushNotificationSchema) => {
            if (isCancelled) return;
            const title = notification.title || 'নতুন নোটিফিকেশন';
            const body = notification.body || '';
            const safeRoute = getSafeInternalRoute(notification.data?.route);

            toast.custom(
              (t) => (
                <div
                  className={`${
                    t.visible ? 'animate-enter' : 'animate-leave'
                  } max-w-md w-full bg-white dark:bg-slate-900 shadow-lg rounded-xl pointer-events-auto flex ring-1 ring-black/10 dark:ring-white/10 overflow-hidden`}
                >
                  <div className="flex-1 w-0 p-4">
                    <div className="flex items-start gap-3">
                      <div className="h-10 w-10 rounded-full bg-[#0F5C7A]/10 flex items-center justify-center shrink-0">
                        <Bell className="h-5 w-5 text-[#0F5C7A]" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">{title}</p>
                        {body && (
                          <p className="mt-1 text-sm text-slate-600 dark:text-slate-300 line-clamp-3">
                            {body}
                          </p>
                        )}
                      </div>
                    </div>
                  </div>
                  <div className="flex border-l border-slate-200 dark:border-slate-700">
                    {safeRoute ? (
                      <button
                        type="button"
                        onClick={() => {
                          toast.dismiss(t.id);
                          navigateRef.current(safeRoute);
                        }}
                        className="px-4 flex items-center justify-center text-sm font-semibold text-[#0F5C7A] hover:bg-slate-50 dark:hover:bg-slate-800"
                      >
                        দেখুন
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => toast.dismiss(t.id)}
                        className="px-3 flex items-center justify-center text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                        aria-label="বন্ধ করুন"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                </div>
              ),
              { duration: 6000 }
            );
          }
        );
        handles.push(receivedHandle);

        const actionHandle = await PushNotifications.addListener(
          'pushNotificationActionPerformed',
          (action: ActionPerformed) => {
            if (isCancelled) return;
            const safeRoute = getSafeInternalRoute(action.notification.data?.route);
            if (safeRoute) {
              navigateRef.current(safeRoute);
            }
          }
        );
        handles.push(actionHandle);

        if (isCancelled) {
          handles.forEach((h) => void h.remove());
          return;
        }

        // Auto-register when user hasn't explicitly disabled native push
        let manuallyDisabled = false;
        try {
          manuallyDisabled = localStorage.getItem(PUSH_DISABLED_STORAGE_KEY) === '1';
        } catch {
          manuallyDisabled = false;
        }

        if (!manuallyDisabled) {
          await registerDevice(true);
        } else {
          const permStatus = await PushNotifications.checkPermissions();
          if (!isCancelled) {
            setPermissionStatus(permStatus.receive as PushPermissionState);
          }
        }
      } catch (error) {
        console.warn('Error setting up push notification listeners:', error);
      }
    };

    void setupListeners();

    return () => {
      isCancelled = true;
      handles.forEach((handle) => {
        void handle.remove();
      });
    };
  }, [isNative, user?.uid, pushNotificationsAllowed, persistTokenToFirestore, registerDevice]);

  // Keep org metadata updated if org changes after registration
  useEffect(() => {
    if (!isNative || !user?.uid || !tokenRef.current || !orgId || !pushNotificationsAllowed) return;
    void persistTokenToFirestore(user.uid, tokenRef.current);
  }, [isNative, user?.uid, orgId, pushNotificationsAllowed, persistTokenToFirestore]);

  const enablePushNotifications = useCallback(async (): Promise<boolean> => {
    if (!isNative) return false;
    if (!pushNotificationsAllowed) {
      toast.error('এই প্রতিষ্ঠানের জন্য পুশ নোটিফিকেশন অনুমোদিত নয়।');
      return false;
    }
    try {
      localStorage.removeItem(PUSH_DISABLED_STORAGE_KEY);
    } catch {
      // Ignore storage errors
    }
    setIsEnabled(true);
    const ok = await registerDevice(true);
    if (ok) {
      toast.success('অ্যাপ পুশ নোটিফিকেশন চালু করা হয়েছে।');
    } else {
      toast.error('পুশ নোটিফিকেশন চালু করা যায়নি। অনুমতি যাচাই করুন।');
    }
    return ok;
  }, [isNative, pushNotificationsAllowed, registerDevice]);

  const disablePushNotifications = useCallback(async (): Promise<void> => {
    if (!isNative) return;
    try {
      localStorage.setItem(PUSH_DISABLED_STORAGE_KEY, '1');
    } catch {
      // Ignore storage errors
    }

    setIsEnabled(false);
    setIsRegistered(false);
    setIsRegistering(false);

    try {
      await PushNotifications.unregister();
    } catch (error) {
      console.warn('Error unregistering push notifications:', error);
    }

    const activeUid = userIdRef.current;
    const currentToken = tokenRef.current;
    if (db && activeUid) {
      const userPath = `users/${activeUid}`;
      try {
        await setDoc(
          doc(db, 'users', activeUid),
          {
            pushNotificationsEnabled: false,
            fcmToken: deleteField(),
            ...(currentToken ? { fcmTokens: arrayRemove(currentToken) } : {}),
            fcmUpdatedAt: serverTimestamp(),
          },
          { merge: true }
        );
      } catch (error) {
        try {
          handleFirestoreError(error, OperationType.UPDATE, userPath);
        } catch {
          // Ignore UI throw
        }
      }
    }

    tokenRef.current = null;
    setFcmToken(null);
    toast.success('অ্যাপ পুশ নোটিফিকেশন বন্ধ করা হয়েছে।');
  }, [isNative]);

  const refreshRegistration = useCallback(async (): Promise<void> => {
    if (!isNative || !isEnabled) return;
    const ok = await registerDevice(true);
    if (ok) {
      toast.success('পুশ নোটিফিকেশন টোকেন রিফ্রেশ করা হয়েছে।');
    }
  }, [isNative, isEnabled, registerDevice]);

  return (
    <PushNotificationContext.Provider
      value={{
        isNative,
        isAllowedForOrg: pushNotificationsAllowed,
        permissionStatus,
        isRegistered,
        isRegistering,
        isEnabled,
        fcmToken,
        errorMessage,
        enablePushNotifications,
        disablePushNotifications,
        refreshRegistration,
      }}
    >
      {children}
    </PushNotificationContext.Provider>
  );
};

export const usePushNotifications = (): PushNotificationContextValue => {
  return useContext(PushNotificationContext);
};
