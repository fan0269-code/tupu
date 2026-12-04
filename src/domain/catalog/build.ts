import { slug } from '../../lib/hash';
import type { Level, OutcomeInfo, RubricRow, TaskType } from '../types';
import type { DomainPack, StageTemplate, TaskTemplate } from './types';

type LegacyStage = {
  title: string;
  tagline: string;
  summary: string;
  goal: string;
  tasks: [string, string, number][];
  mastery: string[];
};

type LegacyDomain = {
  label: string;
  mark: string;
  keywords: string[];
  defaultOutcome: string;
  outcomes: Record<string, string>;
  note?: string;
  stages: LegacyStage[];
};

const LEGACY_TYPES: Record<string, TaskType> = {
  学习: 'read',
  实践: 'practice',
  项目: 'project',
  复盘: 'review',
  诊断: 'assess',
  评估: 'assess',
  规划: 'review',
  挑战: 'practice',
};

const OUTCOME_LABELS: Record<string, string> = {
  build: '做出可展示的作品',
  job: '达到求职水平',
  efficiency: '用于工作提效',
  communicate: '真实场景表达',
  exam: '通过目标考试',
  mastery: '独立解决复杂问题',
  explore: '兴趣长期实践',
};

function criteriaFor(key: string, text: string, label: string): string[] {
  if (key === 'job') {
    return [text, `能在${label}相关的真实任务中独立交付`, '有一份可投递的作品或项目证明', '能在面试或评审中讲清关键取舍'];
  }
  if (key === 'exam') {
    return [text, '完成至少一套限时模拟并达到目标分', '错题能归类到具体知识点', '能在压力下稳定复现解题流程'];
  }
  if (key === 'efficiency') {
    return [text, '在真实工作中至少使用 3 次', '能复用一套自己的模板或流程', '能说明节省了多少时间'];
  }
  if (key === 'communicate') {
    return [text, '完成 3 次真实场景练习', '能得到对方可执行的反馈', '能根据反馈调整表达'];
  }
  if (key === 'explore') {
    return [text, '建立稳定的每周练习节奏', '完成一个可分享的小成果', '形成继续深入的资源清单'];
  }
  return [text, '有一个可展示、可验证的成果', '能在真实场景中独立完成', '能解释关键取舍并持续改进'];
}

function outcomesOf(raw: Record<string, string>, label: string): Record<string, OutcomeInfo> {
  const result: Record<string, OutcomeInfo> = {};
  Object.entries(raw).forEach(([key, text]) => {
    result[key] = { key, text, successCriteria: criteriaFor(key, text, label) };
  });
  return result;
}

export function taskText(type: TaskType, title: string): { detail: string; output: string; acceptance: string } {
  switch (type) {
    case 'read':
      return {
        detail: `先快速浏览，再带着问题精读「${title}」。把关键概念改写成自己的话，并补一个例子。`,
        output: '一份 5–8 条的概念笔记，含一个自己的例子',
        acceptance: `能不看原文解释「${title}」，并指出它和已有知识的联系。`,
      };
    case 'practice':
      return {
        detail: `按步骤动手完成「${title}」，刻意制造并修复至少一个问题，记录卡点与解决办法。`,
        output: '可复查的练习记录、代码或草稿',
        acceptance: `能独立完成「${title}」，并说清关键步骤和一次错误排查。`,
      };
    case 'project':
      return {
        detail: `先写清目标、使用者和验收标准，再做最小可用版本，最后补齐说明与展示材料。`,
        output: '一个可展示、可运行的成果',
        acceptance: '陌生人能按说明使用或查看，并能给出具体反馈。',
      };
    case 'review':
      return {
        detail: '回看本阶段产物，标出有效做法、卡点和下一步；把结论写成可执行的一条动作。',
        output: '一页复盘记录',
        acceptance: '能说清一个具体问题、一个有效做法和下一步行动。',
      };
    case 'assess':
      return {
        detail: `按阶段目标做一次自测，记录证据、薄弱项和补强顺序。`,
        output: '自评表与补强清单',
        acceptance: '四项评分标准至少达到“合格”，并列出两项待补。',
      };
  }
}

