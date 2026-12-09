import { currentWeekIndex, dateKey, todayKey } from '../lib/date';
import { clamp } from '../lib/escape';
import { makeId, taskOriginKey } from '../lib/hash';
import { buildPlan, deriveSchedule, findTask, recalcPlan } from './plan';
import type { Analysis, Level, Plan, Revision, Task } from './types';

export type FeedbackKind =
  | 'pace_fast'
  | 'too_hard'
  | 'too_easy'
  | 'less_time'
  | 'more_time'
  | 'task_hard'
  | 'task_easy'
  | 'remove_task'
  | 'split_task'
  | 'skip_task';

export type MutationResult = {
  plan: Plan;
  revision: Revision;
};

export function clonePlan(plan: Plan): Plan {
  return structuredClone(plan);
}

function summary(plan: Plan): string {
  return `${plan.stages.length} 阶段 · ${plan.totalWeeks} 周 · ${plan.taskCount} 个任务`;
}

function revision(kind: Revision['kind'], title: string, detail: string, before: Plan, after: Plan): Revision {
  return {
    id: makeId('r', `${title}${Date.now()}`),
    at: new Date().toISOString(),
    kind,
    title,
    detail,
    beforeSummary: summary(before),
    afterSummary: summary(after),
    snapshot: before,
  };
}

function normalizeTitle(title: string): string {
  return title.replace(/\s+/g, '').replace(/[，。；、,:：;]/g, '').toLowerCase();
}

function splitTask(plan: Plan, taskId: string): boolean {
  const entry = findTask(plan, taskId);
  if (!entry || entry.task.status === 'done') return false;
  const task = entry.task;
  if (task.hours < 1.2) return false;
  const originalHours = task.hours;
  const firstHours = Math.round((originalHours / 2) * 10) / 10;
  const baseKey = task.originKey;
  task.hours = firstHours;
  task.title = `${task.title}（第一步）`;
  task.originKey = `${baseKey}|part1`;
  const secondTitle = `${task.title.replace('（第一步）', '')}（第二步）`;
  const second: Task = {
    ...structuredClone(task),
    id: `t-${makeId('split', task.id + Date.now())}`,
    originKey: `${baseKey}|part2`,
    title: secondTitle,
    hours: Math.max(0.5, Math.round((originalHours - firstHours) * 10) / 10 || 0.5),
    status: 'todo',
    doneAt: null,
    skippedAt: null,
    actualMinutes: 0,
    notes: '',
    addedBy: 'feedback',
  };
  const stage = entry.stage;
  const index = stage.tasks.findIndex((item) => item.id === task.id);
  stage.tasks.splice(index + 1, 0, second);
  return true;
}

function addChallenge(plan: Plan, stageIndex?: number): void {
  const stage = plan.stages[clamp(stageIndex ?? (plan.stages.findIndex((item) => item.tasks.some((task) => task.status === 'todo'))), 0, plan.stages.length - 1)];
  if (!stage) return;
  const title = `挑战：给「${stage.title}」加一个真实场景任务`;
  const originKey = taskOriginKey(plan.analysis.domain.value.key || 'custom', stage.title, title);
  stage.tasks.push({
    id: `t-${makeId('challenge', originKey + Date.now())}`,
    originKey,
    title,
    type: 'project',
    detail: '选一个略高于当前能力的真实任务，限时完成并请一位同行给出反馈。',
    output: '一个可展示的挑战成果',
    acceptance: '能说清挑战点、失败尝试和下一步改进。',
    hours: 4,
    optional: true,
    status: 'todo',
    doneAt: null,
    skippedAt: null,
    actualMinutes: 0,
    actualSource: 'estimate',
    notes: '',
    plannedWeek: 0,
    levelTags: ['some', 'exp'],
    addedBy: 'feedback',
  });
}

