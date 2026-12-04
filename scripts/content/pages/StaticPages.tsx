import { DOMAIN_CONTENT } from '../../../content/domains';
import { TEMPLATES } from '../../../content/templates';
import { DOMAINS } from '../../../src/domain/catalog';
import { SITE_FAQ } from '../../../content/site.config';
import { appUrl, href } from '../seo/meta';
import { breadcrumbJsonLd, faqJsonLd, itemListJsonLd, siteJsonLd } from '../seo/jsonld';
import { DEEP_DOMAIN_KEYS, type PageEntry } from './registry';
import { Crumbs } from './Chrome';

/** /routes/ 领域索引页 */
export function RoutesIndexPage() {
  return (
    <>
      <Crumbs items={[{ name: '学习路线' }]} />
      <div className="wrap">
        <section className="page-hero">
          <p className="eyebrow">ROUTE LIBRARY</p>
          <h1 className="page-title">学习路线库：10 个领域，从入门到精通</h1>
          <p className="page-lede">
            每个领域一条完整路线：5 个阶段、可验证的验收标准、按你的每周时间排期。
            点击任意领域查看路线详情，或直接生成你自己的版本。
          </p>
        </section>
        <div className="card-grid">
          {DEEP_DOMAIN_KEYS.map((key) => {
            const pack = DOMAINS[key];
            const content = DOMAIN_CONTENT[key];
            return (
              <a className="card" href={href(`routes/${content.slug}/`)} key={key}>
                <span className="card-mark">{pack.mark}</span>
                <h3>{pack.label}</h3>
                <p>{content.painPoints[0]}</p>
                <span className="card-foot">{pack.stages.length} 个阶段 · 查看路线 →</span>
              </a>
            );
          })}
        </div>
        <div className="cta-band">
          <div>
            <h2>找不到你的方向？</h2>
            <p>输入一句你的想法，途谱会判读领域并生成对应路线——不在这 10 个领域内也可以。</p>
          </div>
          <a className="btn-primary" href={appUrl({})}>
            生成我的路线 ↗
          </a>
        </div>
      </div>
    </>
  );
}

export function routesIndexJsonLd(): Record<string, unknown>[] {
  return [
    ...siteJsonLd(),
    breadcrumbJsonLd([
      { name: '途谱', path: '/' },
      { name: '学习路线', path: 'routes/' },
    ]),
    itemListJsonLd(
      DEEP_DOMAIN_KEYS.map((key) => ({
        name: DOMAIN_CONTENT[key].h1,
        path: `routes/${DOMAIN_CONTENT[key].slug}/`,
        description: DOMAIN_CONTENT[key].description,
      })),
    ),
  ];
}

/** /templates/ 模板库页 */
export function TemplatesPage() {
  return (
    <>
      <Crumbs items={[{ name: '模板库' }]} />
      <div className="wrap">
        <section className="page-hero">
          <p className="eyebrow">TEMPLATES</p>
          <h1 className="page-title">路线模板库：一句话生成你的学习路线</h1>
          <p className="page-lede">
            这些是真实用户常输入的想法。点击任意模板，立即生成一条完整路线——
            阶段、任务、验收标准、按周排期，全都有。
          </p>
        </section>
        <div className="tpl-grid">
          {TEMPLATES.map((tpl) => (
            <div className="tpl-card" key={tpl.label}>
              <span className="tpl-label">{tpl.label}</span>
              <p className="tpl-text">「{tpl.text}」</p>
              <div className="tpl-meta">
                <span>{tpl.domainLabel}</span>
                <span>·</span>
                <span>每周约 {tpl.weekly}h</span>
                <span>·</span>
                <span>{tpl.durationHint}</span>
              </div>
              <a className="tpl-go" href={appUrl({ idea: tpl.text, autostart: true })}>
                立即生成这条路线 →
              </a>
            </div>
          ))}
        </div>
      </div>
    </>
  );
}

export function templatesJsonLd(): Record<string, unknown>[] {
  return [
    ...siteJsonLd(),
    breadcrumbJsonLd([
      { name: '途谱', path: '/' },
      { name: '模板库', path: 'templates/' },
    ]),
    itemListJsonLd(
      TEMPLATES.map((tpl) => ({
        name: tpl.label,
        path: `/?idea=${encodeURIComponent(tpl.text)}&autostart=1`,
        description: tpl.text,
      })),
    ),
  ];
}

