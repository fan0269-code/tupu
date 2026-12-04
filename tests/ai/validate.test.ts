import { describe, expect, it } from 'vitest';
import { analyzeIdea } from '../../src/domain/analyze';
import { buildPlan, findTask } from '../../src/domain/plan';
import { setTaskStatus } from '../../src/domain/feedback';
import {
  applyAnalysisPatch,
  applyRoutePatch,
  diffAnalysis,
  diffRoute,
  parseAnalysisPatch,
  parseRoutePatch,
} from '../../src/ai/validate';
import type { Plan } from '../../src/domain/types';

const IDEA = '我想在三个月内从零学会 Python，做出一个能展示的数据分析小作品，每周能投入 8 小时';

function makePlan(): Plan {
  const analysis = analyzeIdea(IDEA, { weeklyHours: 8, weeklyTouched: true });
  const plan = buildPlan(analysis, { startDate: '2026-01-05', createdAt: '2026-01-01T00:00:00.000Z' });
  if (!plan) throw new Error('plan was not built');
  return plan;
}

describe('parseAnalysisPatch – 结构校验', () => {
  it('rejects invalid JSON and unknown top-level keys', () => {
    const plan = makePlan();
    expect(parseAnalysisPatch('{nope', plan.analysis).error).toContain('JSON');
    expect(parseAnalysisPatch(JSON.stringify({ outcome: { text: '新目标' }, evil: true }), plan.analysis).error).toBeTruthy();
  });

  it('drops an unknown domain but keeps the rest of the patch', () => {
    const plan = makePlan();
    const result = parseAnalysisPatch(
      JSON.stringify({ domain: { key: 'not-a-domain' }, outcome: { text: '能独立完成一份分析报告' } }),
      plan.analysis,
    );
    expect(result.error).toBeUndefined();
    expect(result.patch?.domain).toBeUndefined();
    expect(result.patch?.outcome?.text).toBe('能独立完成一份分析报告');
  });

  it('keeps only evidence that literally appears in the idea', () => {
    const plan = makePlan();
    const result = parseAnalysisPatch(
      JSON.stringify({
        outcome: { text: '新目标', evidence: ['三个月内', '编造出来的证据'] },
        level: { key: 'some', evidence: ['从零'] },
      }),
      plan.analysis,
    );
    expect(result.patch?.outcome?.evidence).toEqual(['三个月内']);
    expect(result.patch?.level?.evidence).toEqual(['从零']);
  });

  it('applies only accepted ids and normalises nullable fields', () => {
    const plan = makePlan();
    const { patch } = parseAnalysisPatch(
      JSON.stringify({
        domain: { key: 'code', subdomainKey: 'web', confidence: 0.9 },
        outcome: { text: '能上线一个自己的网页作品', confidence: 0.88 },
        weeklyHours: { value: 30 },
        deadline: { weeks: null },
      }),
      plan.analysis,
    );
    const next = applyAnalysisPatch(plan.analysis, patch!, ['outcome', 'weeklyHours', 'deadline']);
    expect(next.domain.value.key).toBe(plan.analysis.domain.value.key);
    expect(next.outcome.value.text).toBe('能上线一个自己的网页作品');
    expect(next.outcome.source).toBe('ai');
    expect(next.weeklyHours.value).toBe(30);
    expect(next.deadline.value.weeks).toBeNull();
    expect(next.engine).toBe('rule+ai');
  });

  it('applies an accepted domain with its subdomain label', () => {
    const plan = makePlan();
    const { patch } = parseAnalysisPatch(
      JSON.stringify({ domain: { key: 'code', subdomainKey: 'web', confidence: 0.92 } }),
      plan.analysis,
    );
    const next = applyAnalysisPatch(plan.analysis, patch!, ['domain']);
    expect(next.domain.value.key).toBe('code');
    expect(next.domain.value.subdomainKey).toBe('web');
    expect(next.domain.value.label).toContain('前端');
    expect(next.domain.source).toBe('ai');
  });

  it('builds a human-readable diff for the dialog', () => {
    const plan = makePlan();
    const { patch } = parseAnalysisPatch(
      JSON.stringify({ outcome: { text: '新目标', confidence: 0.8 }, level: { key: 'some' } }),
      plan.analysis,
    );
    const diff = diffAnalysis(plan.analysis, patch!);
    expect(diff.map((item) => item.id)).toEqual(['level', 'outcome']);
    expect(diff[1].after).toBe('新目标');
    expect(diff.every((item) => item.accepted)).toBe(true);
  });
});

