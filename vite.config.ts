import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import { viteSingleFile } from 'vite-plugin-singlefile';
import { VitePWA } from 'vite-plugin-pwa';

/**
 * navigateFallback 会把未命中的导航换成应用壳。内容站是真实静态页，
 * 站点根（/routes/）和 SITE_BASE 子路径（/tupu/routes/）都要排除。
 * 不含前导 ^，这样 /tupu/routes/ 与 /routes/ 都会命中。
 */
function contentNavigateDenylist(): RegExp[] {
  const sections = 'routes|guides|templates|faq|about|privacy|contact';
  return [
    new RegExp(`/(${sections})/`),
    /sitemap\.xml$/,
    /robots\.txt$/,
    /llms(-full)?\.txt$/,
  ];
}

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
              description: '输入一句想法，得到一条以可验证作品收尾、每天知道下一步、可以随反馈调整的个人学习路线。',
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
              // 应用是单页 + hash 路由，壳内导航落在 index.html
              navigateFallback: 'index.html',
              // 内容站页面是真实静态文件。排除规则同时覆盖站点根与 SITE_BASE 子路径。
              navigateFallbackDenylist: contentNavigateDenylist(),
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