/** /faq/ 页面 */
export function FaqPage() {
  return (
    <>
      <Crumbs items={[{ name: '常见问题' }]} />
      <div className="wrap">
        <section className="page-hero">
          <p className="eyebrow">FAQ</p>
          <h1 className="page-title">常见问题</h1>
          <p className="page-lede">
            关于产品怎么用、数据与隐私、AI 功能，以及途谱与其他学习工具的区别。
          </p>
        </section>
        {SITE_FAQ.map((group) => (
          <section className="section" key={group.title} style={{ marginTop: 40 }}>
            <p className="faq-group-title">{group.title}</p>
            <div className="faq-list">
              {group.items.map((item) => (
                <div className="faq-item" key={item.q}>
                  <h3>{item.q}</h3>
                  <p>{item.a}</p>
                </div>
              ))}
            </div>
          </section>
        ))}
        <div className="cta-band">
          <div>
            <h2>还有其他问题？</h2>
            <p>最快的回答方式：直接生成一条路线，用起来就明白了。</p>
          </div>
          <a className="btn-primary" href={appUrl({})}>
            免费试用 ↗
          </a>
        </div>
      </div>
    </>
  );
}

export function faqJsonLdForPage(): Record<string, unknown>[] {
  return [
    ...siteJsonLd(),
    breadcrumbJsonLd([
      { name: '途谱', path: '/' },
      { name: '常见问题', path: 'faq/' },
    ]),
    faqJsonLd(SITE_FAQ.flatMap((group) => group.items)),
  ];
}

/** /about/ 页面 */
export function AboutPage() {
  return (
    <>
      <Crumbs items={[{ name: '关于' }]} />
      <div className="wrap">
        <section className="page-hero">
          <p className="eyebrow">ABOUT</p>
          <h1 className="page-title">路线比课程重要</h1>
        </section>
        <div className="prose" style={{ maxWidth: '46em' }}>
          <p>
            途谱的名字来自「途径与图谱」。我们相信：自学失败大多不是因为意志力，
            而是因为<strong>只有目标、没有路线</strong>——收藏了一堆教程，却不知道先学哪个、
            学到什么程度算够、卡住了找谁问。
          </p>
          <p>
            所以途谱做的不是课程，也不是内容社区，而是把你的「一句想法」翻译成一条
            <strong>可执行的路线</strong>：5 个阶段，每个阶段有目标、任务、产出物和验收标准；
            之后按周跟踪，按复盘自动重排。路线不是刻好的石头，而是随你反馈不断调整的地图。
          </p>
          <h2 style={{ fontSize: 22, margin: '36px 0 12px' }}>为什么不做账号和云同步</h2>
          <p>
            你的学习数据只存在你的浏览器里。这不是功能缺失，而是设计决策：
            学习记录是私人的事，不值得为此交出一份云端副本。没有账号意味着没有数据泄露的可能、
            没有服务关停带走数据的风险、没有注册流程的摩擦。打开就能用，关掉就属于你。
          </p>
          <h2 style={{ fontSize: 22, margin: '36px 0 12px' }}>AI 是助手，不是主人</h2>
          <p>
            途谱的规则引擎可以独立完成全部工作；AI 是可选增强。配置 AI 后，
            它只返回<strong>待确认的修改预览</strong>——逐字段、逐操作确认后才会应用，
            永远不会在你不知情时改写你的路线。校验失败或网络异常时，自动回到规则结果。
          </p>
          <h2 style={{ fontSize: 22, margin: '36px 0 12px' }}>技术说明</h2>
          <p>
            纯前端单页应用（React + TypeScript），无后端、无数据库、无追踪脚本。
            数据保存在浏览器 localStorage，支持导出 JSON 备份。单文件版
            <code style={{ fontSize: '0.9em' }}>tupu-single.html</code> 可离线使用。
          </p>
        </div>
        <div className="cta-band">
          <div>
            <h2>从一句想法开始</h2>
            <p>说出你想成为的样子，剩下的交给路线。</p>
          </div>
          <a className="btn-primary" href={appUrl({})}>
            生成我的路线 ↗
          </a>
        </div>
      </div>
    </>
  );
}

export function aboutJsonLd(): Record<string, unknown>[] {
  return [
    ...siteJsonLd(),
    breadcrumbJsonLd([
      { name: '途谱', path: '/' },
      { name: '关于', path: 'about/' },
    ]),
  ];
}

/** 404 页 */
export function NotFoundPage() {
  return (
    <div className="wrap notfound">
      <p className="code">404 / LOST</p>
      <h1>这条路不在地图上</h1>
      <p>你找的页面不存在或已被移动。回到首页，从一句想法重新开始。</p>
      <a className="btn-primary" href={href('/')}>
        回到首页 ↗
      </a>
    </div>
  );
}

export function notFoundJsonLd(): Record<string, unknown>[] {
  return siteJsonLd();
}
