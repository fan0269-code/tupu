import { addDays, currentWeekIndex, dateKey, formatCN, parseDate, todayKey, weekEndDate, weekStartDate } from '../lib/date';
import { clamp } from '../lib/escape';
import { hashString, taskOriginKey } from '../lib/hash';
import { genericDomain, getDomain, resolveDomainPack } from './catalog';
import type { DomainPack, StageTemplate, TaskTemplate } from './catalog/types';
import { levelLabel, levelPrefix, OUTCOME_GENERIC } from './analyze';
import type { ActivityDay, Analysis, Level, Plan, PlanMetrics, Stage, Task, TaskType, WeekBucket } from './types';

function makeTask(
  template: TaskTemplate,
  domainKey: string,
  stage: StageTemplate,
  addedBy: Task['addedBy'] = 'template',
): Task {
  const originKey = taskOriginKey(domainKey, stage.title, template.title);
  return {
    id: `t-${hashString(originKey)}`,
    originKey,
    title: template.title,
    type: template.type,
    detail: template.detail,
    output: template.output,
    acceptance: template.acceptance,
    hours: clamp(template.hours, 0.5, 12),
    optional: Boolean(template.optional),
    status: 'todo',
    doneAt: null,
    skippedAt: null,
    actualMinutes: 0,
    actualSource: 'estimate',
    notes: '',
    plannedWeek: 0,
    levelTags: template.levels || ['zero', 'some', 'exp'],
    addedBy,
  };
}

function calibrationTask(level: Level, domainKey: string, stageTitle: string): Task {
  const isZero = level === 'zero';
  const isSome = level === 'some';
  const title = isZero
    ? '建立学习日志：写下起点与每周固定时段'
    : isSome
      ? '做一次 30 分钟基线诊断，标出已会与空白'
      : '用一个小项目做能力校准，找出真正的薄弱项';
  const type: TaskType = isZero ? 'review' : 'assess';
  const originKey = taskOriginKey(domainKey, stageTitle, title);
  return {
    id: `t-${hashString(originKey)}`,
    originKey,
    title,
    type,
    detail: isZero
      ? '写清当前基础、每周可投入时段、最想解决的问题；把日志放在每天能看到的地方。'
      : isSome
        ? '限时完成一组基础题或小练习，把“会 / 半会 / 不会”分别记下来。'
        : '直接做一个小项目或真实任务，不先补课；用结果定位真正卡住的地方。',
    output: isZero ? '一页学习起点说明' : isSome ? '一张基线诊断表' : '一个可运行的小项目或任务记录',
    acceptance: '能据此说出下一步最该补的两个点。',
    hours: isZero ? 1 : isSome ? 2 : 3,
    optional: false,
    status: 'todo',
    doneAt: null,
    skippedAt: null,
    actualMinutes: 0,
    actualSource: 'estimate',
    notes: '',
    plannedWeek: 0,
    levelTags: ['zero', 'some', 'exp'],
    addedBy: 'template',
  };
}

function challengeTask(domainKey: string, stageTitle: string, label: string): Task {
  const title = `挑战：完成一个更接近真实工作的${label}任务`;
  const originKey = taskOriginKey(domainKey, stageTitle, title);
  return {
    id: `t-${hashString(originKey)}`,
    originKey,
    title,
    type: 'project',
    detail: '选一个略高于当前能力的真实任务，先做计划，再限时完成，最后请一位同行给出反馈。',
    output: '一个可展示的挑战成果与反馈记录',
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
    addedBy: 'template',
  };
}

export function resolvePack(analysis: Analysis): DomainPack {
  if (analysis.domain.value.key === 'custom') return genericDomain(analysis.domain.value.label);
  const pack = getDomain(analysis.domain.value.key);
  if (!pack) return genericDomain(analysis.domain.value.label);
  if (analysis.domain.value.subdomainKey) {
    return resolveDomainPack(pack.key, analysis.domain.value.subdomainKey) || pack;
  }
  return pack;
}

