import { z } from 'zod';
import { clamp } from '../lib/escape';
import { makeId, taskOriginKey } from '../lib/hash';
import { refreshAnalysis } from '../domain/analyze';
import { taskText } from '../domain/catalog/build';
import { DOMAINS } from '../domain/catalog';
import { deriveSchedule, findTask, recalcPlan, resolvePack } from '../domain/plan';
import type { Analysis, Level, Plan, Task, TaskType } from '../domain/types';
import type { AnalysisDiffItem, AnalysisPatch, RouteDiffItem, RouteOp, RoutePatch } from './types';

const fieldKey = z.enum(['domain', 'level', 'outcome', 'deadline', 'weeklyHours', 'constraints', 'motivation', 'assumptions']);

const analysisPatchSchema = z.object({
  domain: z.object({
    key: z.string().max(40),
    subdomainKey: z.string().max(40).optional(),
    confidence: z.number().min(0).max(1).optional(),
    evidence: z.array(z.string().max(120)).max(4).optional(),
  }).optional(),
  level: z.object({
    key: z.enum(['zero', 'some', 'exp']),
    confidence: z.number().min(0).max(1).optional(),
    evidence: z.array(z.string().max(120)).max(4).optional(),
  }).optional(),
  outcome: z.object({
    key: z.string().max(40).optional(),
    text: z.string().max(200),
    successCriteria: z.array(z.string().max(160)).max(6).optional(),
    confidence: z.number().min(0).max(1).optional(),
    evidence: z.array(z.string().max(120)).max(4).optional(),
  }).optional(),
  deadline: z.object({
    weeks: z.number().min(0).max(104).nullable(),
    confidence: z.number().min(0).max(1).optional(),
    evidence: z.array(z.string().max(120)).max(4).optional(),
  }).optional(),
  weeklyHours: z.object({
    value: z.number().min(2).max(40),
    confidence: z.number().min(0).max(1).optional(),
    evidence: z.array(z.string().max(120)).max(4).optional(),
  }).optional(),
  constraints: z.array(z.string().max(120)).max(8).optional(),
  motivation: z.string().max(300).optional(),
  assumptions: z.array(z.string().max(240)).max(8).optional(),
}).strict();

function validEvidence(list: string[] | undefined, raw: string): string | undefined {
  if (!list || !list.length) return undefined;
  const normalized = raw.toLowerCase();
  return list.find((item) => item.trim().length >= 2 && normalized.includes(item.trim().toLowerCase()))?.trim();
}

export function parseAnalysisPatch(text: string, analysis: Analysis): { patch?: AnalysisPatch; error?: string } {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return { error: 'AI 返回的内容不是有效 JSON。' };
  }
  const result = analysisPatchSchema.safeParse(parsed);
  if (!result.success) return { error: 'AI 返回的结构不符合分析补丁格式。' };
  const patch = result.data as AnalysisPatch;
  if (patch.domain && !DOMAINS[patch.domain.key]) delete patch.domain;
  if (patch.domain?.subdomainKey) {
    const pack = DOMAINS[patch.domain.key];
    if (!pack.subdomains.some((sub) => sub.key === patch.domain?.subdomainKey)) delete patch.domain.subdomainKey;
  }
  if (patch.domain?.evidence) patch.domain.evidence = patch.domain.evidence.filter((item) => validEvidence([item], analysis.raw));
  if (patch.level?.evidence) patch.level.evidence = patch.level.evidence.filter((item) => validEvidence([item], analysis.raw));
  if (patch.outcome?.evidence) patch.outcome.evidence = patch.outcome.evidence.filter((item) => validEvidence([item], analysis.raw));
  if (patch.deadline?.evidence) patch.deadline.evidence = patch.deadline.evidence.filter((item) => validEvidence([item], analysis.raw));
  if (patch.weeklyHours?.evidence) patch.weeklyHours.evidence = patch.weeklyHours.evidence.filter((item) => validEvidence([item], analysis.raw));
  return { patch };
}