export function applyFeedback(plan: Plan, kind: FeedbackKind, note = '', taskId?: string): MutationResult | null {
  const before = clonePlan(plan);
  const next = clonePlan(plan);
  let title = '';
  let detail = note;

  switch (kind) {
    case 'pace_fast': {
      next.weeklyHours = Math.max(2, next.weeklyHours - 1);
      title = '节奏放慢';
      detail = detail || `每周投入下调到 ${next.weeklyHours} 小时，后续阶段按新容量重排。`;
      break;
    }
    case 'less_time': {
      next.weeklyHours = Math.max(2, Math.round(next.weeklyHours * 0.65));
      title = '时间变少，重新排期';
      detail = detail || `每周投入调整为 ${next.weeklyHours} 小时，未完成任务从本周起重排。`;
      break;
    }
    case 'more_time': {
      next.weeklyHours = Math.min(40, next.weeklyHours + 2);
      title = '增加投入';
      detail = detail || `每周投入上调到 ${next.weeklyHours} 小时，周期会相应缩短。`;
      break;
    }
    case 'too_hard':
    case 'task_hard': {
      const chosen = taskId
        || next.stages.flatMap((stage) => stage.tasks).filter((task) => task.status === 'todo').sort((a, b) => b.hours - a.hours)[0]?.id;
      if (chosen && splitTask(next, chosen)) {
        title = '降低单步难度';
        detail = detail || '把最大的任务拆成两步，先完成更小的一步。';
      } else if (chosen) {
        title = '任务已经够小';
        detail = detail || '当前任务不足 1.2 小时，拆开不会更轻，所以没有追加任务。';
      } else {
        return null;
      }
      break;
    }
    case 'too_easy':
    case 'task_easy': {
      addChallenge(next);
      title = '增加挑战';
      detail = detail || '在当前阶段加入一个可选的挑战任务。';
      break;
    }
    case 'remove_task': {
      if (!taskId) return null;
      const entry = findTask(next, taskId);
      if (!entry || entry.task.status === 'done') return null;
      entry.stage.tasks = entry.stage.tasks.filter((task) => task.id !== taskId);
      title = '移除任务';
      detail = detail || `移除「${entry.task.title}」。`;
      break;
    }
    case 'split_task': {
      if (!taskId || !splitTask(next, taskId)) return null;
      title = '拆分任务';
      detail = detail || '任务已拆成两步，总时长保持不变。';
      break;
    }
    case 'skip_task': {
      if (!taskId) return null;
      const entry = findTask(next, taskId);
      if (!entry || entry.task.status === 'done') return null;
      entry.task.status = 'skipped';
      entry.task.skippedAt = new Date().toISOString();
      title = '跳过任务';
      detail = detail || `跳过「${entry.task.title}」，不计入完成进度。`;
      break;
    }
    default:
      return null;
  }

  next.updatedAt = new Date().toISOString();
  deriveSchedule(next, todayKey());
  recalcPlan(next);
  return { plan: next, revision: revision('feedback', title, detail, before, next) };
}