function calibrateTasks(
  tasks: Task[],
  level: Level,
  domainKey: string,
  stageTitle: string,
  stageIndex: number,
  label: string,
): Task[] {
  const list = tasks.slice();
  if (stageIndex === 0) list.unshift(calibrationTask(level, domainKey, stageTitle));
  if (level === 'some' && stageIndex === 0 && list.length > 4) list.splice(1, 1);
  if (level === 'exp' && stageIndex < 2 && list.length > 4) list.splice(1, 1);
  if (level === 'exp' && stageIndex === 2) list.push(challengeTask(domainKey, stageTitle, label));
  if (level === 'zero' && stageIndex === 1 && list.length < 4) list.push(challengeTask(domainKey, stageTitle, label));
  while (list.length < 3) {
    list.push({
      ...calibrationTask(level, domainKey, stageTitle),
      id: `t-${hashString(`${domainKey}|${stageTitle}|extra|${list.length}`)}`,
      originKey: taskOriginKey(domainKey, stageTitle, `${stageTitle}-extra-${list.length}`),
      title: `补充练习：${stageTitle}的最小验证`,
      hours: 1.5,
    });
  }
  return list;
}

export function buildPlan(
  analysis: Analysis,
  options: { startDate?: string; createdAt?: string } = {},
): Plan | null {
  const pack = resolvePack(analysis);
  if (!pack) return null;
  const startDate = options.startDate || todayKey();
  const weeklyHours = clamp(analysis.weeklyHours.value, 2, 40);

  const stages: Stage[] = pack.stages.map((template, index) => {
    const baseTasks = template.tasks.map((task) => makeTask(task, pack.key, template));
    const tasks = calibrateTasks(baseTasks, analysis.level.value, pack.key, template.title, index, pack.label);
    return {
      id: `s-${index + 1}-${hashString(template.slug)}`,
      index: index + 1,
      title: template.title,
      tagline: template.tagline,
      objective: template.objective,
      why: index === 1 && pack.tier === 'deep' && pack.note ? `${template.why} ${pack.note}` : template.why,
      concepts: template.concepts,
      tasks,
      deliverable: template.deliverable,
      rubric: template.rubric.map((row) => ({ ...row })),
      checkpoint: { ...template.checkpoint },
      hours: 0,
      weeks: 1,
    };
  });

  const outcomeText = analysis.outcome.value.text;
  const headlineOutcome = outcomeText.length > 44 ? `${outcomeText.slice(0, 44)}…` : outcomeText;
  const deadlineDate = analysis.deadline.value.date
    || (analysis.deadline.value.weeks
      ? dateKey(addDays(parseDate(startDate), analysis.deadline.value.weeks * 7 - 1))
      : null);

  const plan: Plan = {
    schemaVersion: 2,
    id: `p-${hashString(`${analysis.raw}|${Date.now()}`)}`,
    analysis,
    headline: `${levelPrefix(analysis.level.value)}${headlineOutcome}`,
    outcome: outcomeText,
    startDate,
    deadline: deadlineDate,
    weeklyHours,
    stages,
    totalHours: 0,
    totalWeeks: 0,
    taskCount: 0,
    createdAt: options.createdAt || new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    assessments: {},
  };
  deriveSchedule(plan, todayKey());
  recalcPlan(plan);
  return plan;
}

export function allTasks(plan: Plan): { stage: Stage; task: Task }[] {
  return plan.stages.flatMap((stage) => stage.tasks.map((task) => ({ stage, task })));
}

export function findTask(plan: Plan, taskId: string): { stage: Stage; task: Task } | null {
  for (const stage of plan.stages) {
    const task = stage.tasks.find((item) => item.id === taskId);
    if (task) return { stage, task };
  }
  return null;
}

function weekOfDate(startDate: string, iso: string | null): number {
  if (!iso) return 0;
  return Math.max(1, currentWeekIndex(startDate, iso.slice(0, 10)));
}

export function deriveSchedule(plan: Plan, today = todayKey()): void {
  const capacity = clamp(plan.weeklyHours, 2, 40);
  const current = Math.max(1, currentWeekIndex(plan.startDate, today));
  let previousEnd = 0;

  plan.stages.forEach((stage, stageIndex) => {
    const startWeek = stageIndex === 0 ? 1 : previousEnd + 1;
    let cursor = Math.max(startWeek, current);
    let used = 0;
    let lastWeek = startWeek;

    stage.tasks.forEach((task) => {
      if (task.status === 'done' || task.status === 'skipped') {
        if (!task.plannedWeek || task.plannedWeek < 1) {
          task.plannedWeek = task.status === 'done' ? weekOfDate(plan.startDate, task.doneAt) : startWeek;
        }
        task.plannedWeek = Math.max(startWeek, Math.min(task.plannedWeek, Math.max(startWeek, cursor)));
        cursor = Math.max(cursor, task.plannedWeek);
        lastWeek = Math.max(lastWeek, task.plannedWeek);
        return;
      }
      if (cursor < startWeek) cursor = startWeek;
      if (used > 0 && used + task.hours > capacity) {
        cursor += 1;
        used = 0;
      }
      task.plannedWeek = cursor;
      used += task.hours;
      lastWeek = Math.max(lastWeek, cursor);
    });

    stage.weeks = Math.max(1, lastWeek - startWeek + 1);
    stage.hours = Math.round(stage.tasks.reduce((sum, task) => sum + task.hours, 0) * 10) / 10;
    previousEnd = startWeek + stage.weeks - 1;
  });
}

