import { describe, expect, it } from 'vitest';
import { analyzeIdea } from '../../src/domain/analyze';
import {
  allTasks,
  buildPlan,
  deadlinePressure,
  deriveSchedule,
  planMetrics,
  weeklyBuckets,
} from '../../src/domain/plan';
import { setTaskStatus } from '../../src/domain/feedback';
import type { Level, Plan } from '../../src/domain/types';

const IDEA = '我想在三个月内从零学会 Python，做出一个能展示的数据分析小作品，每周能投入 8 小时';
const START = '2026-01-05'; // Monday

function makePlan(level: Level = 'zero', weeklyHours = 8, startDate = START): Plan {
  const analysis = analyzeIdea(IDEA, { weeklyHours, weeklyTouched: true });
  analysis.level = { value: level, confidence: 1, source: 'user', evidence: '测试' };
  const plan = buildPlan(analysis, { startDate, createdAt: '2026-01-01T00:00:00.000Z' });
  if (!plan) throw new Error('plan was not built');
  deriveSchedule(plan, startDate);
  return plan;
}

describe('buildPlan – 路线结构', () => {
  it('always produces five stages with at least three tasks each', () => {
    const plan = makePlan();
    expect(plan.stages).toHaveLength(5);
    plan.stages.forEach((stage) => {
      expect(stage.tasks.length).toBeGreaterThanOrEqual(3);
      expect(stage.rubric).toHaveLength(4);
      expect(stage.checkpoint.prompt.length).toBeGreaterThan(0);
    });
    expect(plan.taskCount).toBe(allTasks(plan).length);
    expect(plan.totalHours).toBeGreaterThan(0);
  });

  it('calibrates the first stage for zero / some / exp', () => {
    const zero = makePlan('zero').stages[0].tasks[0].title;
    const some = makePlan('some').stages[0].tasks[0].title;
    const exp = makePlan('exp').stages[0].tasks[0].title;
    expect(zero).toContain('学习日志');
    expect(some).toContain('基线诊断');
    expect(exp).toContain('能力校准');
    expect(new Set([zero, some, exp]).size).toBe(3);
  });

  it('keeps task ids and originKeys stable across rebuilds', () => {
    const first = makePlan();
    const second = makePlan();
    const keysOf = (plan: Plan) => allTasks(plan).map((entry) => `${entry.task.id}:${entry.task.originKey}`);
    expect(keysOf(first)).toEqual(keysOf(second));
  });

  it('maps the deadline to a concrete plan date', () => {
    const plan = makePlan();
    expect(plan.deadline).toBeTruthy();
    expect(plan.analysis.deadline.value.weeks).toBe(13);
  });
});

describe('deriveSchedule – 周计划', () => {
  it('packs tasks into weekly capacity and starts each stage in a new week', () => {
    const plan = makePlan('zero', 8);
    const capacity = plan.weeklyHours;
    const buckets = weeklyBuckets(plan);
    expect(buckets.length).toBeGreaterThan(0);
    buckets.forEach((bucket) => {
      const openHours = bucket.tasks
        .filter((task) => task.status === 'todo')
        .reduce((sum, task) => sum + task.hours, 0);
      if (openHours > capacity) {
        expect(bucket.tasks.filter((task) => task.status === 'todo')).toHaveLength(1);
      }
      bucket.tasks.forEach((task) => {
        expect(task.plannedWeek).toBe(bucket.week);
      });
    });
    for (let index = 1; index < plan.stages.length; index += 1) {
      const previous = plan.stages[index - 1];
      const current = plan.stages[index];
      const previousLast = Math.max(...previous.tasks.map((task) => task.plannedWeek));
      const currentFirst = Math.min(...current.tasks.map((task) => task.plannedWeek));
      expect(currentFirst).toBeGreaterThan(previousLast);
    }
  });

  it('never moves finished tasks into future weeks', () => {
    const plan = makePlan('zero', 8);
    const first = plan.stages[0].tasks[0];
    first.status = 'done';
    first.doneAt = '2026-01-07T10:00:00.000Z';
    deriveSchedule(plan, '2026-02-16'); // week 7
    expect(first.plannedWeek).toBe(1);
  });

  it('excludes skipped tasks from the remaining load', () => {
    const plan = makePlan('zero', 8);
    const task = plan.stages[0].tasks.find((item) => item.status === 'todo');
    if (!task) throw new Error('expected an open task');
    task.status = 'skipped';
    task.skippedAt = '2026-01-06T10:00:00.000Z';
    deriveSchedule(plan, START);
    expect(allTasks(plan).filter((entry) => entry.task.status === 'skipped')).toHaveLength(1);
    const todoHours = allTasks(plan)
      .filter((entry) => entry.task.status === 'todo' && entry.task.plannedWeek === task.plannedWeek)
      .reduce((sum, entry) => sum + entry.task.hours, 0);
    expect(todoHours).toBeLessThanOrEqual(plan.weeklyHours);
  });
});

describe('deadlinePressure – 截止日提示', () => {
  it('flags a route that runs past the stated deadline', () => {
    const plan = makePlan('zero', 8);
    const pressure = deadlinePressure(plan, START);
    expect(pressure).not.toBeNull();
    expect(pressure!.deadlineWeeks).toBe(13);
    expect(pressure!.remainingDeadlineWeeks).toBe(13);
    expect(pressure!.remainingPlanWeeks).toBeGreaterThan(13);
    expect(pressure!.remainingHours).toBe(plan.totalHours);
    expect(pressure!.neededWeeklyHours).toBeGreaterThan(0);
  });

  it('stays quiet when the route fits the deadline', () => {
    const plan = makePlan('zero', 40);
    expect(deadlinePressure(plan, START)).toBeNull();
  });

  it('accounts for weeks already elapsed', () => {
    const plan = makePlan('zero', 8);
    const pressure = deadlinePressure(plan, '2026-02-16'); // week 7
    expect(pressure!.remainingDeadlineWeeks).toBe(7);
    expect(pressure!.remainingPlanWeeks).toBeLessThan(plan.totalWeeks);
  });
});

describe('planMetrics – 执行状态', () => {
  it('reports progress from completed task hours', () => {
    const plan = makePlan();
    const before = planMetrics(plan, START);
    expect(before.percent).toBe(0);
    expect(before.status).toBe('onTrack');
    const next = before.nextEntry;
    if (!next) throw new Error('expected a next task');
    const done = setTaskStatus(plan, next.task.id, 'done');
    const after = planMetrics(done, START);
    expect(after.doneTasks).toBe(1);
    expect(after.doneHours).toBeGreaterThan(0);
    expect(after.percent).toBeGreaterThan(0);
  });

  it('marks the route complete when every task is done or skipped', () => {
    let plan = makePlan();
    allTasks(plan).forEach((entry) => {
      plan = setTaskStatus(plan, entry.task.id, 'done');
    });
    expect(planMetrics(plan, START).status).toBe('done');
  });
});
