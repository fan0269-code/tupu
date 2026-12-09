import { describe, expect, it } from 'vitest';
import { analyzeIdea } from '../../src/domain/analyze';
import {
  addManualTask,
  applyFeedback,
  changeGoal,
  recordWeekReview,
  setTaskStatus,
  updateTask,
} from '../../src/domain/feedback';
import { allTasks, buildPlan, findTask } from '../../src/domain/plan';
import type { Plan } from '../../src/domain/types';

const IDEA = '我想学会 Python，做出一个能展示的数据分析小作品，每周能投入 8 小时';

function makePlan(): Plan {
  const analysis = analyzeIdea(IDEA, { weeklyHours: 8, weeklyTouched: true });
  const plan = buildPlan(analysis, { startDate: '2026-01-05', createdAt: '2026-01-01T00:00:00.000Z' });
  if (!plan) throw new Error('plan was not built');
  return plan;
}

function openTask(plan: Plan, minHours = 0) {
  const task = allTasks(plan).map((entry) => entry.task).find((item) => item.status === 'todo' && item.hours > minHours);
  if (!task) throw new Error('expected an open task');
  return task;
}

describe('feedback – 任务操作不变量', () => {
  it('removes an open task', () => {
    const plan = makePlan();
    const task = openTask(plan);
    const result = applyFeedback(plan, 'remove_task', '', task.id);
    expect(result).not.toBeNull();
    expect(findTask(result!.plan, task.id)).toBeNull();
    expect(result!.plan.taskCount).toBe(plan.taskCount - 1);
    expect(result!.revision.kind).toBe('feedback');
    expect(result!.revision.snapshot?.taskCount).toBe(plan.taskCount);
  });

  it('refuses to remove a completed task', () => {
    const plan = makePlan();
    const task = openTask(plan);
    const done = setTaskStatus(plan, task.id, 'done');
    expect(applyFeedback(done, 'remove_task', '', task.id)).toBeNull();
  });

  it('keeps total hours unchanged when splitting a task', () => {
    const plan = makePlan();
    const task = openTask(plan, 1.2);
    const result = applyFeedback(plan, 'split_task', '', task.id);
    expect(result).not.toBeNull();
    const next = result!.plan;
    expect(next.taskCount).toBe(plan.taskCount + 1);
    expect(Math.abs(next.totalHours - plan.totalHours)).toBeLessThan(0.05);
    const parts = allTasks(next).filter((entry) => entry.task.originKey.startsWith(task.originKey));
    expect(parts).toHaveLength(2);
    parts.forEach((entry) => expect(entry.task.status).toBe('todo'));
  });

  it('treats too_hard as a split of the largest open task', () => {
    const plan = makePlan();
    const largest = allTasks(plan)
      .map((entry) => entry.task)
      .filter((task) => task.status === 'todo')
      .sort((a, b) => b.hours - a.hours)[0];
    const result = applyFeedback(plan, 'too_hard');
    expect(result).not.toBeNull();
    expect(result!.plan.taskCount).toBe(plan.taskCount + 1);
    expect(result!.plan.totalHours).toBeCloseTo(plan.totalHours, 1);
    expect(findTask(result!.plan, largest.id)?.task.title).toContain('第一步');
  });

  it('does not add a heavier task when too_hard cannot split', () => {
    const plan = makePlan();
    plan.stages.forEach((stage) => {
      stage.tasks.forEach((task) => {
        if (task.status === 'todo') task.hours = 1;
      });
    });
    const hoursOf = (value: Plan) => allTasks(value).reduce((sum, entry) => sum + entry.task.hours, 0);
    const beforeHours = hoursOf(plan);
    const result = applyFeedback(plan, 'too_hard');
    expect(result).not.toBeNull();
    expect(result!.plan.taskCount).toBe(plan.taskCount);
    expect(hoursOf(result!.plan)).toBeCloseTo(beforeHours, 5);
    const added = allTasks(result!.plan).filter((entry) => entry.task.addedBy === 'feedback' || entry.task.title.includes('挑战'));
    expect(added).toHaveLength(0);
    expect(result!.revision.title).toBe('任务已经够小');
  });

  it('adds an optional challenge when the content is too easy', () => {
    const plan = makePlan();
    const result = applyFeedback(plan, 'too_easy');
    expect(result).not.toBeNull();
    expect(result!.plan.taskCount).toBe(plan.taskCount + 1);
    const added = allTasks(result!.plan).find((entry) => entry.task.addedBy === 'feedback');
    expect(added?.task.optional).toBe(true);
    expect(added?.task.title).toContain('挑战');
  });

  it('lowers weekly capacity for pace_fast without dropping below two hours', () => {
    const plan = makePlan();
    const result = applyFeedback(plan, 'pace_fast');
    expect(result!.plan.weeklyHours).toBe(plan.weeklyHours - 1);
    const tiny = { ...plan, weeklyHours: 2 };
    const floor = applyFeedback(tiny, 'pace_fast');
    expect(floor!.plan.weeklyHours).toBe(2);
  });

  it('skips an open task and protects a completed one', () => {
    const plan = makePlan();
    const task = openTask(plan);
    const skipped = applyFeedback(plan, 'skip_task', '', task.id);
    expect(findTask(skipped!.plan, task.id)?.task.status).toBe('skipped');
    expect(findTask(skipped!.plan, task.id)?.task.skippedAt).toBeTruthy();
    const done = setTaskStatus(plan, task.id, 'done');
    expect(applyFeedback(done, 'skip_task', '', task.id)).toBeNull();
  });
});

