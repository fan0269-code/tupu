import legacyDomains from './legacy-domains.json';
import { buildFromLegacy, buildLitePack, genericPack, type LitePreset } from './build';
import type { DomainPack, SubdomainPack } from './types';

type LegacyDomain = Parameters<typeof buildFromLegacy>[1];

export const DOMAIN_REGISTRY_VERSION = 2;

const LEGACY = legacyDomains as unknown as Record<string, LegacyDomain>;

const DEEP_KEYS = ['code', 'design', 'language', 'writing', 'product', 'photo', 'fitness', 'finance', 'data', 'music'] as const;

const SUBDOMAINS: Record<string, SubdomainPack[]> = {
  code: [
    { key: 'web', label: '前端 / Web', keywords: ['前端', '网页', 'react', 'vue', 'html', 'css', '小程序'], focus: '以可交互的网页作品为主线' },
    { key: 'backend', label: '后端 / 服务', keywords: ['后端', '服务端', 'api', '数据库', '服务'], focus: '以可上线的服务与数据流为主线' },
    { key: 'data-ai', label: '数据 / AI 应用', keywords: ['数据', 'ai', '机器学习', '大模型', '算法', '智能'], focus: '以数据处理与模型应用为主线' },
    { key: 'automation', label: '自动化 / 脚本', keywords: ['自动化', '脚本', '爬虫', '效率', '办公'], focus: '以替代重复劳动的小工具为主线' },
  ],
  design: [
    { key: 'ui', label: 'UI 设计', keywords: ['ui', '界面', '视觉', 'app'], focus: '以界面作品与可用性为主线' },
    { key: 'ux', label: 'UX / 交互', keywords: ['ux', '交互', '用户体验', '用户研究'], focus: '以用户研究与流程设计为主线' },
    { key: 'brand', label: '品牌 / 平面', keywords: ['品牌', '平面', '海报', 'logo', 'vi'], focus: '以品牌识别与视觉系统为主线' },
  ],
  language: [
    { key: 'speaking', label: '口语 / 交流', keywords: ['口语', '交流', '对话', '听说'], focus: '以真实对话与表达为主线' },
    { key: 'exam', label: '考试 / 证书', keywords: ['雅思', '托福', '四六级', '考试', '证书'], focus: '以限时题型与分数目标为主线' },
    { key: 'business', label: '商务 / 职场', keywords: ['商务', '职场', '会议', '邮件'], focus: '以会议、邮件与谈判场景为主线' },
  ],
  writing: [
    { key: 'nonfiction', label: '非虚构 / 职场写作', keywords: ['非虚构', '职场', '报告', '专栏', '干货'], focus: '以清晰表达与结构为主线' },
    { key: 'fiction', label: '小说 / 故事', keywords: ['小说', '故事', '虚构', '剧本'], focus: '以人物、冲突与场景为主线' },
    { key: 'copy', label: '文案 / 新媒体', keywords: ['文案', '新媒体', '公众号', '小红书', '营销'], focus: '以读者行动与传播效果为主线' },
  ],
  product: [
    { key: 'pm', label: '产品经理', keywords: ['产品经理', 'pm', '需求', '原型'], focus: '以需求洞察与产品方案为主线' },
    { key: 'growth', label: '增长 / 运营', keywords: ['增长', '运营', '转化', '用户'], focus: '以指标、实验与增长闭环为主线' },
  ],
  photo: [
    { key: 'portrait', label: '人像', keywords: ['人像', '肖像', '写真'], focus: '以人物光线、引导与成片为主线' },
    { key: 'street', label: '街头 / 纪实', keywords: ['街头', '纪实', '扫街', '人文'], focus: '以观察、瞬间与叙事为主线' },
    { key: 'commercial', label: '商业 / 产品', keywords: ['商业', '产品', '广告', '电商'], focus: '以布光、质感与交付标准为主线' },
  ],
  fitness: [
    { key: 'fatloss', label: '减脂 / 体能', keywords: ['减脂', '减肥', '体能', '有氧'], focus: '以可持续的热量管理与训练习惯为主线' },
    { key: 'strength', label: '增肌 / 力量', keywords: ['增肌', '力量', '举铁', '卧推', '深蹲'], focus: '以渐进超负荷与动作质量为主线' },
    { key: 'mobility', label: '体态 / 柔韧', keywords: ['体态', '柔韧', '拉伸', '康复'], focus: '以活动度、稳定性与日常习惯为主线' },
  ],
  finance: [
    { key: 'personal', label: '个人理财', keywords: ['理财', '记账', '储蓄', '预算'], focus: '以现金流、预算与风险缓冲为主线' },
    { key: 'invest', label: '投资分析', keywords: ['投资', '股票', '基金', '资产配置'], focus: '以资产配置、估值与风险控制为主线' },
  ],
  data: [
    { key: 'analytics', label: '业务分析', keywords: ['业务分析', '指标', '运营分析'], focus: '以业务问题与指标体系为主线' },
    { key: 'bi', label: 'BI / 可视化', keywords: ['bi', '可视化', '报表', 'tableau', 'power bi'], focus: '以仪表盘与决策支持为主线' },
    { key: 'science', label: '数据科学', keywords: ['数据科学', '建模', '统计', '机器学习'], focus: '以统计推断与模型评估为主线' },
  ],
  music: [
    { key: 'guitar', label: '吉他', keywords: ['吉他', '弹唱', '指弹'], focus: '以曲目、节奏与和弦转换为主线' },
    { key: 'piano', label: '钢琴', keywords: ['钢琴', '键盘'], focus: '以读谱、指法与曲目为主线' },
    { key: 'production', label: '编曲 / 制作', keywords: ['编曲', '制作', '混音', 'beat'], focus: '以编曲、音色与混音为主线' },
  ],
};

