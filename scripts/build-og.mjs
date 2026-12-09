/**
 * OG 图生成：用本机 Chrome headless 截图 og/og-template.html。
 * best-effort：找不到 Chrome 或截图失败时只警告不失败，构建继续。
 */
import { mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dirname, '..');
const TEMPLATE = join(ROOT, 'og/og-template.html');
const OUT = join(ROOT, 'public/og');

const CHROME_CANDIDATES = [
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/Applications/Chromium.app/Contents/MacOS/Chromium',
  'google-chrome',
  'chromium',
];

const SHOTS = [
  { file: 'home.png', title: '输入一句想法，走成一条路', sub: '5 个阶段 · 按周排期 · 可随反馈调整', eyebrow: 'LEARNING ROUTE' },
  { file: 'route.png', title: '以可验证作品收尾的学习路线', sub: '10 个领域 · 可核对的验收标准', eyebrow: 'ROUTE LIBRARY' },
  { file: 'guide.png', title: '自学方法论指南', sub: '路线怎么做 · 怎么坚持 · 怎么验收', eyebrow: 'GUIDES' },
];

function findChrome() {
  for (const candidate of CHROME_CANDIDATES) {
    try {
      execFileSync(candidate, ['--version'], { stdio: 'pipe' });
      return candidate;
    } catch {
      // try next
    }
  }
  return null;
}

const chrome = findChrome();
if (!chrome) {
  console.warn('⚠ Chrome not found, skipping OG image generation.');
  process.exit(0);
}

mkdirSync(OUT, { recursive: true });

SHOTS.forEach((shot) => {
  const url = `file://${TEMPLATE}?title=${encodeURIComponent(shot.title)}&sub=${encodeURIComponent(shot.sub)}&eyebrow=${encodeURIComponent(shot.eyebrow)}`;
  try {
    execFileSync(
      chrome,
      ['--headless', '--disable-gpu', '--screenshot=' + join(OUT, shot.file), '--window-size=1200,630', '--hide-scrollbars', url],
      { stdio: 'pipe' },
    );
    console.log(`  ✓ public/og/${shot.file}`);
  } catch (error) {
    console.warn(`  ⚠ failed: ${shot.file}`, String(error));
  }
});
