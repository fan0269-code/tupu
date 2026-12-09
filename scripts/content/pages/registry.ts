/**
 * 页面注册表：内容站的全部页面在这里登记，渲染、sitemap、llms.txt 都以此为源。
 * 新增内容只需在此注册。
 */
import { DOMAIN_CONTENT } from '../../../content/domains';
import { ALL_FAQ_ITEMS } from '../../../content/site.config';
import { TEMPLATES } from '../../../content/templates';
import { DOMAINS, DOMAIN_ORDER } from '../../../src/domain/catalog';
import type { DomainPack } from '../../../src/domain/catalog/types';
import { GUIDES } from './guides';

export type PageType =
  | 'home'
  | 'routes-index'
  | 'domain'
  | 'subdomain'
  | 'guides-index'
  | 'guide'
  | 'templates'
  | 'faq'
  | 'about'
  | 'privacy'
  | 'contact'
  | 'notfound';

export type PageEntry = {
  type: PageType;
  /** 目录式路径，如 routes/code/ */
  path: string;
  title: string;
  description: string;
  /** sitemap priority */
  priority: number;
  /** llms.txt 分组 */
  group: '工具' | '学习路线' | '指南' | '其他';
  domainKey?: string;
  subdomainKey?: string;
  domain?: DomainPack;
  guideSlug?: string;
};

const DEEP_DOMAIN_KEYS = DOMAIN_ORDER.filter((key) => DOMAINS[key]?.tier === 'deep' && DOMAIN_CONTENT[key]);

function packFocus(focus: string): string {
  return focus.replace(/。$/, '');
}

export function buildRegistry(): PageEntry[] {
  const entries: PageEntry[] = [
    {
      type: 'routes-index',
      path: 'routes/',
      title: '学习路线库：10 个领域，收到可验证作品',
      description:
        '途谱学习路线库：编程、数据分析、设计、语言、写作、产品、摄影、健身、音乐、理财 10 个领域的完整自学路线，每个领域 5 个阶段、可验证的验收标准，按你的每周时间排期。',
      priority: 0.9,
      group: '学习路线',
    },
    {
      type: 'guides-index',
      path: 'guides/',
      title: '自学方法论指南',
      description:
        '自学路线图怎么做、如何坚持自学、为什么需要产出物而不是打卡、每周几小时能学成什么样——途谱的自学方法论文章合集。',
      priority: 0.8,
      group: '指南',
    },
    {
      type: 'templates',
      path: 'templates/',
      title: '路线模板库：一句话生成你的学习路线',
      description:
        '预置想法模板库：Python 作品集、转行产品经理、雅思冲刺、吉他弹唱、减脂计划……点击任意模板，立即生成一条完整的学习路线。',
      priority: 0.8,
      group: '工具',
    },
    {
      type: 'faq',
      path: 'faq/',
      title: '常见问题',
      description:
        '途谱的常见问题：产品怎么用、数据与隐私（所有数据只存浏览器）、AI 功能说明、与其他学习工具的区别。',
      priority: 0.5,
      group: '其他',
    },
    {
      type: 'about',
      path: 'about/',
      title: '关于途谱',
      description:
        '途谱由谁运营、做什么与不做什么：路线工具而非课程平台，学习数据只存在你的浏览器，不托管账号。',
      priority: 0.5,
      group: '其他',
    },
    {
      type: 'privacy',
      path: 'privacy/',
      title: '隐私政策',
      description:
        '途谱的隐私政策：无账号无后端，学习数据只存在浏览器；可选 AI 会发送哪些字段；联系邮箱与日后广告 Cookie 的说明。',
      priority: 0.4,
      group: '其他',
    },
    {
      type: 'contact',
      path: 'contact/',
      title: '联系途谱',
      description:
        '联系途谱：页面上的 hello@tupu.local 是占位地址，目前不能收信。无账号系统，上线前再换成愿意公开的联系方式。',
      priority: 0.4,
      group: '其他',
    },
  ];

  DEEP_DOMAIN_KEYS.forEach((key) => {
    const content = DOMAIN_CONTENT[key];
    entries.push({
      type: 'domain',
      path: `routes/${content.slug}/`,
      title: content.h1,
      description: content.description,
      priority: 0.8,
      group: '学习路线',
      domainKey: key,
      domain: DOMAINS[key],
    });
  });

  GUIDES.forEach((guide) => {
    entries.push({
      type: 'guide',
      path: `guides/${guide.slug}/`,
      title: guide.title,
      description: guide.description,
      priority: 0.7,
      group: '指南',
      guideSlug: guide.slug,
    });
  });

  return entries;
}

export const REGISTRY = buildRegistry();
export { DEEP_DOMAIN_KEYS, ALL_FAQ_ITEMS, TEMPLATES };