const LITE_PRESETS: LitePreset[] = [
  {
    key: 'ai',
    label: 'AI 应用',
    mark: 'AI',
    keywords: ['人工智能', 'ai', '大模型', '提示词', 'prompt', '智能体', 'agent', 'chatgpt'],
    defaultOutcomeKey: 'efficiency',
    focus: '先找到一个能立刻提效的真实场景',
    stageTitles: ['找到 AI 切入点', '掌握提示与工作流', '搭建一个可用工具', '嵌入日常工作', '评估与扩展'],
  },
  {
    key: 'video',
    label: '视频剪辑',
    mark: 'VIDEO',
    keywords: ['剪辑', '视频', 'vlog', '短视频', 'premiere', 'final cut', '达芬奇', '剪映'],
    defaultOutcomeKey: 'build',
    focus: '先完成一条 60 秒成片',
    stageTitles: ['看懂一条好片', '掌握剪辑语言', '完成第一条成片', '形成工作流', '作品与评审'],
  },
  {
    key: 'illustration',
    label: '插画',
    mark: 'ILLU',
    keywords: ['插画', '绘画', '画画', '板绘', 'procreate', '色彩'],
    defaultOutcomeKey: 'build',
    focus: '先完成一张完整的小画',
    stageTitles: ['建立观察与线条', '掌握形体与色彩', '完成第一张作品', '形成个人风格', '作品集评估'],
  },
  {
    key: 'speaking',
    label: '公众表达',
    mark: 'SPEAK',
    keywords: ['演讲', '表达', '口才', '汇报', 'presentation', '公众表达'],
    defaultOutcomeKey: 'communicate',
    focus: '先用一次 3 分钟表达建立基线',
    stageTitles: ['建立表达基线', '结构与内容', '真实场景演练', '形成个人风格', '评审与作品'],
  },
  {
    key: 'cooking',
    label: '厨艺',
    mark: 'COOK',
    keywords: ['做饭', '烹饪', '厨艺', '菜谱', '烘焙', '下厨'],
    defaultOutcomeKey: 'build',
    focus: '先稳定做出三道家常菜',
    stageTitles: ['建立厨房基本功', '掌握火候与调味', '完成一桌家常菜', '形成自己的菜单', '家宴与评估'],
  },
  {
    key: 'marketing',
    label: '市场营销',
    mark: 'MKT',
    keywords: ['营销', '市场', '品牌', '投放', '增长', '运营'],
    defaultOutcomeKey: 'job',
    focus: '先拆解一个真实营销案例',
    stageTitles: ['看懂市场与用户', '掌握营销组合', '完成一次 campaign', '数据与复盘', '作品与求职'],
  },
  {
    key: 'exam',
    label: '考试备考',
    mark: 'EXAM',
    keywords: ['考试', '备考', '考研', '考公', '证书', '雅思', '托福', '四六级'],
    defaultOutcomeKey: 'exam',
    focus: '先做一套真题定位分数',
    stageTitles: ['诊断与目标拆解', '补齐知识框架', '题型专项训练', '限时模拟', '冲刺与评估'],
  },
  {
    key: 'career',
    label: '职业发展',
    mark: 'CAREER',
    keywords: ['职业', '求职', '面试', '简历', '转行', '晋升'],
    defaultOutcomeKey: 'job',
    focus: '先明确目标岗位与差距',
    stageTitles: ['定位目标岗位', '补齐能力证据', '打磨简历与作品', '面试演练', '决策与复盘'],
  },
  {
    key: 'reading',
    label: '阅读',
    mark: 'READ',
    keywords: ['阅读', '读书', '书单', '笔记', '知识管理'],
    defaultOutcomeKey: 'explore',
    focus: '先围绕一个主题读三本书',
    stageTitles: ['建立阅读问题', '主题阅读', '输出与连接', '形成阅读系统', '长期实践'],
  },
  {
    key: 'craft',
    label: '手工',
    mark: 'CRAFT',
    keywords: ['手工', '编织', '木工', '陶艺', '皮具', '缝纫'],
    defaultOutcomeKey: 'build',
    focus: '先完成一个简单成品',
    stageTitles: ['熟悉材料与工具', '掌握基础技法', '完成第一件成品', '精度与风格', '作品与评估'],
  },
  {
    key: 'psychology',
    label: '心理学',
    mark: 'PSY',
    keywords: ['心理学', '心理咨询', '情绪', '认知', '关系'],
    defaultOutcomeKey: 'mastery',
    focus: '先用一个真实困惑建立问题',
    stageTitles: ['建立问题与框架', '核心理论与证据', '真实场景应用', '形成个人方法', '评估与边界'],
  },
  {
    key: 'teaching',
    label: '教学与培训',
    mark: 'TEACH',
    keywords: ['教学', '培训', '讲师', '课程设计', '带教'],
    defaultOutcomeKey: 'communicate',
    focus: '先设计一次 30 分钟微课',
    stageTitles: ['分析学习者', '设计学习目标', '完成一次微课', '迭代与评估', '课程作品'],
  },
];

