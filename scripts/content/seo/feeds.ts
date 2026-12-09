import { BRAND, SITE_FAQ } from '../../../content/site.config';
import { DOMAIN_CONTENT } from '../../../content/domains';
import { GUIDES } from '../pages/guides';
import { DEEP_DOMAIN_KEYS, type PageEntry } from '../pages/registry';
import { absoluteUrl, href } from './meta';

export function sitemapXml(pages: PageEntry[]): string {
  const today = new Date().toISOString().slice(0, 10);
  const urls = [
    { loc: absoluteUrl('/'), priority: '1.0' },
    ...pages.map((page) => ({
      loc: absoluteUrl(page.path),
      priority: page.priority.toFixed(1),
    })),
  ];
  const body = urls
    .map(
      (url) => `  <url>
    <loc>${url.loc}</loc>
    <lastmod>${today}</lastmod>
    <priority>${url.priority}</priority>
  </url>`,
    )
    .join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${body}
</urlset>
`;
}

export function robotsTxt(): string {
  return `User-agent: *
Allow: /

Sitemap: ${absoluteUrl('sitemap.xml')}
`;
}

/** llms.txt：站点简介 + 核心页面清单（llmstxt.org 规范） */
export function llmsTxt(): string {
  const lines: string[] = [
    `# ${BRAND.name}`,
    '',
    `> ${BRAND.slogan}`,
    '',
    '途谱是一个纯前端的学习路线生成工具：输入一句想法，得到 5 阶段、按周排期、可随反馈调整的个人学习路线。无账号、无后端，所有数据保存在用户浏览器。',
    '',
    '## 工具',
    '',
    `- [生成学习路线](${absoluteUrl('/')})：输入想法 + 每周小时数，生成完整路线`,
    `- [路线模板库](${absoluteUrl('templates/')})：预置想法一键生成`,
    '',
    '## 学习路线',
    '',
    ...DEEP_DOMAIN_KEYS.map((key) => {
      const content = DOMAIN_CONTENT[key];
      return `- [${content.h1}](${absoluteUrl(`routes/${content.slug}/`)})`;
    }),
    '',
    '## 指南',
    '',
    ...(GUIDES.length
      ? GUIDES.map((guide) => `- [${guide.title}](${absoluteUrl(`guides/${guide.slug}/`)})：${guide.description}`)
      : ['- （方法论文章建设中）']),
    '',
    '## 其他',
    '',
    `- [常见问题](${absoluteUrl('faq/')})：产品用法、数据与隐私、AI 功能`,
    `- [关于途谱](${absoluteUrl('about/')})：谁在运营、做什么与不做什么`,
    `- [隐私政策](${absoluteUrl('privacy/')})：数据存在浏览器、可选 AI 发送的字段、联系方式`,
    `- [联系](${absoluteUrl('contact/')})：页面上的 hello@tupu.local 是占位地址，目前不能收信`,
    '',
  ];
  return lines.join('\n');
}

/** llms-full.txt：追加 FAQ 全文与文章正文（AI 引擎引用优化） */
export function llmsFullTxt(guideBodies: { title: string; slug: string; text: string }[]): string {
  const parts: string[] = [llmsTxt(), '', '---', '', '## FAQ 全文', ''];
  SITE_FAQ.forEach((group) => {
    parts.push(`### ${group.title}`, '');
    group.items.forEach((item) => {
      parts.push(`**${item.q}**`, '', item.a, '');
    });
  });
  if (guideBodies.length) {
    parts.push('---', '', '## 指南全文', '');
    guideBodies.forEach((guide) => {
      parts.push(`### ${guide.title}`, '', guide.text, '');
    });
  }
  return parts.join('\n');
}

export function webManifest(): string {
  return JSON.stringify(
    {
      name: BRAND.name,
      short_name: BRAND.shortName,
      description: BRAND.slogan,
      start_url: href('/'),
      display: 'standalone',
      background_color: BRAND.themeColor,
      theme_color: BRAND.themeColor,
      icons: [
        { src: href('favicon.svg'), sizes: 'any', type: 'image/svg+xml' },
        { src: href('favicon-32.png'), sizes: '32x32', type: 'image/png' },
        { src: href('apple-touch-icon.png'), sizes: '180x180', type: 'image/png' },
      ],
    },
    null,
    2,
  );
}
