/**
 * 生成 PWA 图标 PNG（从 favicon.svg 截图）。
 * best-effort：找不到 Chrome 时跳过，构建不失败。
 */
import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dirname, '..');
const OUT = join(ROOT, 'public');

const CHROME_CANDIDATES = [
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/Applications/Chromium.app/Contents/MacOS/Chromium',
  'google-chrome',
  'chromium',
];

const SIZES = [
  { file: 'icon-192.png', size: 192 },
  { file: 'icon-512.png', size: 512 },
  { file: 'apple-touch-icon.png', size: 180 },
  { file: 'favicon-32.png', size: 32 },
];

function findChrome() {
  for (const candidate of CHROME_CANDIDATES) {
    try {
      execFileSync(candidate, ['--version'], { stdio: 'pipe' });
      return candidate;
    } catch {
      // next
    }
  }
  return null;
}

const chrome = findChrome();
if (!chrome) {
  console.warn('⚠ Chrome not found, skipping icon generation.');
  process.exit(0);
}

const svg = `data:image/svg+xml,${encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="14" fill="#14211b"/><path d="M18 46 L18 18 M18 24 L42 24 M18 32 L36 32 M18 40 L32 40" stroke="#e9eeea" stroke-width="5" stroke-linecap="round" fill="none"/><circle cx="46" cy="42" r="7" fill="#c34a27"/></svg>',
)}`;

const html = `<!doctype html><html><head><style>body{margin:0;display:flex;align-items:center;justify-content:center;height:100vh;background:#e9eeea}img{width:100%;height:100%}</style></head><body><img src="${svg}"></body></html>`;
const tmp = join(ROOT, 'node_modules/.icon-tmp.html');
writeFileSync(tmp, html);

mkdirSync(OUT, { recursive: true });

SIZES.forEach(({ file, size }) => {
  try {
    execFileSync(
      chrome,
      ['--headless', '--disable-gpu', `--screenshot=${join(OUT, file)}`, `--window-size=${size},${size}`, '--hide-scrollbars', `file://${tmp}`],
      { stdio: 'pipe' },
    );
    console.log(`  ✓ public/${file}`);
  } catch (error) {
    console.warn(`  ⚠ failed: ${file}`, String(error));
  }
});

try {
  execFileSync('rm', [tmp], { stdio: 'pipe' });
} catch {
  // ignore
}