describe('parseRoutePatch – 操作白名单与引用校验', () => {
  it('rejects invalid JSON and a missing ops array', () => {
    const plan = makePlan();
    expect(parseRoutePatch('nope', plan).error).toContain('JSON');
    expect(parseRoutePatch(JSON.stringify({ summary: 'x' }), plan).error).toContain('ops');
  });

  it('drops unknown operations and unknown ids', () => {
    const plan = makePlan();
    const result = parseRoutePatch(
      JSON.stringify({
        summary: 'x',
        ops: [
          { op: 'delete_everything' },
          { op: 'add_task', stageId: 'missing-stage', title: '新任务', hours: 2 },
          { op: 'update_task', taskId: 'missing-task', acceptance: 'x' },
          { op: 'reorder_tasks', stageId: plan.stages[0].id, taskIds: ['missing-task'] },
        ],
      }),
      plan,
    );
    expect(result.patch?.ops).toEqual([]);
    expect(result.invalidOps).toBe(4);
  });

  it('refuses to remove a completed task', () => {
    const plan = makePlan();
    const task = plan.stages[0].tasks[0];
    const done = setTaskStatus(plan, task.id, 'done');
    const result = parseRoutePatch(
      JSON.stringify({ summary: 'x', ops: [{ op: 'remove_task', taskId: task.id }] }),
      done,
    );
    expect(result.patch?.ops).toEqual([]);
    expect(result.invalidOps).toBe(1);
  });

  it('caps a route patch at twenty operations', () => {
    const plan = makePlan();
    const ops = Array.from({ length: 25 }, (_, index) => ({
      op: 'add_task',
      stageId: plan.stages[0].id,
      title: `补充任务 ${index + 1}`,
      hours: 1,
    }));
    const result = parseRoutePatch(JSON.stringify({ summary: 'x', ops }), plan);
    expect(result.patch?.ops).toHaveLength(20);
    expect(result.invalidOps).toBe(0);
  });

  it('labels each operation for the diff dialog', () => {
    const plan = makePlan();
    const result = parseRoutePatch(
      JSON.stringify({
        summary: '优化',
        ops: [
          { op: 'add_task', stageId: plan.stages[0].id, title: '整理排错清单', hours: 1.5 },
          { op: 'update_task', taskId: plan.stages[0].tasks[0].id, acceptance: '留下一次证据' },
        ],
      }),
      plan,
    );
    const diff = diffRoute(plan, result.patch!);
    expect(diff).toHaveLength(2);
    expect(diff[0].label).toContain('新增任务');
    expect(diff.every((item) => item.valid && item.accepted)).toBe(true);
  });
});

