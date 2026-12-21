import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';
import { voManifest } from './scripts/vite-vo-manifest';

// The game is served from https://<account>.github.io/road-home/
const BASE = '/road-home/';

export default defineConfig({
  base: BASE,
  build: {
    target: ['safari16', 'es2020'],
    assetsInlineLimit: 0,
  },
  server: { host: '127.0.0.1' },
  preview: { host: '127.0.0.1' },
  plugins: [
    voManifest(),
    VitePWA({
      registerType: 'autoUpdate',
      injectRegister: null,
      includeAssets: ['icons/*.png', 'audio/vo/*.mp3'],
      manifest: {
        name: 'Road Home',
        short_name: 'Road Home',
        description: 'A calm cooperative board game for two small players sharing one phone.',
        start_url: BASE,
        scope: BASE,
        display: 'fullscreen',
        display_override: ['fullscreen', 'standalone'],
        orientation: 'landscape',
        background_color: '#f4ead8',
        theme_color: '#bfe6f7',
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icons/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,woff2,mp3,webmanifest}'],
        cleanupOutdatedCaches: true,
        clientsClaim: true,
        skipWaiting: true,
        navigateFallback: BASE + 'index.html',
      },
    }),
  ],
});
