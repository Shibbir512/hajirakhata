import { useEffect, useRef } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Capacitor } from '@capacitor/core';
import { App } from '@capacitor/app';
import { StatusBar, Style } from '@capacitor/status-bar';
import toast from 'react-hot-toast';
import { performSmartBack, runTopBackHandler } from '../utils/navigation';

const EXIT_DOUBLE_PRESS_WINDOW_MS = 2000;

export function useCapacitorApp() {
  const navigate = useNavigate();
  const location = useLocation();

  const navigateRef = useRef(navigate);
  const pathnameRef = useRef(location.pathname);
  const lastBackPressRef = useRef<number>(0);

  useEffect(() => {
    navigateRef.current = navigate;
    pathnameRef.current = location.pathname;
  }, [navigate, location.pathname]);

  useEffect(() => {
    if (!Capacitor.isNativePlatform()) {
      return;
    }

    // Configure Status Bar for native Android
    const setupStatusBar = async () => {
      try {
        await StatusBar.setBackgroundColor({ color: '#0F5C7A' });
        await StatusBar.setStyle({ style: Style.Dark });
      } catch (e) {
        console.warn('StatusBar configuration not supported or failed:', e);
      }
    };

    setupStatusBar();

    // Handle hardware back button & swipe-back gesture on Android
    const backButtonListener = App.addListener('backButton', () => {
      // 1. Close any open bottom sheet, drawer, or modal first
      if (runTopBackHandler()) {
        return;
      }

      const currentPath = pathnameRef.current.replace(/\/+$/, '') || '/';
      const isExitScreen = currentPath === '/' || currentPath === '/login';

      // 2. Require double-press to exit on Home or Login screen
      if (isExitScreen) {
        const now = Date.now();
        if (now - lastBackPressRef.current < EXIT_DOUBLE_PRESS_WINDOW_MS) {
          toast.dismiss('android-exit-confirm');
          App.exitApp();
        } else {
          lastBackPressRef.current = now;
          toast('অ্যাপ থেকে বের হতে আবার চাপুন', {
            id: 'android-exit-confirm',
            duration: EXIT_DOUBLE_PRESS_WINDOW_MS,
          });
        }
        return;
      }

      // 3. Navigate back via history or smart parent fallback
      performSmartBack(navigateRef.current, currentPath);
    });

    return () => {
      backButtonListener.then((listener) => listener.remove()).catch(() => {});
    };
  }, []);
}

