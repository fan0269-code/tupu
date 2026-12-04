/**
 * Vite 构建后的 SPA index.html 仍带源码里的占位 origin。
 * 内容构建前把它替换成 SITE_ORIGIN，避免首页和内容站指向不同域名。
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { assertSiteOrigin } from '../../content/site.config';

const origin = assertSiteOrigin();
const file = join(dirname(fileURLToPath(import.meta.url)), '../../dist/index.html');
const html = readFileSync(file, 'utf-8');
const next = html
  .replaceAll('https://tupu.local', origin)
  .replaceAll('site.webmanifest', 'manifest.webmanifest');
if (next.includes('tupu.local')) {
  throw new Error('dist/index.html 仍包含 tupu.local');
}
writeFileSync(file, next);
console.log(`  ✓ stamped SPA index.html → ${origin}`);
