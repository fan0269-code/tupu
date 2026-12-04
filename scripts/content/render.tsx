import { renderToStaticMarkup } from 'react-dom/server';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { ReactElement } from 'react';
import { renderMeta, type PageMeta } from './seo/meta';
import { renderJsonLd } from './seo/jsonld';
import { SiteFooter, SiteHeader } from './pages/Chrome';

const __dirname = dirname(fileURLToPath(import.meta.url));
const CONTENT_CSS = readFileSync(join(__dirname, 'styles/content.css'), 'utf-8');

const FONT_PRELOAD = `
    <link rel="preconnect" href="https://fonts.googleapis.com" />
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
    <link href="https://fonts.googleapis.com/css2?family=IBM+Plex+Mono:wght@400;500&family=Noto+Sans+SC:wght@400;500;700;900&family=Noto+Serif+SC:wght@500;600;700;900&display=swap" rel="stylesheet" />`;

export function renderPage(
  meta: PageMeta,
  jsonLdGraph: Record<string, unknown>[],
  body: ReactElement,
): string {
  const markup = renderToStaticMarkup(
    <>
      <SiteHeader />
      <main>{body}</main>
      <SiteFooter />
    </>,
  );
  return [
    '<!doctype html>',
    '<html lang="zh-CN">',
    '  <head>',
    `    ${renderMeta(meta)}`,
    FONT_PRELOAD,
    `    <style>${CONTENT_CSS}</style>`,
    `    ${renderJsonLd(jsonLdGraph)}`,
    '  </head>',
    '  <body>',
    markup,
    '  </body>',
    '</html>',
  ].join('\n');
}
