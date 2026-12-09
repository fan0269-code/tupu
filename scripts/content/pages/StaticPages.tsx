import { DOMAIN_CONTENT } from '../../../content/domains';
import { TEMPLATES } from '../../../content/templates';
import { DOMAINS } from '../../../src/domain/catalog';
import { BRAND, CONTACT_EMAIL, EDITOR_NAME, PRIVACY_UPDATED, SITE_FAQ } from '../../../content/site.config';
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
          <h1 className="page-title">学习路线库：10 个领域，收到可验证作品</h1>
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
            这些是编者写的示例句子，不是真实用户原话。点击任意模板，生成一条完整路线——
            阶段、任务、验收标准、按周排期都有。卡片上的周数是示意，允许偏差。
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
          <h2 style={{ fontSize: 22, margin: '36px 0 12px' }}>谁在运营</h2>
          <p>
            途谱由{BRAND.operator}运营，是一个个人项目，不是培训机构，也没有课程销售。
            站点上的方法论文章以「{EDITOR_NAME}」署名，这是本站的编辑署名，不是另一家机构。
          </p>
          <p>
            这个工具做的事：把一句学习想法拆成可以按周执行的路线，并让你在自己的浏览器里跟踪。
            它不做的事：不开课、不发证、不托管你的学习数据、不代替你完成练习。
          </p>
          <p>
            问询地址目前是占位 <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>，还不能收信，上线前再换成愿意公开的联系方式。
            数据如何保存，见<a href={href('privacy/')}>隐私政策</a>。
          </p>
          <h2 style={{ fontSize: 22, margin: '36px 0 12px' }}>技术说明</h2>
          <p>
            纯前端单页应用（React + TypeScript），无后端、无数据库、无追踪脚本。
            学习进度保存在浏览器 IndexedDB，localStorage 只留一份启动快照，支持导出 JSON 备份。
            单文件版 <code style={{ fontSize: '0.9em' }}>tupu-single.html</code> 可离线使用。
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

/** /privacy/ 与 /contact/：审核所需的身份页，必须预渲染。 */
export function PrivacyPage() {
  return (
    <>
      <Crumbs items={[{ name: '隐私政策' }]} />
      <div className="wrap">
        <section className="page-hero">
          <p className="eyebrow">PRIVACY</p>
          <h1 className="page-title">隐私政策</h1>
          <p className="page-lede">更新日期：{PRIVACY_UPDATED}。这份说明按途谱现在的真实行为写，不包含尚未上线的统计或广告。</p>
        </section>
        <div className="prose" style={{ maxWidth: '46em' }}>
          <h2>谁在运营</h2>
          <p>
            途谱·学习路线由{BRAND.operator}运营。站点地址会随部署变化，当前公开地址见浏览器地址栏。
            问询邮箱一栏目前是占位地址 <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>，还不能收信，也不是真实联系方式。上线前会换成你愿意公开的转发地址。它不是账号系统，也不是用户数据库。
          </p>
          <h2>我们不运营账号</h2>
          <p>
            途谱没有注册、没有登录、没有自有后端。学习进度写在你的浏览器里：IndexedDB 是主存储，localStorage 只保留一份启动快照。
            我们看不到这些数据。你导出的 JSON 备份不含 API key、接口地址或缓存。换浏览器或清除站点数据前，请先自己导出。
          </p>
          <h2>可选的 AI 调用</h2>
          <p>
            不配置 AI 时，规则引擎在本地完成判读、生成和重排，不会为这个功能向外发送内容。
            只有你自己填写端点并主动调用时，请求才会发到那个 OpenAI 兼容接口。判读请求发送原始想法、规则判读和领域列表；优化路线还会发送阶段和任务的标题、时长、状态、验收标准。笔记和复盘正文不会发送。
            密钥只出现在发往该端点的 Authorization 头里，不进请求正文。API key 默认只存 sessionStorage，关闭标签页就消失；勾选「记住」后明文写入 localStorage。
          </p>
          <h2>字体</h2>
          <p>
            页面可能向 Google Fonts 请求字体文件。离线或被拦截时，界面回退到系统字体，功能不受影响。
            除此之外，途谱自己的服务器不收集访问日志，因为站点是静态文件，没有途谱自己的应用服务器。
          </p>
          <h2>广告与 Cookie</h2>
          <p>
            目前没有广告，也没有分析用的 Cookie。如果日后放置 Google AdSense，Google 及合作伙伴可能使用 Cookie 来投放和衡量广告。
            届时以 Google 的说明为准：<a href="https://policies.google.com/technologies/ads">policies.google.com/technologies/ads</a>。
            在广告实际上线之前，本站不会加载广告脚本。
          </p>
          <h2>你如何删除数据</h2>
          <p>
            清除这个网站的站点数据，就会同时删除 IndexedDB 和 localStorage 里的进度。途谱没有云端副本可以再删一次。
            导出到你自己电脑上的 JSON，由你自行保管和删除。
          </p>
          <p>
            政策有实质变更时，会更新本页顶部的日期。问题写到 <a href={href('contact/')}>联系页</a>。
          </p>
        </div>
      </div>
    </>
  );
}

export function privacyJsonLd(): Record<string, unknown>[] {
  return [
    ...siteJsonLd(),
    breadcrumbJsonLd([
      { name: '途谱', path: '/' },
      { name: '隐私政策', path: 'privacy/' },
    ]),
  ];
}

export function ContactPage() {
  return (
    <>
      <Crumbs items={[{ name: '联系' }]} />
      <div className="wrap">
        <section className="page-hero">
          <p className="eyebrow">CONTACT</p>
          <h1 className="page-title">联系途谱</h1>
          <p className="page-lede">写信即可。没有账号，来信也不会同步你的学习进度。</p>
        </section>
        <div className="prose" style={{ maxWidth: '46em' }}>
          <p>
            问询邮箱：<a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>（占位地址，目前不能收信）
          </p>
          <p>
            这不是已经开通的邮箱，也不绑定途谱账号。上线前再换成愿意公开的联系方式。产品没有用户系统，我们也读不到你浏览器里的路线和进度。
            产品怎么用，先看<a href={href('faq/')}>常见问题</a>；数据怎么存，看<a href={href('privacy/')}>隐私政策</a>。
          </p>
        </div>
      </div>
    </>
  );
}

export function contactJsonLd(): Record<string, unknown>[] {
  return [
    ...siteJsonLd(),
    breadcrumbJsonLd([
      { name: '途谱', path: '/' },
      { name: '联系', path: 'contact/' },
    ]),
  ];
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
