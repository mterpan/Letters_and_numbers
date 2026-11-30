import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

// BASE_PATH is set by the GitHub Action to "/<repo>/" for GitHub Pages; "./" locally.
const base = process.env.BASE_PATH ?? './';

export default defineConfig({
  base,
  server: { host: true },
  plugins: [
    VitePWA({
      registerType: 'autoUpdate',
      injectRegister: 'auto',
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
        globPatterns: ['**/*.{js,css,html,svg,png,woff2,json,mp3}'],
        // the voice-comparison samples are only for the parents' preview page
        globIgnores: ['assets/audio/voix/**'],
        cleanupOutdatedCaches: true,
        navigateFallback: 'index.html',
      },
    }),
  ],
  test: { environment: 'node' },
} as never);
