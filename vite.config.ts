import path from "path";
import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { VitePWA } from "vite-plugin-pwa";
import { getOtaVersion } from "./scripts/ota-version.mjs";

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, ".", "");
  const otaVersion = getOtaVersion(__dirname);
  return {
    base: "/",
    server: {
      port: 3000,
      host: "0.0.0.0",
      strictPort: true,
      hmr: false,
    },
    plugins: [
      react(),
      tailwindcss(),
      VitePWA({
        registerType: 'autoUpdate',
        includeAssets: ['icon.png', 'apple-touch-icon.png', 'icon.svg'],
        workbox: {
          cleanupOutdatedCaches: true,
          clientsClaim: true,
          skipWaiting: true,
          navigateFallbackDenylist: [/^\/api\//, /^\/ota\//, /^\/sitemap\.xml$/, /^\/robots\.txt$/],
        },
        manifest: {
          id: "/",
          short_name: "হাজিরা খাতা",
          name: "হাজিরা খাতা",
          icons: [
            {
              src: "/icon.png",
              type: "image/png",
              sizes: "192x192",
              purpose: "any"
            },
            {
              src: "/icon.png",
              type: "image/png",
              sizes: "512x512",
              purpose: "any"
            },
            {
              src: "/icon.png",
              type: "image/png",
              sizes: "512x512",
              purpose: "maskable"
            }
          ],
          start_url: "/",
          scope: "/",
          display: "standalone",
          theme_color: "#0F5C7A",
          background_color: "#f8fafc"
        },
        devOptions: {
          enabled: false
        }
      })
    ],
    define: {
      "process.env.API_KEY": JSON.stringify(env.API_KEY || env.GEMINI_API_KEY || ""),
      "process.env.GEMINI_API_KEY": JSON.stringify(env.GEMINI_API_KEY || ""),
      "__OTA_VERSION__": JSON.stringify(otaVersion),
    },
    build: {
      rollupOptions: {
        output: {
          manualChunks(id) {
            if (id.includes("node_modules")) {
              if (
                id.includes("/react/") ||
                id.includes("/react-dom/") ||
                id.includes("/react-router-dom/") ||
                id.includes("/react-router/")
              ) {
                return "vendor-react";
              }
              if (id.includes("/firebase/") || id.includes("/@firebase/")) {
                return "vendor-firebase";
              }
              if (id.includes("/framer-motion/")) {
                return "vendor-framer";
              }
              if (id.includes("/@capacitor/")) {
                return "vendor-capacitor";
              }
            }
          },
        },
      },
      chunkSizeWarningLimit: 600,
    },
    optimizeDeps: {
      include: [
        "react",
        "react-dom",
        "react-dom/client",
        "react/jsx-runtime",
        "react/jsx-dev-runtime",
        "react-router",
        "react-router-dom",
        "framer-motion",
        "recharts",
        "lucide-react",
        "clsx",
        "date-fns",
        "react-hot-toast",
        "react-datepicker",
        "firebase/app",
        "firebase/auth",
        "firebase/firestore",
      ],
    },
    resolve: {
      dedupe: [
        "react",
        "react-dom",
        "react-router",
        "react-router-dom",
        "framer-motion",
      ],
      alias: {
        "@": path.resolve(__dirname, "."),
      },
    },
  };
});
