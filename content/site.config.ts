/**
 * 全站配置：内容站（SSG）与 SPA 共用。
 * 构建必须显式提供 SITE_ORIGIN，禁止把占位域名写进 canonical / sitemap。
 *   SITE_ORIGIN=https://example.com npm run build
 * 本地预览：SITE_ORIGIN=http://127.0.0.1:4173 npm run build
 */
const DEFAULT_ORIGIN = process.env.VITEST ? 'http://127.0.0.1:4173' : '';
export const SITE_ORIGIN = (process.env.SITE_ORIGIN || DEFAULT_ORIGIN).replace(/\/$/, '');
export const SITE_BASE = process.env.SITE_BASE || '/';

export function assertSiteOrigin(): string {
  if (!/^https?:\/\/[^/]+$/.test(SITE_ORIGIN) || SITE_ORIGIN.includes('tupu.local')) {
    throw new Error('SITE_ORIGIN 未设置或仍是占位域名。示例：SITE_ORIGIN=https://example.com npm run build');
  }
  return SITE_ORIGIN;
}

/**
 * 问询邮箱。只用代理邮箱 / 邮件转发地址，不要换成私人主邮箱。
 * Cloudflare 上开通 Email Routing 后，把这里改成那个转发地址，再重新构建。
 */
export const CONTACT_EMAIL = 'hello@tupu.local';

/** 指南与关于页使用的编辑署名，不是外部机构。 */
export const EDITOR_NAME = '途谱编辑';

export const PRIVACY_UPDATED = '2026-12-04';

export const BRAND = {
  name: '途谱·学习路线',
  shortName: '途谱',
  operator: '途谱',
  slogan: '输入一句想法，得到一条以可验证作品收尾、每天知道下一步、可以随反馈调整的个人学习路线。',
  themeColor: '#e9eeea',
  ogImage: {
    home: 'og/home.png',
    route: 'og/route.png',
    guide: 'og/guide.png',
  },
} as const;

export type FaqItem = { q: string; a: string };
export type FaqGroup = { title: string; items: FaqItem[] };

export const SITE_FAQ: FaqGroup[] = [
  {
    title: '产品怎么用',
    items: [
      {
        q: '途谱是做什么的？',
        a: '途谱把你的「一句想法」（比如「半年内从零学会 Python，做出作品集网站」）判读出领域、基础、目标和每周可投入时间，生成一条 5 阶段学习路线，终点是可验证的作品或阶段目标，而不是承诺精通。每个阶段都有目标、任务、产出物和验收标准，之后按周跟踪执行、按复盘自动重排。',
      },
      {
        q: '生成一条路线要多久？需要注册吗？',
        a: '不需要注册，也没有账号系统。打开首页输入想法和每周小时数，几秒钟就能得到完整路线。所有数据保存在你自己的浏览器里。',
      },
      {
        q: '路线生成之后可以改吗？',
        a: '可以，而且这是核心设计。你可以勾选完成、跳过、拆分或移除任务，修改目标、调整每周时间；每次改动都会写修订日志，支持一步撤销。已完成的任务始终受保护，不会被重排覆盖。',
      },
      {
        q: '支持哪些学习领域？',
        a: '内置 10 个深度领域：编程与 AI、数据分析、设计与视觉、语言学习、内容写作、产品与商业、摄影与影像、健身与体能、音乐与乐器、个人理财，每个领域还有子方向（如编程分前端/后端/数据AI/自动化）。不在这 10 个领域内的想法也能生成通用路线。',
      },
      {
        q: '「每周可投入时间」有什么用？',
        a: '它决定路线的排期。途谱会按你的周容量把任务排到每一周，时间变少时会自动重算周期，而不是让计划失效。3 小时、5 小时、8 小时、12 小时会排出不同的节奏；页面上的周数是示意，实际进度允许偏差。',
      },
    ],
  },
  {
    title: '数据与隐私',
    items: [
      {
        q: '隐私政策在哪里？',
        a: '完整说明在站内「隐私政策」页：学习数据存在你的浏览器，途谱没有账号和后端；可选的 AI 调用会把内容发到你自己填写的接口，判读和优化路线发送的字段不同。',
      },
      {
        q: '我的数据存在哪里？会被上传吗？',
        a: '所有数据只保存在你的浏览器里：IndexedDB 是主存储，localStorage 只保留一份启动快照。没有后端服务器，我们也看不到你的数据。换浏览器或清除站点数据前，请先导出 JSON 备份。',
      },
      {
        q: '清除浏览器数据会丢进度吗？',
        a: '会。清除站点数据会同时清掉 IndexedDB 和 localStorage 快照。建议在「导出/导入」里定期导出 JSON 备份；导入前会校验结构，失败不会覆盖现有数据。',
      },
      {
        q: 'AI 功能会发送我的哪些信息？',
        a: '只有在你主动配置 AI 并调用之后才会发送。判读请求发送原始想法、规则判读和领域列表；优化路线还会发送阶段和任务的标题、时长、状态、验收标准。笔记和复盘正文不会发送。密钥只出现在发往你所填接口的 Authorization 头里，不进请求正文。AI 只返回待确认的修改预览，逐字段确认后才会应用。',
      },
      {
        q: 'API key 存到哪里？安全吗？',
        a: '默认只存 sessionStorage（关闭标签页即消失）；勾选「记住」后明文写入 localStorage。密钥只出现在发往你所填接口的 Authorization 头里。导出文件永远不包含 key、接口地址或缓存。',
      },
    ],
  },
  {
    title: 'AI 功能',
    items: [
      {
        q: '不配置 AI 能用吗？',
        a: '完全能。规则引擎可以独立完成判读、生成路线、排期和重排，AI 是可选增强项。配置后 AI 会对判读结果和路线提出优化补丁，但永远不会自动应用。',
      },
      {
        q: '支持哪些 AI 服务？',
        a: '任何 OpenAI 兼容的 /chat/completions 端点：DeepSeek、OpenAI、Moonshot、Ollama 或自建服务。出于安全，只允许 https:// 端点和本机 http://localhost / 127.0.0.1。',
      },
      {
        q: 'AI 调用失败会怎样？',
        a: '校验失败、超时、401/429/5xx 或网络异常时，自动保留规则引擎的结果，你的路线不会丢失或损坏。',
      },
    ],
  },
  {
    title: '与其他工具的关系',
    items: [
      {
        q: '和直接问 ChatGPT「帮我制定学习计划」有什么区别？',
        a: '三个区别：一、途谱的路线是可执行的工程——任务按周排期、有验收标准、能勾选跟踪、会随复盘重排，而不是一次性文本；二、你的数据全在本地，进度有连续记录；三、规则引擎保证每次输出结构稳定、可校验，不会每次问得到不一样的东西。',
      },
      {
        q: '可以离线使用吗？',
        a: '可以。应用是纯前端单页，除 Google Fonts 外没有网络依赖（离线时回退系统字体，功能不受影响）。下载单文件版 tupu-single.html 双击即可离线使用。',
      },
      {
        q: '支持手机吗？',
        a: '支持。界面是响应式设计，手机上可以完整使用生成、跟踪和复盘。',
      },
    ],
  },
];

export const ALL_FAQ_ITEMS: FaqItem[] = SITE_FAQ.flatMap((group) => group.items);