function fieldLabel(field: AnalysisDiffItem['field']): string {
  return {
    domain: '目标领域',
    level: '当前水平',
    outcome: '期望结果',
    deadline: '截止时间',
    weeklyHours: '每周投入',
    constraints: '限制条件',
    motivation: '学习动机',
    assumptions: '默认假设',
  }[field];
}

export function diffAnalysis(analysis: Analysis, patch: AnalysisPatch): AnalysisDiffItem[] {
  const items: AnalysisDiffItem[] = [];
  if (patch.domain) {
    const pack = DOMAINS[patch.domain.key];
    const sub = pack?.subdomains.find((item) => item.key === patch.domain?.subdomainKey);
    const label = `${pack?.label || patch.domain.key}${sub ? ` · ${sub.label}` : ''}`;
    items.push({
      id: 'domain',
      field: 'domain',
      label: fieldLabel('domain'),
      before: analysis.domain.value.label,
      after: label,
      confidence: patch.domain.confidence,
      evidence: patch.domain.evidence?.[0],
      accepted: true,
    });
  }
  if (patch.level) {
    const labels: Record<Level, string> = { zero: '零基础', some: '了解一些', exp: '有实践经验' };
    items.push({
      id: 'level',
      field: 'level',
      label: fieldLabel('level'),
      before: labels[analysis.level.value],
      after: labels[patch.level.key],
      confidence: patch.level.confidence,
      evidence: patch.level.evidence?.[0],
      accepted: true,
    });
  }
  if (patch.outcome) {
    items.push({
      id: 'outcome',
      field: 'outcome',
      label: fieldLabel('outcome'),
      before: analysis.outcome.value.text,
      after: patch.outcome.text,
      confidence: patch.outcome.confidence,
      evidence: patch.outcome.evidence?.[0],
      accepted: true,
    });
  }
  if (patch.deadline) {
    items.push({
      id: 'deadline',
      field: 'deadline',
      label: fieldLabel('deadline'),
      before: analysis.deadline.value.weeks ? `${analysis.deadline.value.weeks} 周` : '未设定',
      after: patch.deadline.weeks ? `${patch.deadline.weeks} 周` : '不设截止',
      confidence: patch.deadline.confidence,
      evidence: patch.deadline.evidence?.[0],
      accepted: true,
    });
  }
  if (patch.weeklyHours) {
    items.push({
      id: 'weeklyHours',
      field: 'weeklyHours',
      label: fieldLabel('weeklyHours'),
      before: `${analysis.weeklyHours.value} 小时/周`,
      after: `${patch.weeklyHours.value} 小时/周`,
      confidence: patch.weeklyHours.confidence,
      accepted: true,
    });
  }
  if (patch.constraints?.length) {
    items.push({
      id: 'constraints',
      field: 'constraints',
      label: fieldLabel('constraints'),
      before: analysis.constraints.join('；') || '未记录',
      after: patch.constraints.join('；'),
      accepted: true,
    });
  }
  if (patch.motivation) {
    items.push({
      id: 'motivation',
      field: 'motivation',
      label: fieldLabel('motivation'),
      before: analysis.motivation || '未记录',
      after: patch.motivation,
      accepted: true,
    });
  }
  if (patch.assumptions?.length) {
    items.push({
      id: 'assumptions',
      field: 'assumptions',
      label: fieldLabel('assumptions'),
      before: analysis.assumptions.join('；') || '无',
      after: patch.assumptions.join('；'),
      accepted: true,
    });
  }
  return items;
}