export function changeGoal(
  plan: Plan,
  input: { outcome: string; level: Level; weeklyHours: number },
): MutationResult | null {
  const outcome = input.outcome.trim();
  if (!outcome) return null;
  const before = clonePlan(plan);
  const analysis: Analysis = {
    ...plan.analysis,
    outcome: {
      value: {
        key: plan.analysis.outcome.value.key,
        text: outcome,
        successCriteria: plan.analysis.outcome.value.successCriteria,
      },
      confidence: 1,
      source: 'user',
      evidence: '目标修改',
    },
    level: { value: input.level, confidence: 1, source: 'user', evidence: '目标修改' },
    weeklyHours: { value: clamp(input.weeklyHours, 2, 40), confidence: 1, source: 'user', evidence: '目标修改' },
    needsClarify: false,
  };
  const rebuilt = buildPlan(analysis, { startDate: plan.startDate, createdAt: plan.createdAt });
  if (!rebuilt) return null;

  const byOrigin = new Map<string, Task>();
  const byTitle = new Map<string, Task>();
  const titleOwners = new Map<string, number>();
  const rank = (task: Task) => (task.status === 'done' ? 2 : task.status === 'skipped' ? 1 : 0);
  const remember = (map: Map<string, Task>, key: string, task: Task) => {
    const existing = map.get(key);
    if (!existing || rank(task) >= rank(existing)) map.set(key, task);
  };
  plan.stages.forEach((stage) => {
    stage.tasks.forEach((task) => {
      remember(byOrigin, task.originKey, task);
      const titleKey = normalizeTitle(task.title);
      remember(byTitle, titleKey, task);
      titleOwners.set(titleKey, (titleOwners.get(titleKey) || 0) + 1);
    });
  });
  const carried = new Set<Task>();
  rebuilt.stages.forEach((stage) => {
    stage.tasks.forEach((task) => {
      const titleKey = normalizeTitle(task.title);
      const fromOrigin = byOrigin.get(task.originKey);
      const titled = byTitle.get(titleKey);
      // 完成和跳过只按 originKey 迁移。拆分会换掉 originKey，标题回退不能把
      // 已完成或已跳过的状态安到重建出来的另一条任务上。
      const fromTitle = !fromOrigin && titled && titled.status === 'todo' && titleOwners.get(titleKey) === 1 ? titled : undefined;
      const previous = fromOrigin || fromTitle;
      if (!previous || carried.has(previous)) return;
      carried.add(previous);
      task.actualMinutes = previous.actualMinutes;
      task.actualSource = previous.actualSource;
      task.notes = previous.notes;
      if (!fromOrigin) return;
      if (previous.status === 'done') {
        task.status = 'done';
        task.doneAt = previous.doneAt;
        if (previous.skippedAt) task.skippedAt = previous.skippedAt;
      } else if (previous.status === 'skipped') {
        task.status = 'skipped';
        task.skippedAt = previous.skippedAt;
      }
    });
  });
  plan.stages.forEach((stage) => {
    stage.tasks.forEach((task) => {
      if (task.addedBy !== 'user' || carried.has(task)) return;
      const home = rebuilt.stages.find((item) => item.title === stage.title) || rebuilt.stages[rebuilt.stages.length - 1];
      if (!home) return;
      home.tasks.push(structuredClone(task));
    });
  });
  rebuilt.assessments = { ...plan.assessments };
  deriveSchedule(rebuilt, todayKey());
  recalcPlan(rebuilt);
  return {
    plan: rebuilt,
    revision: revision(
      'goal',
      '目标与路线已重排',
      `期望结果更新为「${outcome}」，基础为「${input.level}」，每周 ${rebuilt.weeklyHours} 小时，总周期重算为 ${rebuilt.totalWeeks} 周。`,
      before,
      rebuilt,
    ),
  };
}

export function setTaskStatus(plan: Plan, taskId: string, status: 'todo' | 'done' | 'skipped'): Plan {
  const next = clonePlan(plan);
  const entry = findTask(next, taskId);
  if (!entry) return plan;
  entry.task.status = status;
  entry.task.doneAt = status === 'done' ? new Date().toISOString() : null;
  entry.task.skippedAt = status === 'skipped' ? new Date().toISOString() : null;
  if (status === 'done' && !entry.task.actualMinutes) {
    entry.task.actualMinutes = Math.round(entry.task.hours * 60);
    entry.task.actualSource = 'estimate';
  }
  next.updatedAt = new Date().toISOString();
  recalcPlan(next);
  return next;
}

export function updateTask(plan: Plan, taskId: string, patch: Partial<Pick<Task, 'notes' | 'actualMinutes' | 'actualSource'>>): Plan {
  const next = clonePlan(plan);
  const entry = findTask(next, taskId);
  if (!entry) return plan;
  if (typeof patch.notes === 'string') entry.task.notes = patch.notes.slice(0, 2000);
  if (typeof patch.actualMinutes === 'number') entry.task.actualMinutes = Math.max(0, Math.round(patch.actualMinutes));
  if (patch.actualSource) entry.task.actualSource = patch.actualSource;
  next.updatedAt = new Date().toISOString();
  return next;
}

