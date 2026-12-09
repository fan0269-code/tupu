import { mkdirSync, writeFileSync, readFileSync, readdirSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { renderPage } from './render';
import { REGISTRY, type PageEntry } from './pages/registry';
import { DomainPage, domainJsonLd } from './pages/DomainPage';
import {
  AboutPage,
  aboutJsonLd,
  ContactPage,
  contactJsonLd,
  FaqPage,
  faqJsonLdForPage,
  NotFoundPage,
  notFoundJsonLd,
  PrivacyPage,
  privacyJsonLd,
  RoutesIndexPage,
  routesIndexJsonLd,
  TemplatesPage,
  templatesJsonLd,
} from './pages/StaticPages';
import { GuidePage, guideJsonLd, GuideIndexPage, guidesIndexJsonLd } from './pages/GuidePage';
import { sitemapXml, robotsTxt, llmsTxt, llmsFullTxt } from './seo/feeds';
import { BRAND, assertSiteOrigin } from '../../content/site.config';

assertSiteOrigin();

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dirname, '../..');
const DIST = join(ROOT, 'dist');

function write(path: string, content: string): void {
  const target = join(DIST, path);
  mkdirSync(dirname(target), { recursive: true });
  writeFileSync(target, content, 'utf-8');
  console.log(`  ✓ ${path}`);
}

function renderEntry(entry: PageEntry): void {
  const meta = {
    title: entry.title,
    description: entry.description,
    path: entry.path,
    ogType: entry.type === 'guide' ? ('article' as const) : ('website' as const),
  };
  let body;
  let graph;
  switch (entry.type) {
    case 'routes-index':
      body = RoutesIndexPage();
      graph = routesIndexJsonLd();
      break;
    case 'domain':
    case 'subdomain':
      body = DomainPage({ entry });
      graph = domainJsonLd(entry);
      break;
    case 'guides-index':
      body = GuideIndexPage();
      graph = guidesIndexJsonLd();
      break;
    case 'guide':
      body = GuidePage({ slug: entry.guideSlug! });
      graph = guideJsonLd(entry.guideSlug!);
      break;
    case 'templates':
      body = TemplatesPage();
      graph = templatesJsonLd();
      break;
    case 'faq':
      body = FaqPage();
      graph = faqJsonLdForPage();
      break;
    case 'about':
      body = AboutPage();
      graph = aboutJsonLd();
      break;
    case 'privacy':
      body = PrivacyPage();
      graph = privacyJsonLd();
      break;
    case 'contact':
      body = ContactPage();
      graph = contactJsonLd();
      break;
    default:
      return;
  }
  write(join(entry.path, 'index.html'), renderPage(meta, graph, body));
}

function loadGuides(): { title: string; slug: string; text: string }[] {
  const dir = join(ROOT, 'content/guides');
  if (!existsSync(dir)) return [];
  return readdirSync(dir)
    .filter((file) => file.endsWith('.md'))
    .map((file) => {
      const raw = readFileSync(join(dir, file), 'utf-8');
      return { title: file.replace(/\.md$/, ''), slug: file.replace(/\.md$/, ''), text: raw };
    });
}

console.log('Building content pages...');
REGISTRY.forEach(renderEntry);

// 静态资产
write('sitemap.xml', sitemapXml(REGISTRY));
write('robots.txt', robotsTxt());
write('llms.txt', llmsTxt());
write('llms-full.txt', llmsFullTxt(loadGuides()));
write(
  '404.html',
  renderPage(
    {
      title: '页面不存在',
      description: '这条路不在地图上。回到首页，从一句想法重新开始。',
      path: '404.html',
      ogType: 'website',
      noindex: true,
    },
    notFoundJsonLd(),
    NotFoundPage(),
  ),
);

console.log(`Done: ${REGISTRY.length} pages + feeds.`);
void BRAND;
