/**
 * Vite 构建后的 SPA index.html 仍带源码里的占位 origin。
 * 内容构建前把它换成带 SITE_BASE 的绝对地址，避免首页 canonical 落在域名根上。
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { assertSiteOrigin, SITE_BASE } from '../../content/site.config';

const origin = assertSiteOrigin();
const base = SITE_BASE.endsWith('/') ? SITE_BASE : `${SITE_BASE}/`;
const home = `${origin}${base}`;
const file = join(dirname(fileURLToPath(import.meta.url)), '../../dist/index.html');
const html = readFileSync(file, 'utf-8');
const next = html
  .replaceAll('https://tupu.local/', home)
  .replaceAll('https://tupu.local', origin)
  .replaceAll('site.webmanifest', 'manifest.webmanifest')
  .replace(
    /(<section class="crawl-intro"[\s\S]*?<\/section>)/,
    (section) => section.replace(/href="(?!https?:|\/|#)([^"]+)"/g, `href="${base}$1"`),
  );
if (next.includes('tupu.local')) {
  throw new Error('dist/index.html 仍包含 tupu.local');
}
writeFileSync(file, next);
console.log(`  ✓ stamped SPA index.html → ${home}`);
