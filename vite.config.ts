import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import { viteSingleFile } from 'vite-plugin-singlefile';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig(({ mode }) => ({
  base: process.env.SITE_BASE || '/',
  plugins: [
    react(),
    ...(mode === 'single' ? [viteSingleFile()] : []),
    ...(mode === 'single'
      ? []
      : [
          VitePWA({
            registerType: 'autoUpdate',
            includeAssets: ['favicon.svg', 'favicon-32.png', 'apple-touch-icon.png'],
            manifest: {
              name: '途谱·学习路线',
              short_name: '途谱',
              description: '输入一句想法，得到一份从入门到精通、每天知道下一步、可以随反馈调整的个人学习路线。',
              start_url: './',
              scope: './',
              display: 'standalone',
              background_color: '#e9eeea',
              theme_color: '#e9eeea',
              lang: 'zh-CN',
              icons: [
                { src: 'favicon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' },
                { src: 'icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any maskable' },
                { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any maskable' },
              ],
            },
            workbox: {
              // 应用是单页 + hash 路由，所有导航都落在 index.html
              navigateFallback: 'index.html',
              // 内容站页面（routes/guides/...）是真实静态文件，直接按网络优先
              navigateFallbackDenylist: [/^\/(routes|guides|templates|faq|about)\//, /sitemap\.xml$/, /robots\.txt$/, /llms(-full)?\.txt$/],
              globPatterns: ['**/*.{js,css,html,svg,png}'],
            },
          }),
        ]),
  ],
  build: {
    outDir: 'dist',
    target: 'es2022',
    cssCodeSplit: mode !== 'single',
    assetsInlineLimit: mode === 'single' ? 100_000_000 : 4096,
  },
  server: {
    port: 5173,
    host: '127.0.0.1',
  },
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./tests/setup.ts'],
    include: ['tests/**/*.test.ts', 'tests/**/*.test.tsx'],
  },
}));
