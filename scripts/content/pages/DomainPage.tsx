import { DOMAIN_CONTENT } from '../../../content/domains';
import { BRAND, type FaqItem } from '../../../content/site.config';
import { TEMPLATES } from '../../../content/templates';
import { DOMAINS, resolveDomainPack } from '../../../src/domain/catalog';
import type { PageEntry } from './registry';
import { href, appUrl } from '../seo/meta';
import {
  breadcrumbJsonLd,
  faqJsonLd,
  howToJsonLd,
  siteJsonLd,
  type HowToStep,
} from '../seo/jsonld';
import { Crumbs } from './Chrome';

const TASK_TYPE_LABELS: Record<string, string> = {
  read: '学习',
  practice: '实践',
  project: '项目',
  review: '复盘',
  assess: '评估',
};

export function DomainPage({ entry }: { entry: PageEntry }) {
  const key = entry.domainKey!;
  const subKey = entry.subdomainKey;
  const pack = resolveDomainPack(key, subKey) || DOMAINS[key];
  const content = DOMAIN_CONTENT[key];
  if (!pack || !content) throw new Error(`Missing domain data: ${key}`);
  const sub = subKey ? DOMAINS[key].subdomains.find((item) => item.key === subKey) : null;
  const isSub = Boolean(sub);

  const otherDomains = Object.values(DOMAIN_CONTENT)
    .filter((item) => item.key !== key)
    .slice(0, 3)
    .map((item) => ({ slug: item.slug, h1: item.h1, label: DOMAINS[item.key]?.label || item.key }));
  const relatedTemplates = TEMPLATES.filter((tpl) => tpl.domainKey === key).slice(0, 3);
  const siblingSubs = isSub
    ? DOMAINS[key].subdomains.filter((item) => item.key !== subKey)
    : [];

  const crumbsItems = isSub
    ? [
        { name: '学习路线', path: 'routes/' },
        { name: DOMAINS[key].label, path: `routes/${content.slug}/` },
        { name: sub!.label },
      ]
    : [{ name: '学习路线', path: 'routes/' }, { name: pack.label }];

  const eyebrow = isSub ? `${DOMAINS[key].label} · ${sub!.label}` : `学习路线 / ${pack.mark}`;
  const h1 = isSub ? `${sub!.label}学习路线` : content.h1;
  const lede = isSub
    ? `${DOMAINS[key].label}的${sub!.label}方向：${sub!.focus}。完整的 5 阶段路线，按你的每周时间排期。`
    : content.description;

  return (
    <>
      <Crumbs items={crumbsItems} />
      <div className="wrap">
        <section className="page-hero">
          <p className="eyebrow">{eyebrow}</p>
          <h1 className="page-title">{h1}</h1>
          <p className="page-lede">{lede}</p>
        </section>

        <section className="section">
          <h2 className="section-title">
            <span className="section-num">01</span>你是不是也卡在这里
          </h2>
          <div className="prose">
            {content.painPoints.map((pain) => (
              <p key={pain}>「{pain}」</p>
            ))}
            <p>
              这些问题共同的根源是：<strong>只有目标，没有路线</strong>。
              途谱把「{pack.label}」拆成 {pack.stages.length} 个阶段，
              每个阶段都有目标、任务、产出物和验收标准，按你的每周时间排期。
            </p>
          </div>
        </section>

        <section className="section">
          <h2 className="section-title">
            <span className="section-num">02</span>路线长什么样
          </h2>
          <div className="stage-rail">
            {pack.stages.map((stage, index) => (
              <div className="stage-item" key={stage.slug}>
                <span className="stage-num">{String(index + 1).padStart(2, '0')}</span>
                <div className="stage-body">
                  <h3>{stage.title}</h3>
                  <p className="stage-tagline">{stage.tagline}</p>
                  <p className="stage-summary">{stage.objective}</p>
                  <p className="stage-goal">
                    <strong>阶段目标：</strong>
                    {stage.deliverable}
                  </p>
                  <div className="stage-tasks">
                    {stage.tasks.map((task) => (
                      <span className="stage-task" key={task.slug}>
                        <span className="t-type">{TASK_TYPE_LABELS[task.type] || task.type}</span>
                        {task.title} · {task.hours}h
                      </span>
                    ))}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>

        {siblingSubs.length > 0 && (
          <section className="section">
            <h2 className="section-title">
              <span className="section-num">03</span>其他{DOMAINS[key].label}方向
            </h2>
            <div className="chip-row">
              {siblingSubs.map((item) => (
                <a className="chip" href={href(`routes/${content.slug}/${item.key}/`)} key={item.key} title={item.focus}>
                  {item.label}
                </a>
              ))}
              <a className="chip" href={href(`routes/${content.slug}/`)}>← 完整{DOMAINS[key].label}路线</a>
            </div>
          </section>
        )}

        {!isSub && pack.subdomains.length > 0 && (
          <section className="section">
            <h2 className="section-title">
              <span className="section-num">03</span>选一个更具体的方向
            </h2>
            <div className="chip-row">
              {pack.subdomains.map((item) => (
                <a
                  className="chip"
                  href={appUrl({ idea: `我想学${item.label}`, autostart: true })}
                  key={item.key}
                  title={item.focus}
                >
                  {item.label}
                </a>
              ))}
            </div>
            <p className="prose" style={{ marginTop: 12 }}>
              点击任一方向，直接生成该方向的路线。
            </p>
          </section>
        )}

        <section className="section">
          <h2 className="section-title">
            <span className="section-num">0{pack.subdomains.length ? 4 : 3}</span>常见问题
          </h2>
          <div className="faq-list">
            {content.faqs.map((faq) => (
              <div className="faq-item" key={faq.q}>
                <h3>{faq.q}</h3>
                <p>{faq.a}</p>
              </div>
            ))}
          </div>
        </section>

        {relatedTemplates.length > 0 && (
          <section className="section">
            <h2 className="section-title">
              <span className="section-num">05</span>可以直接开始的模板
            </h2>
            <div className="tpl-grid">
              {relatedTemplates.map((tpl) => (
                <div className="tpl-card" key={tpl.label}>
                  <span className="tpl-label">{tpl.label}</span>
                  <p className="tpl-text">「{tpl.text}」</p>
                  <div className="tpl-meta">
                    <span>{tpl.domainLabel}</span>
                    <span>·</span>
                    <span>{tpl.durationHint}</span>
                  </div>
                  <a className="tpl-go" href={appUrl({ idea: tpl.text, autostart: true })}>
                    立即生成这条路线 →
                  </a>
                </div>
              ))}
            </div>
          </section>
        )}

        <div className="cta-band">
          <div>
            <h2>生成我的{pack.label}路线</h2>
            <p>输入一句你的想法，几秒钟得到一条可执行的完整路线。无需注册，数据只存在你的浏览器。</p>
          </div>
          <a className="btn-primary" href={appUrl({ domain: key })}>
            免费生成路线 ↗
          </a>
        </div>

        <section className="section">
          <h2 className="section-title">看看其他领域</h2>
          <div className="card-grid">
            {otherDomains.map((item) => (
              <a className="card" href={href(`routes/${item.slug}/`)} key={item.slug}>
                <span className="card-mark">ROUTE</span>
                <h3>{item.label}</h3>
                <p>{item.h1}</p>
                <span className="card-foot">查看路线 →</span>
              </a>
            ))}
          </div>
        </section>
      </div>
    </>
  );
}

/** 领域页 JSON-LD：WebSite + SoftwareApplication + Breadcrumb + HowTo + FAQ */
export function domainJsonLd(entry: PageEntry): Record<string, unknown>[] {
  const key = entry.domainKey!;
  const subKey = entry.subdomainKey;
  const pack = resolveDomainPack(key, subKey) || DOMAINS[key];
  const content = DOMAIN_CONTENT[key];
  const sub = subKey ? DOMAINS[key].subdomains.find((item) => item.key === subKey) : null;
  const steps: HowToStep[] = pack.stages.map((stage) => ({
    name: stage.title,
    text: `${stage.tagline}。${stage.objective}`,
    items: stage.tasks.map((task) => task.title),
  }));
  const crumbs = sub
    ? [
        { name: BRAND.shortName, path: '/' },
        { name: '学习路线', path: 'routes/' },
        { name: DOMAINS[key].label, path: `routes/${content.slug}/` },
        { name: sub.label, path: entry.path },
      ]
    : [
        { name: BRAND.shortName, path: '/' },
        { name: '学习路线', path: 'routes/' },
        { name: pack.label, path: entry.path },
      ];
  return [
    ...siteJsonLd(),
    breadcrumbJsonLd(crumbs),
    howToJsonLd(`如何从零学会${pack.label}`, content.description, steps),
    faqJsonLd(content.faqs as FaqItem[]),
  ];
}
