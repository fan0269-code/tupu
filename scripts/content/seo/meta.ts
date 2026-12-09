import { SITE_ORIGIN, SITE_BASE, BRAND } from '../../../content/site.config';

/** 拼接站内路径（SITE_BASE 开头） */
export function href(path: string): string {
  const base = SITE_BASE.endsWith('/') ? SITE_BASE : `${SITE_BASE}/`;
  const clean = path.startsWith('/') ? path.slice(1) : path;
  return `${base}${clean}`;
}

/** 拼接绝对 URL（canonical / OG / sitemap 用）。origin 只取协议和域名，路径一律由 SITE_BASE 提供。 */
export function absoluteUrl(path: string): string {
  const origin = new URL(SITE_ORIGIN).origin;
  return `${origin}${href(path)}`;
}

/** 应用跳转链接：预填想法 / 领域 */
export function appUrl(params: { idea?: string; domain?: string; autostart?: boolean }): string {
  const search = new URLSearchParams();
  if (params.idea) search.set('idea', params.idea);
  if (params.domain) search.set('domain', params.domain);
  if (params.autostart) search.set('autostart', '1');
  const qs = search.toString();
  return href(`/${qs ? `?${qs}` : ''}`);
}

export type PageMeta = {
  title: string;
  description: string;
  path: string;
  ogType: 'website' | 'article';
  ogImage?: string;
  /** 仅 404：输出 noindex，且不写指向自身的 canonical / og:url。 */
  noindex?: boolean;
};

/** 渲染 <head> 内 meta 标签（不含 JSON-LD） */
export function renderMeta(meta: PageMeta): string {
  const title = `${meta.title} | ${BRAND.name}`;
  const canonical = meta.noindex ? '' : absoluteUrl(meta.path);
  const ogImage = absoluteUrl(meta.ogImage || BRAND.ogImage.route);
  return [
    `<meta charset="utf-8" />`,
    `<meta name="viewport" content="width=device-width, initial-scale=1" />`,
    `<title>${escapeHtml(title)}</title>`,
    `<meta name="description" content="${escapeHtml(meta.description)}" />`,
    ...(meta.noindex ? [`<meta name="robots" content="noindex, follow" />`] : []),
    ...(canonical ? [`<link rel="canonical" href="${escapeHtml(canonical)}" />`] : []),
    `<meta name="theme-color" content="${BRAND.themeColor}" />`,
    `<link rel="icon" href="${escapeHtml(href('favicon.svg'))}" type="image/svg+xml" />`,
    `<link rel="icon" href="${escapeHtml(href('favicon-32.png'))}" sizes="32x32" type="image/png" />`,
    `<link rel="apple-touch-icon" href="${escapeHtml(href('apple-touch-icon.png'))}" />`,
    `<link rel="manifest" href="${escapeHtml(href('manifest.webmanifest'))}" />`,
    `<meta property="og:type" content="${meta.ogType}" />`,
    `<meta property="og:title" content="${escapeHtml(title)}" />`,
    `<meta property="og:description" content="${escapeHtml(meta.description)}" />`,
    ...(canonical ? [`<meta property="og:url" content="${escapeHtml(canonical)}" />`] : []),
    `<meta property="og:image" content="${escapeHtml(ogImage)}" />`,
    `<meta property="og:locale" content="zh_CN" />`,
    `<meta property="og:site_name" content="${escapeHtml(BRAND.name)}" />`,
    `<meta name="twitter:card" content="summary_large_image" />`,
    `<meta name="twitter:title" content="${escapeHtml(title)}" />`,
    `<meta name="twitter:description" content="${escapeHtml(meta.description)}" />`,
    `<meta name="twitter:image" content="${escapeHtml(ogImage)}" />`,
  ].join('\n    ');
}

export function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}