export const DOMAIN_ORDER: string[] = [...DEEP_KEYS, ...LITE_PRESETS.map((preset) => preset.key)];

export const DOMAINS: Record<string, DomainPack> = (() => {
  const packs: Record<string, DomainPack> = {};
  DEEP_KEYS.forEach((key) => {
    const legacy = LEGACY[key];
    if (!legacy) return;
    const pack = buildFromLegacy(key, legacy, 'deep');
    pack.subdomains = SUBDOMAINS[key] || [];
    packs[key] = pack;
  });
  LITE_PRESETS.forEach((preset) => {
    packs[preset.key] = buildLitePack(preset);
  });
  return packs;
})();

export function getDomain(key: string): DomainPack | null {
  return DOMAINS[key] || null;
}

export function resolveDomainPack(key: string, subdomainKey?: string): DomainPack | null {
  const pack = DOMAINS[key];
  if (!pack) return null;
  if (!subdomainKey) return pack;
  const sub = pack.subdomains.find((item) => item.key === subdomainKey);
  if (!sub) return pack;
  return {
    ...pack,
    label: `${pack.label} · ${sub.label}`,
    note: sub.focus,
  };
}

export function genericDomain(topic: string): DomainPack {
  return genericPack(topic);
}

export function allDomainLabels(): { key: string; label: string; tier: 'deep' | 'lite' }[] {
  return DOMAIN_ORDER.map((key) => ({ key, label: DOMAINS[key].label, tier: DOMAINS[key].tier }));
}