export function autoRubric(mastery: string[], domainLabel: string): RubricRow[] {
  const rows = mastery.slice(0, 3).map((criterion) => ({
    criterion,
    pass: '能在提示或参考下做到',
    proficient: '能独立做到，并说明依据',
    master: '能迁移到新情境，并主动改进方法',
  }));
  rows.push({
    criterion: `${domainLabel}阶段交付物完整度`,
    pass: '交付物齐全，但需要少量返工',
    proficient: '交付物完整，符合约定标准',
    master: '交付物可直接展示，并有迭代记录',
  });
  while (rows.length < 4) {
    rows.push({
      criterion: '学习过程可复述',
      pass: '能说出做过什么',
      proficient: '能解释为什么这样做',
      master: '能教别人并指出边界',
    });
  }
  return rows;
}


export function buildFromLegacy(key: string, raw: LegacyDomain, tier: 'deep' | 'lite' = 'deep'): DomainPack {
  const stages: StageTemplate[] = raw.stages.map((stage) => {
    const tasks: TaskTemplate[] = stage.tasks.map(([title, typeLabel, hours]) => {
      const type = LEGACY_TYPES[typeLabel] || 'practice';
      const text = taskText(type, title);
      return {
        slug: slug(title),
        title,
        type,
        hours,
        detail: text.detail,
        output: text.output,
        acceptance: text.acceptance,
      };
    });
    return {
      slug: slug(stage.title),
      title: stage.title,
      tagline: stage.tagline,
      objective: stage.goal,
      why: stage.summary,
      concepts: stage.mastery.slice(0, 4),
      deliverable: stage.goal,
      tasks,
      rubric: autoRubric(stage.mastery, raw.label),
      checkpoint: {
        prompt: `不看资料，能否用一份作品或一次讲解证明：${stage.goal}`,
        evidenceHint: '用作品、笔记或一次 5 分钟口头讲解作为证据。',
      },
    };
  });

  return {
    key,
    label: raw.label,
    mark: raw.mark,
    keywords: raw.keywords,
    defaultOutcomeKey: raw.defaultOutcome,
    outcomes: outcomesOf(raw.outcomes, raw.label),
    subdomains: [],
    stages,
    note: raw.note,
    tier,
  };
}

export type LitePreset = {
  key: string;
  label: string;
  mark: string;
  keywords: string[];
  defaultOutcomeKey: string;
  focus: string;
  stageTitles: [string, string, string, string, string];
};