export function applyAnalysisPatch(
  analysis: Analysis,
  patch: AnalysisPatch,
  acceptedIds: string[],
): Analysis {
  const next: Analysis = structuredClone(analysis);
  const accepted = new Set(acceptedIds);

  if (patch.domain && accepted.has('domain') && DOMAINS[patch.domain.key]) {
    const pack = DOMAINS[patch.domain.key];
    const sub = pack.subdomains.find((item) => item.key === patch.domain?.subdomainKey);
    next.domain = {
      value: {
        key: pack.key,
        subdomainKey: sub?.key,
        label: sub ? `${pack.label} · ${sub.label}` : pack.label,
        mark: pack.mark,
      },
      confidence: clamp(patch.domain.confidence ?? 0.85, 0.5, 1),
      source: 'ai',
      evidence: patch.domain.evidence?.[0],
    };
    next.assumptions = next.assumptions.filter((item) => !item.includes('目标领域尚未确认'));
  }

  if (patch.level && accepted.has('level')) {
    next.level = {
      value: patch.level.key,
      confidence: clamp(patch.level.confidence ?? 0.85, 0.5, 1),
      source: 'ai',
      evidence: patch.level.evidence?.[0],
    };
  }

  if (patch.outcome && accepted.has('outcome')) {
    const key = patch.outcome.key || next.outcome.value.key || 'build';
    next.outcome = {
      value: {
        key,
        text: patch.outcome.text.slice(0, 200),
        successCriteria: (patch.outcome.successCriteria?.length ? patch.outcome.successCriteria : next.outcome.value.successCriteria)
          .slice(0, 6)
          .map((item) => item.slice(0, 160)),
      },
      confidence: clamp(patch.outcome.confidence ?? 0.85, 0.5, 1),
      source: 'ai',
      evidence: patch.outcome.evidence?.[0],
    };
  }

  if (patch.deadline && accepted.has('deadline')) {
    next.deadline = {
      value: {
        weeks: patch.deadline.weeks === null ? null : clamp(patch.deadline.weeks, 1, 104),
        date: null,
      },
      confidence: clamp(patch.deadline.confidence ?? 0.8, 0.5, 1),
      source: 'ai',
      evidence: patch.deadline.evidence?.[0],
    };
  }

  if (patch.weeklyHours && accepted.has('weeklyHours')) {
    next.weeklyHours = {
      value: clamp(patch.weeklyHours.value, 2, 40),
      confidence: clamp(patch.weeklyHours.confidence ?? 0.85, 0.5, 1),
      source: 'ai',
      evidence: patch.weeklyHours.evidence?.[0],
    };
  }

  if (patch.constraints?.length && accepted.has('constraints')) {
    next.constraints = patch.constraints.slice(0, 8).map((item) => item.slice(0, 120));
  }
  if (patch.motivation && accepted.has('motivation')) {
    next.motivation = patch.motivation.slice(0, 300);
  }
  if (patch.assumptions?.length && accepted.has('assumptions')) {
    next.assumptions = patch.assumptions.slice(0, 8).map((item) => item.slice(0, 240));
  }

  next.engine = 'rule+ai';
  return refreshAnalysis(next);
}

const addTaskSchema = z.object({
  op: z.literal('add_task'),
  stageId: z.string().max(120),
  title: z.string().min(2).max(80),
  type: z.enum(['read', 'practice', 'project', 'review', 'assess']).optional(),
  hours: z.number().min(0.5).max(12),
  detail: z.string().max(240).optional(),
  output: z.string().max(120).optional(),
  acceptance: z.string().max(120).optional(),
}).strict();

const updateTaskSchema = z.object({
  op: z.literal('update_task'),
  taskId: z.string().max(120),
  title: z.string().min(2).max(80).optional(),
  detail: z.string().max(240).optional(),
  output: z.string().max(120).optional(),
  acceptance: z.string().max(120).optional(),
  hours: z.number().min(0.5).max(12).optional(),
}).strict();

const removeTaskSchema = z.object({ op: z.literal('remove_task'), taskId: z.string().max(120) }).strict();
const reorderSchema = z.object({
  op: z.literal('reorder_tasks'),
  stageId: z.string().max(120),
  taskIds: z.array(z.string().max(120)).min(1).max(20),
}).strict();
const splitSchema = z.object({
  op: z.literal('split_task'),
  taskId: z.string().max(120),
  into: z.array(z.object({ title: z.string().min(2).max(80), hours: z.number().min(0.5).max(12) })).min(2).max(3),
}).strict();
const focusSchema = z.object({
  op: z.literal('set_stage_focus'),
  stageId: z.string().max(120),
  objective: z.string().max(300).optional(),
  deliverable: z.string().max(240).optional(),
}).strict();

const opSchema = z.discriminatedUnion('op', [
  addTaskSchema,
  updateTaskSchema,
  removeTaskSchema,
  reorderSchema,
  splitSchema,
  focusSchema,
]);