export function recalcPlan(plan: Plan): void {
  plan.weeklyHours = clamp(plan.weeklyHours, 2, 40);
  plan.stages.forEach((stage) => {
    stage.hours = Math.round(stage.tasks.reduce((sum, task) => sum + task.hours, 0) * 10) / 10;
  });
  plan.totalHours = Math.round(plan.stages.reduce((sum, stage) => sum + stage.hours, 0) * 10) / 10;
  plan.totalWeeks = plan.stages.reduce((sum, stage) => sum + stage.weeks, 0);
  plan.taskCount = plan.stages.reduce((sum, stage) => sum + stage.tasks.length, 0);
  plan.updatedAt = new Date().toISOString();
  if (!plan.deadline && plan.analysis.deadline.value.weeks) {
    plan.deadline = dateKey(addDays(parseDate(plan.startDate), plan.analysis.deadline.value.weeks * 7 - 1));
  }
}

export function planMetrics(plan: Plan, today = todayKey()): PlanMetrics {
  const entries = allTasks(plan);
  const doneEntries = entries.filter((entry) => entry.task.status === 'done');
  const skippedTasks = entries.filter((entry) => entry.task.status === 'skipped').length;
  const totalHours = plan.totalHours || entries.reduce((sum, entry) => sum + entry.task.hours, 0);
  const doneHours = Math.round(doneEntries.reduce((sum, entry) => sum + entry.task.hours, 0) * 10) / 10;
  const percent = totalHours > 0 ? Math.min(100, Math.round((doneHours / totalHours) * 100)) : 0;
  const currentStage = plan.stages.find((stage) => stage.tasks.some((task) => task.status === 'todo')) || null;
  const nextEntry = currentStage
    ? currentStage.tasks.map((task) => ({ stage: currentStage, task })).find((entry) => entry.task.status === 'todo') || null
    : entries.find((entry) => entry.task.status === 'todo') || null;
  const finish = addDays(parseDate(plan.startDate), Math.max(1, plan.totalWeeks) * 7 - 1);
  const allDone = entries.length > 0 && entries.every((entry) => entry.task.status !== 'todo');
  const weekIndex = clamp(currentWeekIndex(plan.startDate, today), 1, Math.max(1, plan.totalWeeks));
  const expected = totalHours * clamp((weekIndex - 1) / Math.max(1, plan.totalWeeks), 0, 1);
  const status: PlanMetrics['status'] = allDone
    ? 'done'
    : doneHours + totalHours * 0.08 < expected
      ? 'behind'
      : doneHours > expected + totalHours * 0.12
        ? 'ahead'
        : 'onTrack';

  return {
    percent,
    doneHours,
    totalHours,
    doneTasks: doneEntries.length,
    skippedTasks,
    nextEntry,
    currentStage,
    finishDate: dateKey(finish),
    status,
    weekIndex,
  };
}

export type DeadlinePressure = {
  deadlineWeeks: number;
  remainingDeadlineWeeks: number;
  remainingPlanWeeks: number;
  remainingHours: number;
  neededWeeklyHours: number;
  aggregateFits: boolean;
};

export function deadlinePressure(plan: Plan, today = todayKey()): DeadlinePressure | null {
  const deadlineWeeks = plan.analysis.deadline.value.weeks;
  if (!deadlineWeeks || deadlineWeeks < 1) return null;
  const open = allTasks(plan).filter((entry) => entry.task.status === 'todo');
  if (!open.length) return null;
  const remainingHours = Math.round(open.reduce((sum, entry) => sum + entry.task.hours, 0) * 10) / 10;
  const currentWeek = Math.max(1, currentWeekIndex(plan.startDate, today));
  const elapsedWeeks = clamp(currentWeek - 1, 0, deadlineWeeks);
  const remainingDeadlineWeeks = Math.max(1, deadlineWeeks - elapsedWeeks);
  const lastPlanned = Math.max(currentWeek, ...open.map((entry) => entry.task.plannedWeek || currentWeek));
  const remainingPlanWeeks = Math.max(1, lastPlanned - currentWeek + 1);
  if (remainingPlanWeeks <= remainingDeadlineWeeks) return null;
  const neededWeeklyHours = Math.round((remainingHours / remainingDeadlineWeeks) * 10) / 10;
  return {
    deadlineWeeks,
    remainingDeadlineWeeks,
    remainingPlanWeeks,
    remainingHours,
    neededWeeklyHours,
    aggregateFits: neededWeeklyHours <= plan.weeklyHours,
  };
}