export function buildLitePack(preset: LitePreset): DomainPack {
  const label = preset.label;
  const focus = preset.focus;
  const stageSpecs: { title: string; tagline: string; objective: string; why: string; tasks: [string, TaskType, number][] }[] = [
    {
      title: preset.stageTitles[0],
      tagline: '先建立最小闭环',
      objective: `完成一次完整的${label}最小练习，知道这个领域每天在做什么。`,
      why: `先${focus}，用一次小闭环代替漫无目的地收集资料。`,
      tasks: [
        [`盘点自己想解决的一个${label}真实问题`, 'review', 1.5],
        [`完成一次 ${label} 的最小练习`, 'practice', 3],
        [`收集 3 个优秀案例，写下共同点`, 'read', 2],
        [`复盘：这次练习最卡的一步是什么`, 'review', 1],
      ],
    },
    {
      title: preset.stageTitles[1],
      tagline: '补齐核心方法',
      objective: `掌握${label}最常用的方法与工具，能独立完成一次标准流程。`,
      why: `把零散技巧整理成可重复的流程，才能稳定进步。`,
      tasks: [
        [`学习${label}的核心概念与方法`, 'read', 3],
        [`用标准流程完成一次练习`, 'practice', 4],
        [`对比自己的结果与优秀案例，列出 3 个差距`, 'review', 2],
        [`针对最弱的一环做 5 次刻意练习`, 'practice', 4],
      ],
    },
    {
      title: preset.stageTitles[2],
      tagline: '走进真实场景',
      objective: `围绕一个真实需求完成${label}项目，并拿到至少 3 条外部反馈。`,
      why: '真实场景会暴露练习中看不到的问题，也会逼出取舍。',
      tasks: [
        [`写一页项目说明：对象、场景、验收标准`, 'review', 2],
        [`完成项目的第一版`, 'project', 6],
        [`邀请 3 位目标用户试用并记录反馈`, 'practice', 3],
        [`根据反馈迭代一版，保留改动记录`, 'project', 4],
      ],
    },
    {
      title: preset.stageTitles[3],
      tagline: '形成自己的工作流',
      objective: `把${label}能力稳定用进日常或工作，形成可复用的模板。`,
      why: '能稳定复用，才算真正拥有这项能力。',
      tasks: [
        [`整理一套自己的${label}检查清单`, 'review', 2],
        [`连续 2 周每周完成一次真实任务`, 'practice', 6],
        [`记录每次任务的时间与返工点`, 'review', 2],
        [`优化流程，去掉一个低价值步骤`, 'practice', 3],
      ],
    },
    {
      title: preset.stageTitles[4],
      tagline: '用作品完成能力证明',
      objective: `交付一个可展示的${label}作品，并通过一次自评或他人评审。`,
      why: '作品和评审是把能力变成证据的最后一步。',
      tasks: [
        [`完成一个 capstone ${label}作品`, 'project', 10],
        [`写一篇创作/实践复盘，讲清取舍`, 'project', 4],
        [`按四项标准做一次自评并请一位同行评审`, 'assess', 2],
        [`整理作品集与下一阶段 30 天清单`, 'review', 2],
      ],
    },
  ];

  const stages: StageTemplate[] = stageSpecs.map((spec) => {
    const tasks: TaskTemplate[] = spec.tasks.map(([title, type, hours]) => {
      const text = taskText(type, title);
      return { slug: slug(title), title, type, hours, ...text };
    });
    const mastery = [
      `能用自己的话解释${spec.title}的关键方法`,
      `能独立完成一次${label}练习并达到约定标准`,
      `能根据反馈定位问题并做下一轮改进`,
    ];
    return {
      slug: slug(spec.title),
      title: spec.title,
      tagline: spec.tagline,
      objective: spec.objective,
      why: spec.why,
      concepts: mastery,
      deliverable: spec.objective,
      tasks,
      rubric: autoRubric(mastery, label),
      checkpoint: {
        prompt: `能否用一次真实练习证明：${spec.objective}`,
        evidenceHint: '用作品、过程记录或一次口头讲解作为证据。',
      },
    };
  });

  const outcomeText: Record<string, string> = {
    build: `能独立完成并展示一个高质量的${label}成果`,
    job: `达到${label}相关岗位的面试与工作水平`,
    efficiency: `能把${label}稳定用进日常工作`,
    communicate: `能在真实场景中自然、准确地使用${label}`,
    exam: `达到${label}目标考试或认证的通过水平`,
    mastery: `能独立解决${label}领域内的复杂问题`,
    explore: `建立可持续的${label}兴趣实践`,
  };

  return {
    key: preset.key,
    label,
    mark: preset.mark,
    keywords: preset.keywords,
    defaultOutcomeKey: preset.defaultOutcomeKey,
    outcomes: outcomesOf(outcomeText, label),
    subdomains: [],
    stages,
    note: `${label}使用通用深度学习框架生成，可随反馈继续细化。`,
    tier: 'lite',
  };
}

export function genericPack(topic: string): DomainPack {
  const label = topic.slice(0, 14) || '这个方向';
  const preset: LitePreset = {
    key: 'custom',
    label,
    mark: 'FIELD',
    keywords: [],
    defaultOutcomeKey: 'build',
    focus: '先定义一个可验证的小目标',
    stageTitles: ['定义精通标准', '搭建知识骨架', '刻意练习', '真实项目', '精通评估'],
  };
  return {
    ...buildLitePack(preset),
    key: 'custom',
    note: `「${label}」暂时没有专用模板，已用通用深度学习框架生成。后续可以按你的具体场景继续细化。`,
  };
}