export function parseRoutePatch(text: string, plan: Plan): { patch?: RoutePatch; error?: string; invalidOps?: number } {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return { error: 'AI 返回的内容不是有效 JSON。' };
  }
  if (!parsed || typeof parsed !== 'object') return { error: 'AI 返回的不是 JSON 对象。' };
  const envelope = parsed as { summary?: unknown; ops?: unknown };
  const summary = typeof envelope.summary === 'string' ? envelope.summary.slice(0, 300) : 'AI 路线优化';
  if (!Array.isArray(envelope.ops)) return { error: 'AI 返回的路线补丁缺少 ops 数组。' };
  const stageIds = new Set(plan.stages.map((stage) => stage.id));
  const taskIds = new Set(plan.stages.flatMap((stage) => stage.tasks.map((task) => task.id)));
  const ops: RouteOp[] = [];
  let invalidOps = 0;
  envelope.ops.slice(0, 20).forEach((raw) => {
    const result = opSchema.safeParse(raw);
    if (!result.success) {
      invalidOps += 1;
      return;
    }
    const op = result.data as RouteOp;
    if (op.op === 'add_task' && !stageIds.has(op.stageId)) { invalidOps += 1; return; }
    if (op.op === 'set_stage_focus' && !stageIds.has(op.stageId)) { invalidOps += 1; return; }
    if (op.op === 'reorder_tasks') {
      if (!stageIds.has(op.stageId) || !op.taskIds.every((id) => taskIds.has(id))) { invalidOps += 1; return; }
    }
    if ((op.op === 'update_task' || op.op === 'remove_task' || op.op === 'split_task') && !taskIds.has(op.taskId)) {
      invalidOps += 1;
      return;
    }
    const entry = op.op === 'update_task' || op.op === 'remove_task' || op.op === 'split_task' ? findTask(plan, op.taskId) : null;
    if (entry?.task.status === 'done' && op.op === 'remove_task') { invalidOps += 1; return; }
    ops.push(op);
  });
  return { patch: { summary, ops }, invalidOps };
}

function routeOpLabel(op: RouteOp, plan: Plan): { label: string; detail: string; valid: boolean } {
  if (op.op === 'add_task') {
    const stage = plan.stages.find((item) => item.id === op.stageId);
    return { label: `新增任务 · ${stage?.title || op.stageId}`, detail: `${op.title}（${op.hours}h）`, valid: true };
  }
  if (op.op === 'update_task') {
    const entry = findTask(plan, op.taskId);
    return { label: '修改任务', detail: `${entry?.task.title || op.taskId}${op.title ? ` → ${op.title}` : ''}`, valid: Boolean(entry) };
  }
  if (op.op === 'remove_task') {
    const entry = findTask(plan, op.taskId);
    return { label: '移除任务', detail: entry?.task.title || op.taskId, valid: Boolean(entry && entry.task.status !== 'done') };
  }
  if (op.op === 'reorder_tasks') {
    const stage = plan.stages.find((item) => item.id === op.stageId);
    return { label: `重排任务 · ${stage?.title || op.stageId}`, detail: `${op.taskIds.length} 个任务调整顺序`, valid: Boolean(stage) };
  }
  if (op.op === 'split_task') {
    const entry = findTask(plan, op.taskId);
    return { label: '拆分任务', detail: `${entry?.task.title || op.taskId} → ${op.into.map((item) => item.title).join(' / ')}`, valid: Boolean(entry && entry.task.status !== 'done') };
  }
  return { label: '调整阶段重点', detail: op.objective || op.deliverable || '更新阶段目标', valid: true };
}

export function diffRoute(plan: Plan, patch: RoutePatch): RouteDiffItem[] {
  return patch.ops.map((op, index) => {
    const info = routeOpLabel(op, plan);
    return {
      index,
      label: info.label,
      detail: info.detail,
      valid: info.valid,
      accepted: info.valid,
    };
  });
}

