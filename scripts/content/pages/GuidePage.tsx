import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { marked } from 'marked';
import { DOMAIN_CONTENT } from '../../../content/domains';
import { DOMAINS } from '../../../src/domain/catalog';
import { EDITOR_NAME } from '../../../content/site.config';
import { appUrl, href } from '../seo/meta';
import { articleJsonLd, breadcrumbJsonLd, siteJsonLd } from '../seo/jsonld';
import { GUIDES } from './guides';
import { Crumbs } from './Chrome';

const __dirname = dirname(fileURLToPath(import.meta.url));
const GUIDES_DIR = join(__dirname, '../../../content/guides');

/** 解析 markdown frontmatter（简化版，只用自有文件，格式受控） */
export function parseGuide(slug: string): {
  meta: { title: string; description: string; date: string; relatedDomains: string[] };
  html: string;
} {
  const raw = readFileSync(join(GUIDES_DIR, `${slug}.md`), 'utf-8');
  const match = raw.match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/);
  if (!match) throw new Error(`Guide missing frontmatter: ${slug}`);
  const [, front, body] = match;
  const meta: Record<string, unknown> = {};
  front.split('\n').forEach((line) => {
    const idx = line.indexOf(':');
    if (idx < 0) return;
    const key = line.slice(0, idx).trim();
    let value = line.slice(idx + 1).trim();
    if (key === 'relatedDomains') {
      meta[key] = value
        .replace(/^\[|\]$/g, '')
        .split(',')
        .map((item) => item.trim())
        .filter(Boolean);
    } else {
      meta[key] = value;
    }
  });
  const html = (marked.parse(body) as string).replace(
    /href="(?!https?:|#|mailto:)([^"]+)"/g,
    (_match, path: string) => `href="${href(path)}"`,
  );
  return {
    meta: {
      title: String(meta.title),
      description: String(meta.description),
      date: String(meta.date),
      relatedDomains: (meta.relatedDomains as string[]) || [],
    },
    html,
  };
}

export function GuidePage({ slug }: { slug: string }) {
  const { meta, html } = parseGuide(slug);
  const related = meta.relatedDomains
    .filter((key) => DOMAIN_CONTENT[key])
    .map((key) => ({ key, content: DOMAIN_CONTENT[key], label: DOMAINS[key]?.label || key }));

  return (
    <>
      <Crumbs items={[{ name: '指南', path: 'guides/' }, { name: meta.title }]} />
      <div className="wrap">
        <article className="page-hero" style={{ paddingBottom: 0 }}>
          <p className="eyebrow">指南 / GUIDE</p>
          <h1 className="page-title" style={{ maxWidth: '16em' }}>{meta.title}</h1>
          <div className="article-meta">
            <span>{meta.date}</span>
            <span>·</span>
            <span>{EDITOR_NAME}</span>
          </div>
        </article>
        <div className="section article-body" dangerouslySetInnerHTML={{ __html: html }} />
        {related.length > 0 && (
          <section className="section">
            <h2 className="section-title">相关学习路线</h2>
            <div className="card-grid">
              {related.map(({ key, content, label }) => (
                <a className="card" href={href(`routes/${content.slug}/`)} key={key}>
                  <span className="card-mark">ROUTE</span>
                  <h3>{label}</h3>
                  <p>{content.h1}</p>
                  <span className="card-foot">查看路线 →</span>
                </a>
              ))}
            </div>
          </section>
        )}
        <div className="cta-band">
          <div>
            <h2>用一句话生成你的路线</h2>
            <p>把这篇文章的方法变成你自己的计划：输入想法，几秒钟得到完整路线。</p>
          </div>
          <a className="btn-primary" href={appUrl({})}>
            免费生成路线 ↗
          </a>
        </div>
      </div>
    </>
  );
}

export function GuideIndexPage() {
  const items = GUIDES.map((guide) => {
    const { meta } = parseGuide(guide.slug);
    return { ...guide, meta };
  });
  return (
    <>
      <Crumbs items={[{ name: '指南' }]} />
      <div className="wrap">
        <section className="page-hero">
          <p className="eyebrow">GUIDES</p>
          <h1 className="page-title">自学方法论指南</h1>
          <p className="page-lede">
            路线怎么做、怎么坚持、怎么验收——这些文章是途谱背后的方法论，
            读完每一篇都能直接用在任何学习上。
          </p>
        </section>
        <div className="card-grid">
          {items.map((guide) => (
            <a className="card" href={href(`guides/${guide.slug}/`)} key={guide.slug}>
              <span className="card-mark">{guide.meta.date}</span>
              <h3>{guide.meta.title}</h3>
              <p>{guide.meta.description}</p>
              <span className="card-foot">阅读 →</span>
            </a>
          ))}
        </div>
      </div>
    </>
  );
}

export function guideJsonLd(slug: string): Record<string, unknown>[] {
  const guide = GUIDES.find((item) => item.slug === slug);
  if (!guide) throw new Error(`Unknown guide: ${slug}`);
  const { meta } = parseGuide(slug);
  return [
    ...siteJsonLd(),
    breadcrumbJsonLd([
      { name: '途谱', path: '/' },
      { name: '指南', path: 'guides/' },
      { name: meta.title, path: `guides/${slug}/` },
    ]),
    articleJsonLd({
      title: meta.title,
      description: meta.description,
      path: `guides/${slug}/`,
      datePublished: meta.date,
    }),
  ];
}

export function guidesIndexJsonLd(): Record<string, unknown>[] {
  return [
    ...siteJsonLd(),
    breadcrumbJsonLd([
      { name: '途谱', path: '/' },
      { name: '指南', path: 'guides/' },
    ]),
  ];
}
