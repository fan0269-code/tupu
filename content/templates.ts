/**
 * 模板库：预置想法卡片，一键跳转应用生成路线。
 * 领域页的 scenarioIdeas 会聚合进这里，再补充跨领域模板。
 */
import { DOMAIN_CONTENT } from './domains';

export type TemplateItem = {
  label: string;
  text: string;
  domainKey: string;
  domainLabel: string;
  weekly: number;
  durationHint: string;
};

const DOMAIN_LABELS: Record<string, string> = {
  code: '编程与 AI',
  data: '数据分析',
  design: '设计与视觉',
  language: '语言学习',
  writing: '内容写作',
  product: '产品与商业',
  photo: '摄影与影像',
  fitness: '健身与体能',
  music: '音乐与乐器',
  finance: '个人理财',
};

const WEEKLY_GUESS: Record<string, number> = {
  code: 5,
  data: 8,
  design: 5,
  language: 3,
  writing: 5,
  product: 8,
  photo: 5,
  fitness: 3,
  music: 5,
  finance: 3,
};

function fromDomains(): TemplateItem[] {
  return Object.values(DOMAIN_CONTENT).flatMap((content) =>
    content.scenarioIdeas.map((idea) => ({
      label: idea.label,
      text: idea.text,
      domainKey: content.key,
      domainLabel: DOMAIN_LABELS[content.key] || content.key,
      weekly: WEEKLY_GUESS[content.key] || 5,
      durationHint: '周数示意，允许偏差',
    })),
  );
}

const EXTRA: TemplateItem[] = [
  {
    label: '雅思 6.5 三个月冲刺',
    text: '我想三个月内雅思考到 6.5 分，目前四级水平，每天能投入 1.5 小时',
    domainKey: 'language',
    domainLabel: '语言学习',
    weekly: 10,
    durationHint: '示意约 12 周，允许偏差',
  },
  {
    label: '转行产品经理',
    text: '我想转行做产品经理，目前做运营两年，想做一份作品集再开始投递',
    domainKey: 'product',
    domainLabel: '产品与商业',
    weekly: 8,
    durationHint: '示意约 12-14 周，允许偏差',
  },
  {
    label: '公众号写作副业',
    text: '我想练习写作，半年内能在公众号稳定更新并积累第一批读者',
    domainKey: 'writing',
    domainLabel: '内容写作',
    weekly: 5,
    durationHint: '示意约 24 周，允许偏差',
  },
  {
    label: '吉他弹唱一首歌',
    text: '我想学吉他，三个月内能完整弹唱一首喜欢的歌',
    domainKey: 'music',
    domainLabel: '音乐与乐器',
    weekly: 3,
    durationHint: '示意约 10 周，允许偏差',
  },
  {
    label: '减脂 10 斤',
    text: '我想减脂塑形，每周能练 3 次，想要一个能坚持的饮食和训练计划',
    domainKey: 'fitness',
    domainLabel: '健身与体能',
    weekly: 3,
    durationHint: '示意约 16 周，允许偏差',
  },
  {
    label: '告别月光',
    text: '我想学会理财，一年内从月光到有 6 个月应急金，并建立记账习惯',
    domainKey: 'finance',
    domainLabel: '个人理财',
    weekly: 3,
    durationHint: '示意约 12 周，允许偏差',
  },
  {
    label: '摄影接单副业',
    text: '我想把摄影做成副业，半年内能接简单的人像拍摄单',
    domainKey: 'photo',
    domainLabel: '摄影与影像',
    weekly: 5,
    durationHint: '示意约 20 周，允许偏差',
  },
  {
    label: 'UI 作品集求职',
    text: '我想转行做 UI 设计，会一点 PS，想做一套能投简历的作品集',
    domainKey: 'design',
    domainLabel: '设计与视觉',
    weekly: 8,
    durationHint: '示意约 14 周，允许偏差',
  },
];

export const TEMPLATES: TemplateItem[] = [...fromDomains(), ...EXTRA];