export function applyRoutePatch(plan: Plan, patch: RoutePatch, acceptedIndices: number[]): { plan: Plan; applied: number } {
  const next: Plan = structuredClone(plan);
  const accepted = new Set(acceptedIndices);
  let applied = 0;

  patch.ops.forEach((op, index) => {
    if (!accepted.has(index)) return;
    if (op.op === 'add_task') {
      const stage = next.stages.find((item) => item.id === op.stageId);
      if (!stage) return;
      const type = (op.type || 'practice') as TaskType;
      const text = taskText(type, op.title);
      const originKey = taskOriginKey(next.analysis.domain.value.key || 'custom', stage.title, op.title);
      const task: Task = {
        id: `t-${makeId('ai', originKey + index + Date.now())}`,
        originKey,
        title: op.title.slice(0, 80),
        type,
        detail: (op.detail || text.detail).slice(0, 240),
        output: (op.output || text.output).slice(0, 120),
        acceptance: (op.acceptance || text.acceptance).slice(0, 120),
        hours: clamp(op.hours, 0.5, 12),
        optional: false,
        status: 'todo',
        doneAt: null,
        skippedAt: null,
        actualMinutes: 0,
        actualSource: 'estimate',
        notes: '',
        plannedWeek: 0,
        levelTags: ['zero', 'some', 'exp'],
        addedBy: 'ai',
      };
      stage.tasks.push(task);
      applied += 1;
      return;
    }
    if (op.op === 'update_task') {
      const entry = findTask(next, op.taskId);
      if (!entry) return;
      const task = entry.task;
      if (task.status !== 'done') {
        if (op.title) task.title = op.title.slice(0, 80);
        if (op.hours) task.hours = clamp(op.hours, 0.5, 12);
      }
      if (op.detail) task.detail = op.detail.slice(0, 240);
      if (op.output) task.output = op.output.slice(0, 120);
      if (op.acceptance) task.acceptance = op.acceptance.slice(0, 120);
      applied += 1;
      return;
    }
    if (op.op === 'remove_task') {
      const entry = findTask(next, op.taskId);
      if (!entry || entry.task.status === 'done') return;
      entry.stage.tasks = entry.stage.tasks.filter((task) => task.id !== op.taskId);
      applied += 1;
      return;
    }
    if (op.op === 'reorder_tasks') {
      const stage = next.stages.find((item) => item.id === op.stageId);
      if (!stage) return;
      const byId = new Map(stage.tasks.map((task) => [task.id, task]));
      const ordered = op.taskIds.map((id) => byId.get(id)).filter(Boolean) as Task[];
      const rest = stage.tasks.filter((task) => !op.taskIds.includes(task.id));
      stage.tasks = [...ordered, ...rest];
      applied += 1;
      return;
    }
    if (op.op === 'split_task') {
      const entry = findTask(next, op.taskId);
      if (!entry || entry.task.status === 'done') return;
      const stage = entry.stage;
      const index = stage.tasks.findIndex((task) => task.id === op.taskId);
      const originalKey = entry.task.originKey;
      const total = op.into.reduce((sum, item) => sum + item.hours, 0);
      const created = op.into.map((item, partIndex) => ({
        ...structuredClone(entry.task),
        id: `t-${makeId('ai-split', originalKey + partIndex + Date.now())}`,
        originKey: `${originalKey}|ai-part-${partIndex}`,
        title: item.title.slice(0, 80),
        hours: clamp(item.hours, 0.5, 12),
        status: 'todo' as const,
        doneAt: null,
        skippedAt: null,
        actualMinutes: 0,
        notes: '',
        addedBy: 'ai' as const,
      }));
      if (total > 24) return;
      stage.tasks.splice(index, 1, ...created);
      applied += 1;
      return;
    }
    if (op.op === 'set_stage_focus') {
      const stage = next.stages.find((item) => item.id === op.stageId);
      if (!stage) return;
      if (op.objective) stage.objective = op.objective.slice(0, 300);
      if (op.deliverable) stage.deliverable = op.deliverable.slice(0, 240);
      applied += 1;
    }
  });

  deriveSchedule(next, new Date().toISOString().slice(0, 10));
  recalcPlan(next);
  return { plan: next, applied };
}
