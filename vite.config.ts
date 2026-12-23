import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  // Build time shown in Settings so the user can tell whether the phone already runs the new version.
  define: { __BUILD_TIME__: JSON.stringify(new Date().toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh', hour12: false })) },
  base: './', // works on any GitHub Pages sub-path; routing uses HashRouter
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      injectRegister: false, // src/core/update.ts registers it and decides when to reload
      includeAssets: ['pwa-64x64.png', 'favicon.ico', 'apple-touch-icon-180x180.png'],
      manifest: {
        name: 'Nói Đi — Học nói tiếng Anh',
        short_name: 'Nói Đi',
        description: 'Học tiếng Anh giao tiếp theo câu: nghe, nói theo, nhập vai với AI.',
        lang: 'vi',
        start_url: '.',
        scope: '.',
        display: 'standalone',
        orientation: 'portrait',
        background_color: '#f7f2e7',
        theme_color: '#f7f2e7',
        icons: [
          { src: 'pwa-192x192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512x512.png', sizes: '512x512', type: 'image/png' },
          { src: 'maskable-icon-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,webp,json}', '**/nunito-{latin,latin-ext,vietnamese}-*.woff2'], // decks + videos JSON cached for offline
        navigateFallback: 'index.html',
        clientsClaim: true,
        skipWaiting: true,
        cleanupOutdatedCaches: true,
        importScripts: ['push-sw.js'], // Web Push handlers (public/push-sw.js)
        // Natural-voice clips never change (content-hashed): keep them for offline use.
        runtimeCaching: [{
          urlPattern: /\/storage\/v1\/object\/public\/tts\//,
          handler: 'CacheFirst',
          options: { cacheName: 'tts', expiration: { maxEntries: 3000 }, cacheableResponse: { statuses: [0, 200] } },
        }],
      },
    }),
  ],
  test: { include: ['src/**/*.test.ts', 'scripts/**/*.test.mjs'] },
})
