import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      injectRegister: 'auto',
      scope: './',
      includeAssets: ['favicon.svg'],
      manifest: {
        id: './',
        name: 'fem',
        short_name: 'fem',
        description: 'Перекладач українською, англійською, нідерландською та польською з жіночим голосом.',
        lang: 'uk',
        start_url: './',
        scope: './',
        display: 'standalone',
        theme_color: '#f6f7fb',
        background_color: '#f6f7fb',
        icons: [
          { src: 'pwa-192x192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: 'pwa-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,png,svg}'],
        navigateFallback: 'index.html',
        cleanupOutdatedCaches: true,
      },
    }),
  ],
  base: './',
  optimizeDeps: { include: ['lucide-react'] },
})