export function addManualTask(plan: Plan, stageId: string, title: string, hours: number): Plan {
  const next = clonePlan(plan);
  const stage = next.stages.find((item) => item.id === stageId);
  if (!stage || !title.trim()) return plan;
  const originKey = taskOriginKey(next.analysis.domain.value.key || 'custom', stage.title, title.trim());
  stage.tasks.push({
    id: `t-${makeId('manual', originKey + Date.now())}`,
    originKey,
    title: title.trim().slice(0, 80),
    type: 'practice',
    detail: '这是你手动加入的任务。写清目标、产出和验收标准，再开始。',
    output: '可检查的成果或记录',
    acceptance: '完成自己写下的验收标准。',
    hours: clamp(hours, 0.5, 12),
    optional: true,
    status: 'todo',
    doneAt: null,
    skippedAt: null,
    actualMinutes: 0,
    actualSource: 'estimate',
    notes: '',
    plannedWeek: 0,
    levelTags: ['zero', 'some', 'exp'],
    addedBy: 'user',
  });
  deriveSchedule(next, todayKey());
  recalcPlan(next);
  return next;
}

export function recordWeekReview(
  plan: Plan,
  input: { blockers: string; win: string; actualMinutes: number; adjustment: 'less' | 'keep' | 'more' | 'rebalance' | 'goal' },
): { plan: Plan; revision: Revision } {
  const before = clonePlan(plan);
  const next = clonePlan(plan);
  const week = Math.max(1, Math.min(plan.totalWeeks, currentWeekIndex(plan.startDate, todayKey())));
  const weekTasks = next.stages.flatMap((stage) => stage.tasks).filter((task) => task.plannedWeek === week);
  let title = '周复盘已记录';
  let detail = `第 ${week} 周：完成 ${weekTasks.filter((task) => task.status === 'done').length}/${weekTasks.length} 项，实际投入 ${Math.round(input.actualMinutes / 6) / 10} 小时。`;
  if (input.adjustment === 'less') {
    next.weeklyHours = Math.max(2, Math.round(next.weeklyHours * 0.75));
    detail += ` 下周投入下调到 ${next.weeklyHours} 小时。`;
  } else if (input.adjustment === 'more') {
    next.weeklyHours = Math.min(40, next.weeklyHours + 1);
    detail += ` 下周投入上调到 ${next.weeklyHours} 小时。`;
  } else if (input.adjustment === 'rebalance') {
    next.stages.forEach((stage) => {
      const todos = stage.tasks.filter((task) => task.status === 'todo');
      const required = todos.filter((task) => !task.optional);
      const optional = todos.filter((task) => task.optional);
      const todoSlots = stage.tasks.flatMap((task, index) => (task.status === 'todo' ? [index] : []));
      [...required, ...optional].forEach((task, index) => {
        stage.tasks[todoSlots[index]] = task;
      });
    });
    detail += ' 未完成任务按必做优先重新排入后续周，每周投入不变。';
  }
  if (input.blockers.trim()) detail += ` 主要困难：${input.blockers.trim().slice(0, 80)}。`;
  if (input.win.trim()) detail += ` 有效做法：${input.win.trim().slice(0, 80)}。`;
  next.updatedAt = new Date().toISOString();
  deriveSchedule(next, todayKey());
  recalcPlan(next);
  return {
    plan: next,
    revision: revision('manual', title, detail, before, next),
  };
}

export function formatMinutes(minutes: number): string {
  if (!minutes) return '—';
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (!hours) return `${rest} 分钟`;
  return rest ? `${hours} 小时 ${rest} 分` : `${hours} 小时`;
}

export function todayIso(): string {
  return `${dateKey(new Date())}T00:00:00.000Z`;
}
