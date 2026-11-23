import path from 'path';
import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig(({ mode }) => {
    const env = loadEnv(mode, '.', '');
    return {
      server: {
        port: 3000,
        host: '0.0.0.0',
      },
      plugins: [
        react(),
        VitePWA({
          registerType: 'autoUpdate',
          devOptions: { enabled: true },
          workbox: {
            globPatterns: ['**/*.{js,css,html,ico,png,svg,webp,woff2}'],
            runtimeCaching: [
              {
                urlPattern: ({ url }) => url.pathname.startsWith('/api/menus') || url.pathname.startsWith('/api/categories'),
                handler: 'NetworkFirst',
                options: {
                  cacheName: 'admin-menu-cache',
                  expiration: { maxEntries: 50, maxAgeSeconds: 60 * 60 * 24 * 7 },
                  networkTimeoutSeconds: 3
                }
              },
              {
                urlPattern: ({ request, url }) => request.destination === 'image' || url.pathname.match(/\.(png|jpg|jpeg|svg|webp|gif)$/i),
                handler: 'StaleWhileRevalidate',
                options: {
                  cacheName: 'admin-images-cache',
                  expiration: { maxEntries: 100, maxAgeSeconds: 60 * 60 * 24 * 30 }
                }
              }
            ]
          },
          manifest: {
            name: 'Admin Soto Bening Ambarawa',
            short_name: 'Admin SBA',
            description: 'Dashboard manajemen POS & laporan keuangan Soto Bening Ambarawa',
            theme_color: '#001D3D',
            background_color: '#f8fafc',
            display: 'standalone',
            icons: [
              { src: '/pwa-192x192.png', sizes: '192x192', type: 'image/png' },
              { src: '/pwa-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'any maskable' }
            ]
          }
        })
      ],
      define: {
        'process.env.API_KEY': JSON.stringify(env.GEMINI_API_KEY),
        'process.env.GEMINI_API_KEY': JSON.stringify(env.GEMINI_API_KEY)
      },
      resolve: {
        alias: {
          '@': path.resolve(__dirname, '.'),
        }
      }
    };
});
