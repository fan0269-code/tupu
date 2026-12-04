import { clamp } from '../lib/escape';
import { makeId } from '../lib/hash';
import { DOMAINS, DOMAIN_ORDER, getDomain, resolveDomainPack } from './catalog';
import type { DomainPack } from './catalog/types';
import type { Analysis, ClarifyQuestion, DeadlineInfo, Field, Level, OutcomeInfo } from './types';

export const OUTCOME_GENERIC: Record<string, { label: string; text: string; criteria: string[] }> = {
  build: {
    label: '做出可展示的作品',
    text: '能独立完成并展示一个高质量成果',
    criteria: ['有一个可展示、可验证的成果', '能在真实场景中独立完成', '能解释关键取舍并持续改进'],
  },
  job: {
    label: '达到求职水平',
    text: '达到目标岗位的面试与工作水平',
    criteria: ['能完成目标岗位的典型任务', '有一份可投递的作品或项目', '能在面试中讲清关键取舍'],
  },
  efficiency: {
    label: '用于工作提效',
    text: '能把这项能力稳定用进日常工作',
    criteria: ['在真实工作中至少使用 3 次', '能复用一套自己的流程', '能说明节省了多少时间'],
  },
  communicate: {
    label: '真实场景表达',
    text: '能在真实场景中自然、准确地表达',
    criteria: ['完成 3 次真实场景练习', '能得到对方可执行的反馈', '能根据反馈调整表达'],
  },
  exam: {
    label: '通过目标考试',
    text: '达到目标考试或认证的通过水平',
    criteria: ['完成至少一套限时模拟并达标', '错题能归类到具体知识点', '能在压力下稳定复现流程'],
  },
  mastery: {
    label: '独立解决复杂问题',
    text: '能独立解决领域内的复杂问题',
    criteria: ['能独立诊断复杂问题', '能做出有依据的方案取舍', '能复盘并持续改进'],
  },
  explore: {
    label: '兴趣长期实践',
    text: '建立可持续的兴趣实践与学习循环',
    criteria: ['建立稳定的每周练习节奏', '完成一个可分享的小成果', '形成继续深入的资源清单'],
  },
};

const LEVELS: Record<Level, { label: string; prefix: string }> = {
  zero: { label: '零基础', prefix: '从零开始，' },
  some: { label: '了解一些', prefix: '带着基础，' },
  exp: { label: '有实践经验', prefix: '带着经验，' },
};

export const LEVEL_OPTIONS = (Object.keys(LEVELS) as Level[]).map((key) => ({
  value: key,
  label: LEVELS[key].label,
}));

export function levelLabel(level: Level): string {
  return LEVELS[level].label;
}