describe('changeGoal – 重建时保留进度', () => {
  it('keeps completed tasks by originKey after a goal change', () => {
    const plan = makePlan();
    const task = plan.stages[1].tasks[0];
    const done = setTaskStatus(plan, task.id, 'done');
    const result = changeGoal(done, { outcome: '能独立完成一份商业分析报告', level: 'some', weeklyHours: 10 });
    expect(result).not.toBeNull();
    const next = result!.plan;
    expect(next.outcome).toBe('能独立完成一份商业分析报告');
    expect(next.weeklyHours).toBe(10);
    const preserved = allTasks(next).find((entry) => entry.task.originKey === task.originKey);
    expect(preserved?.task.status).toBe('done');
    expect(preserved?.task.doneAt).toBe(done.stages[1].tasks[0].doneAt);
    expect(result!.revision.kind).toBe('goal');
  });

  it('rejects an empty goal', () => {
    expect(changeGoal(makePlan(), { outcome: '   ', level: 'zero', weeklyHours: 5 })).toBeNull();
  });

  it('keeps a skipped task by originKey', () => {
    const plan = makePlan();
    const task = plan.stages[1].tasks[0];
    const skipped = updateTask(setTaskStatus(plan, task.id, 'skipped'), task.id, {
      notes: '先放一放',
      actualMinutes: 25,
      actualSource: 'manual',
    });
    const source = findTask(skipped, task.id)!.task;
    const result = changeGoal(skipped, { outcome: '能独立完成一份商业分析报告', level: 'some', weeklyHours: 6 });
    const preserved = allTasks(result!.plan).find((entry) => entry.task.originKey === task.originKey);
    expect(preserved?.task.status).toBe('skipped');
    expect(preserved?.task.skippedAt).toBe(source.skippedAt);
    expect(preserved?.task.notes).toBe('先放一放');
    expect(preserved?.task.actualMinutes).toBe(25);
    expect(preserved?.task.actualSource).toBe('manual');
  });

  it('carries a handwritten task onto the stage with the same title', () => {
    const plan = makePlan();
    const stage = plan.stages[0];
    const withManual = addManualTask(plan, stage.id, '手写：整理本周错题', 1.5);
    const result = changeGoal(withManual, { outcome: '能独立完成一份商业分析报告', level: 'zero', weeklyHours: 8 });
    const home = result!.plan.stages.find((item) => item.title === stage.title);
    const carried = home?.tasks.find((task) => task.title === '手写：整理本周错题');
    expect(carried?.addedBy).toBe('user');
    expect(allTasks(result!.plan).filter((entry) => entry.task.title === '手写：整理本周错题')).toHaveLength(1);
  });

  it('keeps a completed task when an open task shares its title', () => {
    const plan = makePlan();
    const doneTask = plan.stages[1].tasks[0];
    const openTask = plan.stages[2].tasks[0];
    expect(openTask.id).not.toBe(doneTask.id);
    openTask.title = doneTask.title;
    const done = setTaskStatus(plan, doneTask.id, 'done');
    const result = changeGoal(done, { outcome: '能独立完成一份商业分析报告', level: 'some', weeklyHours: 10 });
    const matches = allTasks(result!.plan).filter((entry) => entry.task.originKey === doneTask.originKey || entry.task.title === doneTask.title);
    expect(matches.some((entry) => entry.task.status === 'done' && entry.task.originKey === doneTask.originKey)).toBe(true);
    const twin = allTasks(result!.plan).find((entry) => entry.task.originKey === openTask!.originKey);
    expect(twin?.task.status).toBe('todo');
    expect(twin?.task.notes).toBe('');
  });

  it('does not attach a split step’s completion onto the rebuilt original task', () => {
    const plan = makePlan();
    const task = plan.stages[1].tasks[0];
    task.hours = Math.max(task.hours, 2);
    const split = applyFeedback(plan, 'split_task', '', task.id);
    expect(split).not.toBeNull();
    const first = allTasks(split!.plan).find((entry) => entry.task.originKey === `${task.originKey}|part1`)!.task;
    first.title = task.title;
    const done = updateTask(setTaskStatus(split!.plan, first.id, 'done'), first.id, {
      notes: '第一步做完了',
      actualMinutes: 30,
      actualSource: 'manual',
    });
    const result = changeGoal(done, { outcome: '能独立完成一份商业分析报告', level: 'some', weeklyHours: 8 });
    const rebuilt = allTasks(result!.plan).find((entry) => entry.task.originKey === task.originKey);
    expect(rebuilt?.task.status).toBe('todo');
    expect(rebuilt?.task.notes).toBe('');
    expect(rebuilt?.task.actualMinutes).toBe(0);
    const wronglyDone = allTasks(result!.plan).filter((entry) => entry.task.notes === '第一步做完了' || entry.task.status === 'done');
    expect(wronglyDone).toHaveLength(0);
  });

  it('keeps notes and minutes on an open task matched by originKey', () => {
    const plan = makePlan();
    const task = plan.stages[1].tasks[0];
    const noted = updateTask(plan, task.id, { notes: '做到一半的草稿', actualMinutes: 40, actualSource: 'timer' });
    const result = changeGoal(noted, { outcome: '能独立完成一份商业分析报告', level: 'some', weeklyHours: 10 });
    const preserved = allTasks(result!.plan).find((entry) => entry.task.originKey === task.originKey);
    expect(preserved?.task.status).toBe('todo');
    expect(preserved?.task.notes).toBe('做到一半的草稿');
    expect(preserved?.task.actualMinutes).toBe(40);
    expect(preserved?.task.actualSource).toBe('timer');
  });
});

