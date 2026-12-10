import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { Capacitor, type PluginListenerHandle } from '@capacitor/core';
import { App } from '@capacitor/app';
import { CapacitorUpdater } from '@capgo/capacitor-updater';
import { doc, getDoc } from 'firebase/firestore';
import toast from 'react-hot-toast';
import { Download, RefreshCw, X } from 'lucide-react';
import { db } from '../firebase';

interface OtaManifest {
  version: string;
  url: string;
  checksum?: string;
  minNativeVersion?: string;
  notes?: string;
}

interface OtaUpdaterContextValue {
  isNative: boolean;
  currentVersion: string;
  isChecking: boolean;
  isDownloading: boolean;
  readyBundleId: string | null;
  readyVersion: string | null;
  checkForUpdate: (manual?: boolean) => Promise<void>;
  applyPendingUpdate: () => Promise<void>;
}

const OTA_VERSION_URL =
  import.meta.env.VITE_OTA_VERSION_URL || 'https://hajirakhata.vercel.app/ota/version.json';
const CURRENT_BUILD_VERSION = typeof __OTA_VERSION__ !== 'undefined' ? __OTA_VERSION__ : '1.0.0';
const AUTO_CHECK_COOLDOWN_MS = 5 * 60 * 1000;

function compareSimpleVersions(a: string, b: string): number {
  const pa = a.split(/[^0-9]+/).filter(Boolean).map(Number);
  const pb = b.split(/[^0-9]+/).filter(Boolean).map(Number);
  const len = Math.max(pa.length, pb.length);
  for (let i = 0; i < len; i++) {
    const va = pa[i] ?? 0;
    const vb = pb[i] ?? 0;
    if (va > vb) return 1;
    if (va < vb) return -1;
  }
  return 0;
}

const defaultOtaContext: OtaUpdaterContextValue = {
  isNative: false,
  currentVersion: CURRENT_BUILD_VERSION,
  isChecking: false,
  isDownloading: false,
  readyBundleId: null,
  readyVersion: null,
  checkForUpdate: async () => {},
  applyPendingUpdate: async () => {},
};

const OtaUpdaterContext = createContext<OtaUpdaterContextValue>(defaultOtaContext);