export function levelPrefix(level: Level): string {
  return LEVELS[level].prefix;
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function keywordHits(text: string, keyword: string): boolean {
  const key = keyword.toLowerCase().trim();
  if (!key) return false;
  if (/^[a-z0-9+#.]{1,4}$/.test(key)) {
    const re = new RegExp(`(^|[^a-z0-9])${escapeRegExp(key)}([^a-z0-9]|$)`, 'i');
    return re.test(text);
  }
  return text.includes(key);
}

export function findDomain(text: string): { pack: DomainPack; keyword: string; score: number } | null {
  const lower = text.toLowerCase();
  let best: { pack: DomainPack; keyword: string; score: number } | null = null;
  DOMAIN_ORDER.forEach((key) => {
    const pack = DOMAINS[key];
    let score = 0;
    let matched = '';
    pack.keywords.forEach((keyword) => {
      if (keywordHits(lower, keyword)) {
        const value = Math.max(2, keyword.length) + (pack.label.toLowerCase().includes(keyword.toLowerCase()) ? 5 : 0);
        if (value > score) {
          score = value;
          matched = keyword;
        }
      }
    });
    if (score > 0 && (!best || score > best.score)) {
      best = { pack, keyword: matched, score };
    }
  });
  return best;
}

function findSubdomain(pack: DomainPack, text: string): { key: string; label: string; evidence: string } | null {
  const lower = text.toLowerCase();
  const candidates: { key: string; label: string; evidence: string; score: number }[] = [];
  pack.subdomains.forEach((sub) => {
    sub.keywords.forEach((keyword) => {
      if (keywordHits(lower, keyword)) {
        candidates.push({ key: sub.key, label: sub.label, evidence: keyword, score: keyword.length });
      }
    });
  });
  if (!candidates.length) return null;
  const best = candidates.reduce((winner, candidate) => (candidate.score > winner.score ? candidate : winner));
  return { key: best.key, label: best.label, evidence: best.evidence };
}

const GENERIC_TOPICS = ['东西', '点东西', '新技能', '技能', '知识', '能力', '自己', '一下', '什么', '怎么', '如何', '这个', '那个', '方面', '领域', '一点', '一些'];

export function extractTopic(raw: string): string | null {
  const patterns = [
    /(?:想|要|希望|打算|准备|计划)(?:在[^，。；,.;!?！？]{0,12})?(?:学习|学会|学|掌握|入门|了解|做|成为|转行做|从事)?([^，。；,.;!?！？]{2,18})/,
    /(?:学习|学会|掌握)([^，。；,.;!?！？]{2,18})/,
  ];
  for (const pattern of patterns) {
    const match = raw.match(pattern);
    if (!match) continue;
    let topic = match[1].trim().replace(/^(学习|学会|学|掌握|入门|了解)/, '').replace(/^(一点|一些|点|个|门|下|好|会)/, '').trim();
    topic = topic.replace(/[的了呀吧呢啊]/g, '').slice(0, 14);
    if (topic.length >= 2 && !GENERIC_TOPICS.includes(topic)) return topic;
  }
  return null;
}

const LEVEL_PATTERNS: { value: Level; confidence: number; re: RegExp }[] = [
  { value: 'zero', confidence: 0.92, re: /零基础|从零|完全不会|没接触过|没有基础|小白|刚开始学|从头学/ },
  { value: 'exp', confidence: 0.88, re: /有经验|做过|工作过|多年|熟练|独立做过|接单|实践过|用过很久|带过项目/ },
  { value: 'some', confidence: 0.7, re: /了解一些|学过|入门|有基础|看过|会一点|用过|上过课|练过/ },
];

function detectLevel(raw: string): Field<Level> {
  for (const item of LEVEL_PATTERNS) {
    const match = raw.match(item.re);
    if (match) return { value: item.value, confidence: item.confidence, source: 'idea', evidence: match[0] };
  }
  return { value: 'zero', confidence: 0.45, source: 'assumption', evidence: '未识别当前水平，暂按零基础估算' };
}

const OUTCOME_PATTERNS: { key: string; re: RegExp }[] = [
  { key: 'job', re: /求职|转行|面试|就业|找工作|找一份|职业|从业|入行/ },
  { key: 'exam', re: /考试|证书|雅思|托福|四六级|考研|考公|通过|拿证|认证/ },
  { key: 'efficiency', re: /提效|效率|自动化|工作流|日常|省时间|提能|办公/ },
  { key: 'communicate', re: /交流|口语|表达|沟通|演讲|会议|汇报|对话/ },
  { key: 'explore', re: /兴趣|爱好|长期|坚持|玩玩|体验|喜欢/ },
  { key: 'mastery', re: /精通|高手|专家|复杂问题|深度|系统掌握|独立解决/ },
  { key: 'build', re: /作品|项目|做出|完成|上线|作品集|独立做|创作|成品/ },
];

function genericOutcome(key: string, label: string): OutcomeInfo {
  const item = OUTCOME_GENERIC[key] || OUTCOME_GENERIC.build;
  return { key, text: item.text.replace('这项能力', label), successCriteria: item.criteria };
}

function detectOutcome(raw: string, pack: DomainPack | null, fallbackKey: string): Field<OutcomeInfo> {
  for (const item of OUTCOME_PATTERNS) {
    const match = raw.match(item.re);
    if (!match) continue;
    const key = pack && pack.outcomes[item.key] ? item.key : item.key;
    const outcome = pack && pack.outcomes[key] ? pack.outcomes[key] : genericOutcome(key, pack?.label || '这项能力');
    return { value: outcome, confidence: 0.86, source: 'idea', evidence: match[0] };
  }
  const key = pack ? pack.defaultOutcomeKey : fallbackKey;
  const outcome = pack && pack.outcomes[key] ? pack.outcomes[key] : genericOutcome(key, pack?.label || '这项能力');
  return { value: outcome, confidence: 0.5, source: 'assumption', evidence: '未识别明确结果，暂按默认结果估算' };
}

function detectWeeklyHours(raw: string): number | null {
  const perDay = raw.match(/每天(?:只有|大概|约|能投入|可投入|投入)?\s*(\d+(?:\.\d+)?)\s*(小时|个小时|h|分钟|min)/i);
  if (perDay) {
    const amount = Number(perDay[1]);
    return Math.round(clamp(perDay[2].toLowerCase().includes('分') || perDay[2].toLowerCase() === 'min' ? (amount / 60) * 7 : amount * 7, 2, 40) * 10) / 10;
  }
  const perWeek = raw.match(/每(?:周|星期|礼拜)(?:只有|大概|约|能投入|可投入|投入)?\s*(\d+(?:\.\d+)?)\s*(小时|个小时|h)/i);
  if (perWeek) return Math.round(clamp(Number(perWeek[1]), 2, 40) * 10) / 10;
  const halfHour = raw.match(/每天(?:只有|大概|约)?\s*半\s*小时/);
  if (halfHour) return 3.5;
  return null;
}

function detectDeadline(raw: string): Field<DeadlineInfo> {
  const yearEnd = raw.match(/年底前|今年内|今年底/);
  if (yearEnd) {
    const now = new Date();
    const end = new Date(now.getFullYear(), 11, 31);
    const weeks = Math.max(1, Math.ceil((end.getTime() - now.getTime()) / (7 * 86_400_000)));
    return { value: { weeks, date: `${now.getFullYear()}-12-31` }, confidence: 0.8, source: 'idea', evidence: yearEnd[0] };
  }
  const half = raw.match(/半年内?|六个月内?/);
  if (half) return { value: { weeks: 26, date: null }, confidence: 0.82, source: 'idea', evidence: half[0] };
  const match = raw.match(/(\d+|[一二两三四五六七八九十])\s*(个月|月|周|星期|年|天)内?/);
  if (!match) return { value: { weeks: null, date: null }, confidence: 0.35, source: 'assumption', evidence: '未识别截止时间' };
  const numerals: Record<string, number> = { 一: 1, 二: 2, 两: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9, 十: 10 };
  const amount = Number(match[1]) || numerals[match[1]] || 1;
  const unit = match[2];
  let weeks: number;
  if (unit === '年') weeks = amount * 52;
  else if (unit === '周' || unit === '星期') weeks = amount;
  else if (unit === '天') weeks = Math.ceil(amount / 7);
  else weeks = Math.round(amount * 4.33);
  return { value: { weeks: clamp(weeks, 1, 104), date: null }, confidence: 0.85, source: 'idea', evidence: match[0] };
}

function detectIntent(raw: string): string {
  if (/求职|转行|面试|找工作|职业/.test(raw)) return '转行与求职';
  if (/工作|提效|自动化|效率/.test(raw)) return '工作应用';
  if (/兴趣|爱好|喜欢|好玩/.test(raw)) return '兴趣探索';
  if (/作品|项目|做出|上线|创作/.test(raw)) return '做出成果';
  return '系统学习';
}

function computeConfidence(analysis: Analysis): number {
  const domain = analysis.domain.confidence;
  const level = analysis.level.confidence;
  const outcome = analysis.outcome.confidence;
  const weekly = analysis.weeklyHours.confidence;
  const deadline = analysis.deadline.confidence;
  let score = domain * 0.32 + level * 0.2 + outcome * 0.24 + weekly * 0.14 + deadline * 0.1;
  if (analysis.domain.value.key === 'custom') score -= 0.04;
  if (analysis.domain.source === 'assumption') score -= 0.05;
  return Math.round(clamp(score * 100, 42, 96));
}

function criticalGaps(analysis: Analysis): ClarifyQuestion[] {
  const questions: ClarifyQuestion[] = [];
  if (analysis.domain.source === 'assumption' || !analysis.domain.value.key) {
    questions.push({
      field: 'domain',
      legend: '你想深入哪个方向？',
      options: [
        ...DOMAIN_ORDER.slice(0, 14).map((key) => ({ value: key, label: DOMAINS[key].label })),
        { value: 'other', label: '其他领域' },
      ],
      allowCustom: true,
    });
  }
  if (analysis.level.source === 'assumption' || analysis.level.confidence < 0.55) {
    questions.push({
      field: 'level',
      legend: '你现在的基础更接近哪一种？',
      options: LEVEL_OPTIONS.map((item) => ({ value: item.value, label: item.label })),
    });
  }
  if (analysis.outcome.source === 'assumption' || analysis.outcome.confidence < 0.55) {
    const pack = analysis.domain.value.key && analysis.domain.value.key !== 'custom' ? getDomain(analysis.domain.value.key) : null;
    const keys = pack ? Array.from(new Set([...Object.keys(pack.outcomes), 'build', 'job', 'efficiency'])) : Object.keys(OUTCOME_GENERIC);
    questions.push({
      field: 'outcome',
      legend: '你更希望拿到什么结果？',
      options: keys.map((key) => ({ value: key, label: OUTCOME_GENERIC[key]?.label || pack?.outcomes[key]?.text || key })),
    });
  }
  return questions.slice(0, 3);
}

export function buildAssumptions(analysis: Analysis): string[] {
  const assumptions: string[] = [];
  if (analysis.domain.source === 'assumption') assumptions.push('目标领域尚未确认，暂用通用学习框架生成。');
  if (analysis.domain.value.key === 'custom') assumptions.push(`「${analysis.domain.value.label}」没有专用模板，暂用通用深度学习框架。`);
  if (analysis.level.source === 'assumption') assumptions.push('当前水平暂按零基础估算，路线会增加基础任务。');
  if (analysis.outcome.source === 'assumption') assumptions.push(`期望结果暂按「${analysis.outcome.value.text}」估算。`);
  if (analysis.weeklyHours.source === 'idea') assumptions.push(`每周投入按原文时间换算为 ${analysis.weeklyHours.value} 小时。`);
  if (analysis.weeklyHours.value < 3) assumptions.push('每周不足 3 小时，周期会明显拉长，建议优先保留最小练习。');
  if (analysis.deadline.source === 'assumption' && analysis.deadline.value.weeks === null) assumptions.push('未识别截止时间，周期按任务量估算。');
  return assumptions.slice(0, 5);
}

export function analyzeIdea(
  raw: string,
  options: { weeklyHours: number; weeklyTouched: boolean },
): Analysis {
  const text = raw.trim();
  const match = findDomain(text);
  const customTopic = match ? null : extractTopic(text);
  const pack = match?.pack || null;
  const domainLabel = pack?.label || customTopic || '待确认方向';
  const domainKey = pack?.key || (customTopic ? 'custom' : '');
  const sub = pack ? findSubdomain(pack, text) : null;
  const domainConfidence = pack ? (match?.keyword && pack.label.toLowerCase().includes(match.keyword.toLowerCase()) ? 0.9 : 0.8) : customTopic ? 0.62 : 0.3;

  const domainField: Field<{ key: string; subdomainKey?: string; label: string; mark: string }> = {
    value: {
      key: domainKey,
      subdomainKey: sub?.key,
      label: sub ? `${domainLabel} · ${sub.label}` : domainLabel,
      mark: pack?.mark || 'FIELD',
    },
    confidence: domainConfidence,
    source: pack || customTopic ? 'idea' : 'assumption',
    evidence: match?.keyword || customTopic || '未识别明确领域',
  };

  const level = detectLevel(text);
  const outcome = detectOutcome(text, pack, pack?.defaultOutcomeKey || 'build');
  const detectedWeekly = detectWeeklyHours(text);

  let weeklyHours: Field<number>;
  if (options.weeklyTouched) {
    weeklyHours = { value: clamp(options.weeklyHours, 2, 40), confidence: 1, source: 'user', evidence: '表单选择' };
  } else if (detectedWeekly !== null) {
    weeklyHours = { value: detectedWeekly, confidence: 0.82, source: 'idea', evidence: '从原文时间安排换算' };
  } else {
    weeklyHours = { value: clamp(options.weeklyHours, 2, 40), confidence: 0.75, source: 'user', evidence: '表单选择' };
  }

  const analysis: Analysis = {
    id: makeId('a', text.slice(0, 40)),
    raw: text,
    intent: detectIntent(text),
    domain: domainField,
    level,
    outcome,
    deadline: detectDeadline(text),
    weeklyHours,
    weeklySuggestion: detectedWeekly ?? undefined,
    constraints: [],
    motivation: '',
    assumptions: [],
    clarifyAnswers: {},
    engine: 'rule',
    needsClarify: false,
  };

  const questions = criticalGaps(analysis);
  analysis.needsClarify = questions.length > 0;
  analysis.assumptions = buildAssumptions(analysis);
  analysis.confidence = computeConfidence(analysis);
  return analysis;
}

export function selectClarifyQuestions(analysis: Analysis): ClarifyQuestion[] {
  return criticalGaps(analysis);
}

/** 每次生成前都展示的诉求确认，即使用户原文里已经包含这些信息。 */
export function intakeQuestions(analysis: Analysis): ClarifyQuestion[] {
  const gaps = criticalGaps(analysis);
  const fields = new Set(gaps.map((question) => question.field));
  const questions = [...gaps];
  if (!fields.has('domain')) {
    questions.unshift({
      field: 'domain',
      legend: '我理解你想学的方向是这个，对吗？',
      options: [
        ...DOMAIN_ORDER.slice(0, 14).map((key) => ({ value: key, label: DOMAINS[key].label })),
        { value: 'other', label: '其他领域' },
      ],
      allowCustom: true,
    });
  }
  if (!fields.has('level')) {
    questions.push({
      field: 'level',
      legend: '你的起点是这个吗？',
      options: LEVEL_OPTIONS.map((item) => ({ value: item.value, label: item.label })),
    });
  }
  if (!fields.has('outcome')) {
    const pack = analysis.domain.value.key && analysis.domain.value.key !== 'custom' ? getDomain(analysis.domain.value.key) : null;
    const keys = pack ? Array.from(new Set([...Object.keys(pack.outcomes), 'build', 'job', 'efficiency'])) : Object.keys(OUTCOME_GENERIC);
    questions.push({
      field: 'outcome',
      legend: '你希望最后拿到的结果是这个吗？',
      options: keys.map((key) => ({ value: key, label: OUTCOME_GENERIC[key]?.label || pack?.outcomes[key]?.text || key })),
    });
  }
  return questions.slice(0, 3);
}

export function applyClarifyAnswers(
  analysis: Analysis,
  answers: Record<string, string>,
): Analysis {
  const next: Analysis = {
    ...analysis,
    domain: { ...analysis.domain, value: { ...analysis.domain.value } },
    level: { ...analysis.level },
    outcome: { ...analysis.outcome, value: { ...analysis.outcome.value, successCriteria: [...analysis.outcome.value.successCriteria] } },
    weeklyHours: { ...analysis.weeklyHours },
    deadline: { ...analysis.deadline, value: { ...analysis.deadline.value } },
    clarifyAnswers: { ...analysis.clarifyAnswers, ...answers },
    engine: 'rule',
    needsClarify: false,
  };

  if (answers.domain) {
    if (answers.domain === 'other') {
      const label = (answers.domainOther || '').trim().slice(0, 14);
      if (label) {
        next.domain = {
          value: { key: 'custom', label, mark: 'FIELD' },
          confidence: 1,
          source: 'user',
          evidence: label,
        };
      }
    } else if (DOMAINS[answers.domain]) {
      const pack = DOMAINS[answers.domain];
      next.domain = {
        value: { key: pack.key, label: pack.label, mark: pack.mark },
        confidence: 1,
        source: 'user',
        evidence: pack.label,
      };
    }
  }

  if (answers.level && ['zero', 'some', 'exp'].includes(answers.level)) {
    next.level = { value: answers.level as Level, confidence: 1, source: 'user', evidence: levelLabel(answers.level as Level) };
  }

  if (answers.outcome) {
    const pack = next.domain.value.key && next.domain.value.key !== 'custom' ? getDomain(next.domain.value.key) : null;
    const outcome = pack?.outcomes[answers.outcome] || (
      OUTCOME_GENERIC[answers.outcome]
        ? {
            key: answers.outcome,
            text: OUTCOME_GENERIC[answers.outcome].text.replace('这项能力', pack?.label || next.domain.value.label),
            successCriteria: OUTCOME_GENERIC[answers.outcome].criteria,
          }
        : null
    );
    if (outcome) {
      next.outcome = { value: outcome, confidence: 1, source: 'user', evidence: OUTCOME_GENERIC[answers.outcome]?.label || outcome.text };
    }
  }

  if (answers.weekly && Number.isFinite(Number(answers.weekly))) {
    next.weeklyHours = { value: clamp(Number(answers.weekly), 2, 40), confidence: 1, source: 'user', evidence: '表单选择' };
  }

  if (next.domain.value.key === 'custom') {
    next.assumptions = buildAssumptions(next);
  } else {
    next.assumptions = buildAssumptions(next);
  }
  next.confidence = computeConfidence(next);
  return next;
}

export function analysisFromPlan(plan: { analysis: Analysis }): Analysis {
  return plan.analysis;
}

export function refreshAnalysis(analysis: Analysis): Analysis {
  const next: Analysis = { ...analysis };
  next.assumptions = buildAssumptions(next);
  next.confidence = computeConfidence(next);
  next.needsClarify = criticalGaps(next).length > 0;
  return next;
}

export function resolvePackForAnalysis(analysis: Analysis): DomainPack | null {
  if (!analysis.domain.value.key) return null;
  if (analysis.domain.value.key === 'custom') return null;
  return resolveDomainPack(analysis.domain.value.key, analysis.domain.value.subdomainKey);
}
