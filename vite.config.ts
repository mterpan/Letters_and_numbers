import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

// BASE_PATH is set by the GitHub Action to "/<repo>/" for GitHub Pages; "./" locally.
const base = process.env.BASE_PATH ?? './';

// shown in the parents' area to check which version a device runs
const sha = (process.env.GITHUB_SHA ?? 'local').slice(0, 7);

export default defineConfig({
  base,
  define: { __APP_SHA__: JSON.stringify(sha), __BUILD_TIME__: JSON.stringify(new Date().toISOString()) },
  server: { host: true },
  plugins: [
    VitePWA({
      registerType: 'autoUpdate',
      // registered from src/main.ts (virtual:pwa-register) to check for updates on every return
      injectRegister: false,
      includeAssets: ['icons/apple-touch-icon.png', 'icons/icon.svg'],
      manifest: {
        name: 'Lettres — j’apprends à tracer',
        short_name: 'Lettres',
        description: 'Tracer les lettres avec le doigt, et les voir prendre vie.',
        lang: 'fr',
        display: 'standalone',
        orientation: 'portrait',
        background_color: '#fff3dc',
        theme_color: '#ffad4d',
        start_url: '.',
        scope: '.',
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icons/maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        // everything the app needs is precached: it works fully offline after the first visit
        globPatterns: ['**/*.{js,css,html,svg,png,woff2,json}'],
        cleanupOutdatedCaches: true,
        navigateFallback: 'index.html',
      },
    }),
  ],
  test: { environment: 'node' },
} as never);