export function stageWeekRange(plan: Plan, index: number): { start: string; end: string; weeks: string } {  const before = plan.stages.slice(0, index).reduce((sum, stage) => sum + stage.weeks, 0);
  const stage = plan.stages[index];
  const startWeek = before + 1;
  const endWeek = before + stage.weeks;
  const start = weekStartDate(plan.startDate, startWeek);
  const end = weekEndDate(plan.startDate, endWeek);
  return {
    start: dateKey(start),
    end: dateKey(end),
    weeks: `第 ${startWeek}–${endWeek} 周 · ${formatCN(start)}–${formatCN(end)}`,
  };
}

export function weeklyBuckets(plan: Plan): WeekBucket[] {
  const buckets: WeekBucket[] = [];
  plan.stages.forEach((stage) => {
    const byWeek = new Map<number, Task[]>();
    stage.tasks.forEach((task) => {
      const week = task.plannedWeek || 1;
      const list = byWeek.get(week) || [];
      list.push(task);
      byWeek.set(week, list);
    });
    Array.from(byWeek.keys()).sort((a, b) => a - b).forEach((week) => {
      const tasks = byWeek.get(week) || [];
      buckets.push({
        week,
        stageId: stage.id,
        stageIndex: stage.index,
        tasks,
        hours: Math.round(tasks.reduce((sum, task) => sum + task.hours, 0) * 10) / 10,
        startDate: dateKey(weekStartDate(plan.startDate, week)),
        endDate: dateKey(weekEndDate(plan.startDate, week)),
      });
    });
  });
  return buckets.sort((a, b) => a.week - b.week);
}

export function currentWeekTasks(plan: Plan, today = todayKey()): Task[] {
  const week = currentWeekIndex(plan.startDate, today);
  return allTasks(plan)
    .filter((entry) => entry.task.plannedWeek === week)
    .map((entry) => entry.task);
}

export function activityStats(plan: Plan, days = 7): { days: ActivityDay[]; streak: number; weekTotal: number } {
  const entries = allTasks(plan).filter((entry) => entry.task.status === 'done' && entry.task.doneAt);
  const counts = new Map<string, { count: number; minutes: number }>();
  entries.forEach((entry) => {
    const key = (entry.task.doneAt || '').slice(0, 10);
    const current = counts.get(key) || { count: 0, minutes: 0 };
    current.count += 1;
    current.minutes += entry.task.actualMinutes || Math.round(entry.task.hours * 60);
    counts.set(key, current);
  });
  const result: ActivityDay[] = [];
  for (let offset = days - 1; offset >= 0; offset -= 1) {
    const date = addDays(parseDate(todayKey()), -offset);
    const key = dateKey(date);
    const current = counts.get(key) || { count: 0, minutes: 0 };
    result.push({
      key,
      label: ['日', '一', '二', '三', '四', '五', '六'][date.getDay()],
      count: current.count,
      minutes: current.minutes,
      today: offset === 0,
    });
  }
  let streak = 0;
  for (let offset = 0; offset < 365; offset += 1) {
    const key = dateKey(addDays(parseDate(todayKey()), -offset));
    if (counts.has(key)) streak += 1;
    else if (offset === 0) continue;
    else break;
  }
  return { days: result, streak, weekTotal: result.reduce((sum, day) => sum + day.count, 0) };
}

export function planStatusCopy(status: PlanMetrics['status']): { label: string; hint: string } {
  if (status === 'done') return { label: '已结业', hint: '路线已走完，可以开始下一条目标。' };
  if (status === 'behind') return { label: '略落后', hint: '按当前节奏会晚于计划；可以从本周重排剩余任务。' };
  if (status === 'ahead') return { label: '超前', hint: '进度领先计划，可以考虑加一点挑战。' };
  return { label: '正常', hint: '进度与计划基本一致，保持当前节奏。' };
}

export function outcomeLabel(key: string, pack: DomainPack | null): string {
  return OUTCOME_GENERIC[key]?.label || pack?.outcomes[key]?.text || key;
}
