import './src/utils/fetchPolyfill';
import React from 'react';
import ReactDOM from 'react-dom/client';
import './index.css';
import App from './App';
import { registerSW } from 'virtual:pwa-register';

if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
  if (import.meta.env.PROD) {
    try {
      // Force any already-waiting service worker from older builds to activate immediately
      navigator.serviceWorker.getRegistrations().then((registrations) => {
        for (const reg of registrations) {
          if (reg.waiting) {
            reg.waiting.postMessage({ type: 'SKIP_WAITING' });
          }
          reg.update().catch(() => {});
        }
      }).catch(() => {});

      const updateSW = registerSW({
        immediate: true,
        onNeedRefresh() {
          updateSW(true);
        },
        onRegisteredSW(_swUrl, r) {
          if (r) {
            r.update().catch(() => {});
          }
        },
        onOfflineReady() {
          console.log('App ready to work offline');
        },
      });
    } catch (err) {
      console.warn('PWA registration warning:', err);
    }
  } else {
    // In dev/preview, remove any leftover PWA Workbox SW (keep firebase-messaging-sw.js intact)
    navigator.serviceWorker.getRegistrations().then(async (registrations) => {
      let unregisteredAny = false;
      for (const reg of registrations) {
        const scriptUrl =
          reg.active?.scriptURL ||
          reg.waiting?.scriptURL ||
          reg.installing?.scriptURL ||
          '';
        if (scriptUrl && !scriptUrl.includes('firebase-messaging-sw.js')) {
          const ok = await reg.unregister().catch(() => false);
          if (ok) unregisteredAny = true;
        }
      }
      if ('caches' in window) {
        const cacheKeys = await caches.keys().catch(() => []);
        await Promise.all(
          cacheKeys
            .filter((k) => k.includes('workbox') || k.includes('precache'))
            .map((k) => caches.delete(k).catch(() => false))
        );
      }
      if (unregisteredAny && !sessionStorage.getItem('dev_sw_cleaned')) {
        sessionStorage.setItem('dev_sw_cleaned', '1');
        window.location.reload();
      }
    }).catch(() => {});
  }
}

const rootElement = document.getElementById('root');
if (!rootElement) {
  throw new Error("Could not find root element to mount to");
}

const root = ReactDOM.createRoot(rootElement);
root.render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