export const OtaUpdaterProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const isNative = Capacitor.isNativePlatform();
  const [currentVersion, setCurrentVersion] = useState<string>(CURRENT_BUILD_VERSION);
  const [isChecking, setIsChecking] = useState(false);
  const [isDownloading, setIsDownloading] = useState(false);
  const [readyBundleId, setReadyBundleId] = useState<string | null>(null);
  const [readyVersion, setReadyVersion] = useState<string | null>(null);

  const checkingRef = useRef(false);
  const lastCheckAtRef = useRef(0);
  const notifiedVersionRef = useRef<string | null>(null);
  const nativePromptShownRef = useRef<string | null>(null);

  const applyPendingUpdate = useCallback(async () => {
    if (!isNative) return;
    try {
      await CapacitorUpdater.reload();
    } catch (error) {
      console.warn('Could not reload OTA bundle:', error);
      toast.error('অ্যাপ রিস্টার্ট করা যায়নি। অনুগ্রহ করে ম্যানুয়ালি পুনরায় খুলুন।');
    }
  }, [isNative]);

  const showRestartReadyToast = useCallback(
    (version: string) => {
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
                  <Download className="h-5 w-5 text-[#0F5C7A]" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    নতুন আপডেট প্রস্তুত ({version})
                  </p>
                  <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
                    নতুন আপডেট ডাউনলোড হয়েছে। এখনই চালু করতে রিস্টার্ট করুন অথবা পরের বার অ্যাপ খুললেই চালু হবে।
                  </p>
                </div>
              </div>
            </div>
            <div className="flex flex-col border-l border-slate-200 dark:border-slate-700">
              <button
                type="button"
                onClick={() => {
                  toast.dismiss(t.id);
                  void applyPendingUpdate();
                }}
                className="flex-1 px-4 flex items-center justify-center gap-1.5 text-sm font-semibold text-[#0F5C7A] hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                <span>রিস্টার্ট</span>
              </button>
              <button
                type="button"
                onClick={() => toast.dismiss(t.id)}
                className="px-4 py-1.5 border-t border-slate-200 dark:border-slate-700 flex items-center justify-center text-xs text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
                aria-label="বন্ধ করুন"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        ),
        { id: `ota-ready-${version}`, duration: 10000 }
      );
    },
    [applyPendingUpdate]
  );

  const checkForUpdate = useCallback(
    async (manual = false) => {
      if (!isNative) return;
      if (!navigator.onLine) {
        if (manual) {
          toast.error('আপডেট চেক করতে ইন্টারনেট সংযোগ প্রয়োজন।');
        }
        return;
      }

      const now = Date.now();
      if (!manual && now - lastCheckAtRef.current < AUTO_CHECK_COOLDOWN_MS) {
        return;
      }
      if (checkingRef.current) return;

      checkingRef.current = true;
      lastCheckAtRef.current = now;
      setIsChecking(true);

      try {
        const currentInfo = await CapacitorUpdater.current();
        const activeVersion =
          currentInfo.bundle.id !== 'builtin' && currentInfo.bundle.version
            ? currentInfo.bundle.version
            : CURRENT_BUILD_VERSION;
        setCurrentVersion(activeVersion);

        // Check globalSettings/config for mandatory/newer native APK version
        if (db) {
          try {
            const globalSnap = await getDoc(doc(db, 'globalSettings', 'config'));
            if (globalSnap.exists()) {
              const globalData = globalSnap.data() || {};
              const latestApkVersion =
                typeof globalData.latestApkVersion === 'string' ? globalData.latestApkVersion.trim() : '';
              const apkDownloadUrl =
                typeof globalData.apkDownloadUrl === 'string' ? globalData.apkDownloadUrl.trim() : '';

              if (
                latestApkVersion &&
                currentInfo.native &&
                compareSimpleVersions(currentInfo.native, latestApkVersion) < 0
              ) {
                if (manual || nativePromptShownRef.current !== latestApkVersion) {
                  nativePromptShownRef.current = latestApkVersion;
                  const safeUrl =
                    apkDownloadUrl && /^https:\/\//i.test(apkDownloadUrl) ? apkDownloadUrl : null;
                  toast.custom(
                    (t) => (
                      <div
                        className={`${
                          t.visible ? 'animate-enter' : 'animate-leave'
                        } max-w-md w-full bg-white dark:bg-slate-900 shadow-lg rounded-xl pointer-events-auto flex ring-1 ring-amber-500/30 overflow-hidden`}
                      >
                        <div className="flex-1 w-0 p-4">
                          <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                            নতুন APK আপডেট ({latestApkVersion}) উপলব্ধ!
                          </p>
                          <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
                            নতুন নেটিভ ফিচার পেতে অনুগ্রহ করে সর্বশেষ APK ইনস্টল করুন।
                          </p>
                        </div>
                        <div className="flex flex-col border-l border-slate-200 dark:border-slate-700">
                          {safeUrl && (
                            <button
                              type="button"
                              onClick={() => {
                                toast.dismiss(t.id);
                                window.open(safeUrl, '_blank', 'noopener,noreferrer');
                              }}
                              className="flex-1 px-4 flex items-center justify-center text-sm font-semibold text-[#0F5C7A] hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                            >
                              ডাউনলোড
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => toast.dismiss(t.id)}
                            className="px-4 py-1.5 border-t border-slate-200 dark:border-slate-700 flex items-center justify-center text-xs text-slate-400 hover:text-slate-600 cursor-pointer"
                            aria-label="বন্ধ করুন"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    ),
                    { id: `apk-update-${latestApkVersion}`, duration: 12000 }
                  );
                }
                if (manual) return;
              }
            }
          } catch {
            // Non-fatal if offline or globalSettings unreadable
          }
        }

        const response = await fetch(`${OTA_VERSION_URL}?t=${Date.now()}`, {
          cache: 'no-store',
        });
        if (!response.ok) {
          throw new Error(`HTTP ${response.status}`);
        }

        const manifest = (await response.json()) as OtaManifest;
        if (!manifest?.version || !manifest?.url) {
          if (manual) toast.success('আপনার অ্যাপটি সর্বশেষ ভার্সনে আছে।');
          return;
        }

        if (
          manifest.minNativeVersion &&
          currentInfo.native &&
          compareSimpleVersions(currentInfo.native, manifest.minNativeVersion) < 0
        ) {
          if (manual || nativePromptShownRef.current !== manifest.version) {
            nativePromptShownRef.current = manifest.version;
            toast(
              `নতুন ফিচারের জন্য অ্যাপের নতুন APK (${manifest.version}) ইনস্টল করতে হবে।`,
              { duration: 7000 }
            );
          }
          return;
        }

        if (manifest.version === activeVersion) {
          if (manual) {
            toast.success(`আপনার অ্যাপটি সর্বশেষ ভার্সনে (${activeVersion}) আছে।`);
          }
          return;
        }

        const existingList = await CapacitorUpdater.list();
        const alreadyDownloaded = existingList.bundles.find(
          (b) =>
            b.version === manifest.version &&
            (b.status === 'success' || b.status === 'pending')
        );

        if (alreadyDownloaded) {
          try {
            await CapacitorUpdater.next({ id: alreadyDownloaded.id });
            setReadyBundleId(alreadyDownloaded.id);
            setReadyVersion(manifest.version);
            if (manual || notifiedVersionRef.current !== manifest.version) {
              notifiedVersionRef.current = manifest.version;
              showRestartReadyToast(manifest.version);
            }
            return;
          } catch {
            // Stale/incomplete local bundle folder — delete and re-download cleanly
            await CapacitorUpdater.delete({ id: alreadyDownloaded.id }).catch(() => {});
          }
        }

        setIsDownloading(true);
        if (manual) {
          toast.loading(`নতুন আপডেট (${manifest.version}) ডাউনলোড হচ্ছে...`, {
            id: 'ota-downloading',
          });
        }

        const downloadedBundle = await CapacitorUpdater.download({
          url: manifest.url,
          version: manifest.version,
          ...(manifest.checksum ? { checksum: manifest.checksum } : {}),
        });

        await CapacitorUpdater.next({ id: downloadedBundle.id });
        setReadyBundleId(downloadedBundle.id);
        setReadyVersion(manifest.version);
        toast.dismiss('ota-downloading');

        notifiedVersionRef.current = manifest.version;
        showRestartReadyToast(manifest.version);
      } catch (error) {
        toast.dismiss('ota-downloading');
        console.warn('OTA update check failed:', error);
        if (manual) {
          const detail = error instanceof Error && error.message ? ` (${error.message})` : '';
          toast.error(`আপডেট চেক করতে সমস্যা হয়েছে${detail}`);
        }
      } finally {
        setIsDownloading(false);
        setIsChecking(false);
        checkingRef.current = false;
      }
    },
    [isNative, showRestartReadyToast]
  );

  useEffect(() => {
    if (!isNative) return;

    // Must be called immediately on launch so Capgo marks the active bundle healthy
    void CapacitorUpdater.notifyAppReady().then((res) => {
      if (res?.bundle?.id && res.bundle.id !== 'builtin' && res.bundle.version) {
        setCurrentVersion(res.bundle.version);
      }
    });

    const initialTimer = window.setTimeout(() => {
      void checkForUpdate(false);
    }, 2000);

    const handleOnline = () => {
      void checkForUpdate(false);
    };
    window.addEventListener('online', handleOnline);

    let stateHandle: PluginListenerHandle | null = null;
    void App.addListener('appStateChange', ({ isActive }) => {
      if (isActive) {
        void checkForUpdate(false);
      }
    }).then((handle) => {
      stateHandle = handle;
    });

    return () => {
      window.clearTimeout(initialTimer);
      window.removeEventListener('online', handleOnline);
      if (stateHandle) {
        void stateHandle.remove();
      }
    };
  }, [isNative, checkForUpdate]);

  return (
    <OtaUpdaterContext.Provider
      value={{
        isNative,
        currentVersion,
        isChecking,
        isDownloading,
        readyBundleId,
        readyVersion,
        checkForUpdate,
        applyPendingUpdate,
      }}
    >
      {children}
    </OtaUpdaterContext.Provider>
  );
};

export const useOtaUpdater = (): OtaUpdaterContextValue => {
  return useContext(OtaUpdaterContext);
};
