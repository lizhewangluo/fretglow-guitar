import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import legacy from '@vitejs/plugin-legacy';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  plugins: [
    react(),
    legacy({
      targets: ['chrome >= 55', 'android >= 55', 'ios >= 12'],
      modernPolyfills: false,
      renderLegacyChunks: true,
    }),
    VitePWA({
      registerType: 'autoUpdate',
      injectRegister: 'script-defer',
      workbox: {
        navigateFallbackDenylist: [/^\/api\//, /^\/downloads\//],
        globPatterns: ['index.html', 'manifest.webmanifest', 'assets/index-*.{js,css}', 'icon.svg', 'pwa-*.png'],
        globIgnores: ['downloads/**', 'assets/*-legacy-*.js'],
      },
      includeAssets: ['icon.svg', 'pwa-192.png', 'pwa-512.png'],
      manifest: {
        name: '指板光 FretGlow - 智能吉他练习助手',
        short_name: '指板光',
        description: '可视化指板、三琴物理建模原声、实时听音体检、21 项系统训练与曲谱跟弹助手（佳茵乐器出品）',
        theme_color: '#FF2D55',
        background_color: '#FBFBFD',
        display: 'standalone',
        orientation: 'portrait',
        start_url: '/',
        icons: [
          { src: 'pwa-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512.png', sizes: '512x512', type: 'image/png', purpose: 'any maskable' }
        ]
      }
    })
  ],
  build: {
    target: 'chrome64',
    cssTarget: 'chrome64',
  },
  esbuild: {
    target: 'chrome64',
  },
  server: {
    host: true,
    port: 5173
  }
});