describe('review & manual tasks', () => {
  it('records a weekly review and applies the adjustment', () => {
    const plan = makePlan();
    const { plan: next, revision } = recordWeekReview(plan, {
      blockers: '调试卡住',
      win: '完成第一个练习',
      actualMinutes: 240,
      adjustment: 'less',
    });
    expect(next.weeklyHours).toBe(Math.max(2, Math.round(plan.weeklyHours * 0.75)));
    expect(revision.kind).toBe('manual');
    expect(revision.detail).toContain('调试卡住');
    expect(next).not.toBe(plan);
  });

  it('rebalances unfinished tasks so required work comes before optional', () => {
    const source = makePlan();
    const stage = source.stages[0];
    const todos = stage.tasks.filter((task) => task.status === 'todo');
    expect(todos.length).toBeGreaterThan(1);
    const optionalId = todos[0].id;
    const requiredId = todos[1].id;
    const doneCandidate = stage.tasks.find((task) => task.id !== optionalId && task.id !== requiredId);
    const marked = doneCandidate ? setTaskStatus(source, doneCandidate.id, 'done') : source;
    const plan = updateTask(marked, doneCandidate?.id || optionalId, doneCandidate ? { notes: '已完成笔记' } : {});
    const working = plan.stages[0];
    const optionalFirst = working.tasks.find((task) => task.id === optionalId)!;
    const requiredLater = working.tasks.find((task) => task.id === requiredId)!;
    optionalFirst.optional = true;
    requiredLater.optional = false;
    const optionalIndexBefore = working.tasks.findIndex((task) => task.id === optionalId);
    const requiredIndexBefore = working.tasks.findIndex((task) => task.id === requiredId);
    expect(optionalIndexBefore).toBeLessThan(requiredIndexBefore);
    const doneIndex = doneCandidate ? working.tasks.findIndex((task) => task.id === doneCandidate.id) : -1;
    const weeklyHours = plan.weeklyHours;
    const { plan: next, revision } = recordWeekReview(plan, {
      blockers: '',
      win: '',
      actualMinutes: 0,
      adjustment: 'rebalance',
    });
    expect(next.weeklyHours).toBe(weeklyHours);
    expect(revision.detail).toContain('必做优先');
    const nextTodos = next.stages[0].tasks.filter((task) => task.status === 'todo');
    const requiredIndex = nextTodos.findIndex((task) => task.id === requiredId);
    const optionalIndex = nextTodos.findIndex((task) => task.id === optionalId);
    expect(requiredIndex).toBeGreaterThanOrEqual(0);
    expect(optionalIndex).toBeGreaterThan(requiredIndex);
    if (doneCandidate) {
      const kept = findTask(next, doneCandidate.id)!.task;
      expect(kept.status).toBe('done');
      expect(kept.notes).toBe('已完成笔记');
      expect(kept.hours).toBe(findTask(plan, doneCandidate.id)!.task.hours);
      expect(next.stages[0].tasks.findIndex((task) => task.id === doneCandidate.id)).toBe(doneIndex);
    }
  });

  it('adds a manual task clamped to a reasonable size', () => {
    const plan = makePlan();
    const stage = plan.stages[0];
    const next = addManualTask(plan, stage.id, '写一页项目说明', 99);
    const added = next.stages[0].tasks.find((task) => task.title === '写一页项目说明');
    expect(added?.hours).toBe(12);
    expect(added?.addedBy).toBe('user');
    expect(next.taskCount).toBe(plan.taskCount + 1);
  });
});