describe('applyRoutePatch – 应用与不变量', () => {
  it('adds an AI task with generated id and metadata', () => {
    const plan = makePlan();
    const stage = plan.stages[0];
    const { patch } = parseRoutePatch(
      JSON.stringify({
        summary: 'x',
        ops: [{ op: 'add_task', stageId: stage.id, title: '整理一份本阶段排错清单', hours: 1.5 }],
      }),
      plan,
    );
    const result = applyRoutePatch(plan, patch!, [0]);
    expect(result.applied).toBe(1);
    expect(result.plan.taskCount).toBe(plan.taskCount + 1);
    const added = findTask(result.plan, result.plan.stages[0].tasks.at(-1)!.id)!.task;
    expect(added.title).toBe('整理一份本阶段排错清单');
    expect(added.addedBy).toBe('ai');
    expect(added.type).toBe('practice');
    expect(added.id).not.toBe('');
    expect(added.originKey).toContain('|');
  });

  it('updates acceptance on a done task but never rewrites its title or hours', () => {
    const plan = makePlan();
    const task = plan.stages[0].tasks[0];
    const done = setTaskStatus(plan, task.id, 'done');
    const { patch } = parseRoutePatch(
      JSON.stringify({
        summary: 'x',
        ops: [{ op: 'update_task', taskId: task.id, title: '被改掉的标题', hours: 9, acceptance: '补充一次证据' }],
      }),
      done,
    );
    const result = applyRoutePatch(done, patch!, [0]);
    const updated = findTask(result.plan, task.id)!.task;
    expect(updated.title).toBe(task.title);
    expect(updated.hours).toBe(task.hours);
    expect(updated.acceptance).toBe('补充一次证据');
    expect(updated.status).toBe('done');
  });

  it('reorders the named tasks to the front and keeps the rest', () => {
    const plan = makePlan();
    const stage = plan.stages[0];
    const ids = stage.tasks.map((task) => task.id);
    const reordered = [ids[2], ids[0], ids[1]];
    const { patch } = parseRoutePatch(
      JSON.stringify({ summary: 'x', ops: [{ op: 'reorder_tasks', stageId: stage.id, taskIds: reordered }] }),
      plan,
    );
    const result = applyRoutePatch(plan, patch!, [0]);
    const nextIds = result.plan.stages[0].tasks.map((task) => task.id);
    expect(nextIds.slice(0, 3)).toEqual(reordered);
    expect(nextIds).toHaveLength(ids.length);
  });

  it('splits a task into the requested parts without losing its origin', () => {
    const plan = makePlan();
    const task = plan.stages[0].tasks.find((item) => item.status === 'todo')!;
    const { patch } = parseRoutePatch(
      JSON.stringify({
        summary: 'x',
        ops: [{ op: 'split_task', taskId: task.id, into: [{ title: '拆出的第一步', hours: 1 }, { title: '拆出的第二步', hours: 1 }] }],
      }),
      plan,
    );
    const result = applyRoutePatch(plan, patch!, [0]);
    const parts = result.plan.stages[0].tasks.filter((item) => item.originKey.startsWith(task.originKey));
    expect(parts).toHaveLength(2);
    expect(parts.map((item) => item.title)).toEqual(['拆出的第一步', '拆出的第二步']);
    expect(result.plan.taskCount).toBe(plan.taskCount + 1);
  });

  it('rejects a split that inflates total hours beyond 24', () => {
    const plan = makePlan();
    const task = plan.stages[0].tasks.find((item) => item.status === 'todo')!;
    const { patch } = parseRoutePatch(
      JSON.stringify({
        summary: 'x',
        ops: [{
          op: 'split_task',
          taskId: task.id,
          into: [
            { title: '第一部分', hours: 12 },
            { title: '第二部分', hours: 12 },
            { title: '第三部分', hours: 12 },
          ],
        }],
      }),
      plan,
    );
    const result = applyRoutePatch(plan, patch!, [0]);
    expect(result.applied).toBe(0);
    expect(result.plan.taskCount).toBe(plan.taskCount);
  });

  it('removes an open task and updates stage focus', () => {
    const plan = makePlan();
    const stage = plan.stages[1];
    const task = stage.tasks[0];
    const { patch } = parseRoutePatch(
      JSON.stringify({
        summary: 'x',
        ops: [
          { op: 'remove_task', taskId: task.id },
          { op: 'set_stage_focus', stageId: stage.id, objective: '本阶段只做一件事：跑通完整分析。' },
        ],
      }),
      plan,
    );
    const result = applyRoutePatch(plan, patch!, [0, 1]);
    expect(result.applied).toBe(2);
    expect(findTask(result.plan, task.id)).toBeNull();
    expect(result.plan.stages[1].objective).toBe('本阶段只做一件事：跑通完整分析。');
  });
});
