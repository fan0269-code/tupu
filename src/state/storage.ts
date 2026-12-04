import { slug } from '../lib/hash';
import { autoRubric } from '../domain/catalog/build';
import { genericOutcomeForKey } from '../domain/outcome';
import { recalcPlan } from '../domain/plan';
import { aiSettingsSchema, persistedSchema } from '../domain/schema';
import type { AiSettings, Analysis, Level, PersistedData, Plan, Revision, Stage, Task, TaskType } from '../domain/types';
import { idbAvailable, idbClear, idbLoad, idbSave } from './idb';

export const STORAGE_KEY = 'tupu.route.v2';
export const LEGACY_KEY = 'tupu.learning.route.v1';
export const BACKUP_KEY = 'tupu.backup.v2';
export const THEME_KEY = 'tupu.theme.v1';
export const AI_KEY = 'tupu.ai.v1';

export type LoadResult = {
  data: PersistedData;
  /** 快照自身的保存时间。hydrate 必须用它比较，不能在 store 里重新写成 null。 */
  savedAt: string | null;
  migrated: boolean;
  error?: string;
  storageBlocked?: boolean;
};

export function emptyData(): PersistedData {
  return {
    schemaVersion: 2,
    plan: null,
    reviews: [],
    revisions: [],
    preferences: { theme: 'system', lastTab: 'today', openStageIds: [] },
    savedAt: null,
  };
}

function read(storage: Storage, key: string): string | null {
  try {
    return storage.getItem(key);
  } catch {
    return null;
  }
}

function write(storage: Storage, key: string, value: string): boolean {
  try {
    storage.setItem(key, value);
    return true;
  } catch {
    return false;
  }
}

function remove(storage: Storage, key: string): void {
  try {
    storage.removeItem(key);
  } catch {
    // ignore
  }
}

function storageAvailable(): boolean {
  try {
    const probe = '__tupu_probe__';
    window.localStorage.setItem(probe, '1');
    window.localStorage.removeItem(probe);
    return true;
  } catch {
    return false;
  }
}

const V1_TYPES: Record<string, TaskType> = {
  学习: 'read',
  实践: 'practice',
  项目: 'project',
  复盘: 'review',
  诊断: 'assess',
  评估: 'assess',
  规划: 'review',
  挑战: 'practice',
};

type V1Task = {
  id?: string;
  title: string;
  type?: string;
  hours: number;
  done?: boolean;
  doneAt?: string | null;
  addedBy?: string;
};

type V1Stage = {
  id?: string;
  index?: number;
  title: string;
  tagline?: string;
  summary?: string;
  goal?: string;
  tasks: V1Task[];
  mastery?: string[];
  hours?: number;
  weeks?: number;
};

type V1Plan = {
  id?: string;
  idea?: string;
  headline?: string;
  outcome?: string;
  domainKey?: string;
  domainLabel?: string;
  levelKey?: Level;
  levelLabel?: string;
  weeklyHours?: number;
  stages: V1Stage[];
  startDate?: string;
  createdAt?: string;
  updatedAt?: string;
  totalWeeks?: number;
  totalHours?: number;
  taskCount?: number;
  profile?: Record<string, unknown>;
};

function stripTaskTitle(title: string): string {
  const strip = /^(配置|用|写|完成|做|理解|掌握|整理|建立|为|让|把|调用|部署|补上|画出|接入|实现|选择|列出|拆解|记录|设计|搭建|安装|熟悉|练习|复盘|发布|收集|制作|拍摄|分析|对比|制定|跑通|读|看|学)/;
  return title.replace(strip, '').replace(/[，。].*$/, '').slice(0, 18);
}

export function migrateV1(raw: string): PersistedData | null {
  let parsed: { plan?: V1Plan; revisions?: { id?: string; title?: string; detail?: string; date?: string }[]; savedAt?: string };
  try {
    parsed = JSON.parse(raw);
  } catch {
    return null;
  }
  const old = parsed.plan;
  if (!old || !Array.isArray(old.stages) || !old.stages.length) return null;
  const profile = (old.profile || {}) as Record<string, unknown>;
  const domainKey = String(old.domainKey || profile.domainKey || 'custom');
  const domainLabel = String(old.domainLabel || profile.domainLabel || '学习方向');
  const level = (old.levelKey || profile.levelKey || 'zero') as Level;
  const weeklyHours = Math.max(2, Math.min(40, Number(old.weeklyHours || profile.weeklyHours || 5)));
  const startDate = String(old.startDate || new Date().toISOString().slice(0, 10));
  const outcomeText = String(old.outcome || profile.outcome || '完成一个可展示的成果');
  const outcomeKey = String(profile.outcomeKey || 'build');
  const outcome = genericOutcomeForKey(outcomeKey, domainLabel, outcomeText);
  const analysis: Analysis = {
    id: `a-${slug(outcomeText + startDate)}`,
    raw: String(old.idea || profile.raw || outcomeText),
    intent: String(profile.intent || '系统学习'),
    domain: {
      value: { key: domainKey, label: domainLabel, mark: String(profile.domainMark || 'FIELD') },
      confidence: 0.8,
      source: 'legacy',
      evidence: domainLabel,
    },
    level: {
      value: level,
      confidence: 0.8,
      source: 'legacy',
      evidence: String(old.levelLabel || level),
    },
    outcome: {
      value: outcome,
      confidence: 0.8,
      source: 'legacy',
      evidence: outcomeText,
    },
    deadline: { value: { weeks: null, date: null }, confidence: 0.3, source: 'assumption', evidence: 'v1 迁移' },
    weeklyHours: { value: weeklyHours, confidence: 1, source: 'user', evidence: 'v1 迁移' },
    constraints: [],
    motivation: '',
    assumptions: Array.isArray(profile.assumptions) ? (profile.assumptions as string[]).slice(0, 8) : [],
    clarifyAnswers: {},
    engine: 'rule',
    needsClarify: false,
  };

  let weekCursor = 1;
  const stages: Stage[] = old.stages.map((stage, stageIndex) => {
    const stageTitle = String(stage.title || `阶段 ${stageIndex + 1}`);
    const tasks: Task[] = (stage.tasks || []).map((task) => {
      const title = String(task.title || '未命名任务');
      const originKey = `${domainKey}|${slug(stageTitle)}|${slug(title)}`;
      const hours = Math.max(0.5, Number(task.hours) || 1);
      const type = V1_TYPES[String(task.type || '')] || 'practice';
      return {
        id: `t-${slug(originKey)}`,
        originKey,
        title,
        type,
        detail: '由 v1 路线迁移而来。补上怎么做、产出与验收标准，会更容易执行。',
        output: type === 'project' ? '一个可展示的成果' : '一份可检查的记录',
        acceptance: '完成标题描述的动作，并留下可复查的证据。',
        hours,
        optional: false,
        status: task.done ? 'done' : 'todo',
        doneAt: task.done ? String(task.doneAt || new Date().toISOString()) : null,
        skippedAt: null,
        actualMinutes: task.done ? Math.round(hours * 60) : 0,
        actualSource: 'estimate',
        notes: '',
        plannedWeek: 0,
        levelTags: ['zero', 'some', 'exp'],
        addedBy: 'template',
      };
    });
    let stageHours = 0;
    tasks.forEach((task) => {
      stageHours += task.hours;
      task.plannedWeek = Math.min(Math.max(1, weekCursor + Math.floor(stageHours / weeklyHours)), weekCursor + Math.max(0, (stage.weeks || 1) - 1));
    });
    const weeks = Math.max(1, Number(stage.weeks) || 1);
    weekCursor += weeks;
    const mastery = Array.isArray(stage.mastery) && stage.mastery.length
      ? stage.mastery.map(String)
      : ['能解释本阶段的关键方法', '能独立完成一次练习', '能根据反馈改进'];
    const goal = String(stage.goal || stage.summary || `完成${stageTitle}的阶段目标`);
    return {
      id: stage.id || `s-${stageIndex + 1}-${slug(stageTitle)}`,
      index: stageIndex + 1,
      title: stageTitle,
      tagline: String(stage.tagline || ''),
      objective: goal,
      why: String(stage.summary || goal),
      concepts: tasks.slice(0, 3).map((task) => stripTaskTitle(task.title)),
      tasks,
      deliverable: goal,
      rubric: autoRubric(mastery, domainLabel),
      checkpoint: {
        prompt: `能否完成「${goal}」？`,
        evidenceHint: '用作品、笔记或一次口头讲解作为证据。',
      },
      hours: Math.round(stageHours * 10) / 10,
      weeks,
    };
  });

  const plan: Plan = {
    schemaVersion: 2,
    id: String(old.id || `p-${slug(outcomeText + startDate)}`),
    analysis,
    headline: String(old.headline || outcomeText),
    outcome: outcomeText,
    startDate,
    deadline: null,
    weeklyHours,
    stages,
    totalHours: 0,
    totalWeeks: 0,
    taskCount: 0,
    createdAt: String(old.createdAt || new Date().toISOString()),
    updatedAt: String(old.updatedAt || new Date().toISOString()),
    assessments: {},
  };
  recalcPlan(plan);
  plan.totalWeeks = stages.reduce((sum, stage) => sum + stage.weeks, 0);

  const revisions: Revision[] = (parsed.revisions || []).slice(0, 20).map((revision, index) => ({
    id: String(revision.id || `r-legacy-${index}`),
    at: String(revision.date || new Date().toISOString()),
    kind: 'migration',
    title: String(revision.title || '旧版修订记录'),
    detail: String(revision.detail || ''),
    beforeSummary: 'v1',
    afterSummary: 'v2 迁移',
  }));

  return {
    schemaVersion: 2,
    plan,
    reviews: [],
    revisions,
    preferences: { theme: 'system', lastTab: 'today', openStageIds: plan.stages.slice(0, 1).map((stage) => stage.id) },
    savedAt: String(parsed.savedAt || old.updatedAt || '1970-01-01T00:00:00.000Z'),
  };
}

export function saveData(data: PersistedData): boolean {
  const savedAt = data.savedAt || new Date().toISOString();
  const payload: PersistedData = { ...data, savedAt };
  // 权威写入 IndexedDB（异步，失败不影响快照写入）
  if (idbAvailable()) void idbSave(payload, savedAt);
  return write(window.localStorage, STORAGE_KEY, JSON.stringify(payload));
}

/**
 * 启动流程：
 * 1. 同步从 localStorage 快照 loadData() 渲染首屏。
 * 2. 调用本函数异步从 IndexedDB 加载权威数据：
 *    - IDB 为空但 localStorage 有数据 → 迁移到 IDB。
 *    - IDB 数据比快照新 → 返回 hydrate 数据，store 用它覆盖内存态。
 */
function hasContent(data: PersistedData): boolean {
  return Boolean(data.plan || data.reviews.length || data.revisions.length);
}

export async function hydrateFromIdb(current: PersistedData): Promise<{ data: PersistedData; updated: boolean }> {
  if (!idbAvailable()) return { data: current, updated: false };
  const record = await idbLoad();
  if (!record) {
    // 首次迁移：localStorage → IDB。没有内容时不写空记录。
    if (hasContent(current)) await idbSave(current, current.savedAt || new Date().toISOString());
    return { data: current, updated: false };
  }
  const idbTime = Date.parse(record.savedAt || record.data.savedAt || '') || 0;
  const snapshotTime = Date.parse(current.savedAt || '') || 0;
  // 只有 IDB 明确更新时才覆盖内存。时间缺失时保留当前快照，避免旧副本回写。
  if (idbTime > snapshotTime && snapshotTime > 0) {
    const payload = { ...record.data, savedAt: record.savedAt };
    write(window.localStorage, STORAGE_KEY, JSON.stringify(payload));
    return { data: payload, updated: true };
  }
  if (snapshotTime > idbTime && hasContent(current)) {
    await idbSave(current, current.savedAt || new Date().toISOString());
  }
  return { data: current, updated: false };
}

function result(data: PersistedData, extra: Omit<LoadResult, 'data' | 'savedAt'>): LoadResult {
  return { data, savedAt: data.savedAt, ...extra };
}

export function loadData(): LoadResult {
  if (typeof window === 'undefined') return result(emptyData(), { migrated: false, storageBlocked: true });
  if (!storageAvailable()) return result(emptyData(), { migrated: false, storageBlocked: true });
  const current = read(window.localStorage, STORAGE_KEY);
  if (current) {
    try {
      const parsed = persistedSchema.safeParse(JSON.parse(current));
      if (parsed.success) return result(parsed.data as PersistedData, { migrated: false });
      write(window.localStorage, BACKUP_KEY, current);
      return result(emptyData(), { migrated: false, error: '本地数据格式无法识别，已保留备份，可从备份恢复。' });
    } catch {
      write(window.localStorage, BACKUP_KEY, current);
      return result(emptyData(), { migrated: false, error: '本地数据损坏，已保留备份。' });
    }
  }
  const legacy = read(window.localStorage, LEGACY_KEY);
  if (legacy) {
    write(window.localStorage, BACKUP_KEY, legacy);
    const migrated = migrateV1(legacy);
    if (migrated) {
      saveData(migrated);
      return result(migrated, { migrated: true });
    }
    return result(emptyData(), { migrated: false, error: '旧版路线迁移失败，旧数据已备份。' });
  }
  return result(emptyData(), { migrated: false });
}

export function loadBackup(): string | null {
  if (typeof window === 'undefined') return null;
  return read(window.localStorage, BACKUP_KEY);
}

export function clearData(): void {
  remove(window.localStorage, STORAGE_KEY);
  remove(window.localStorage, LEGACY_KEY);
  remove(window.localStorage, BACKUP_KEY);
  if (idbAvailable()) void idbClear();
}

export function exportData(data: PersistedData): string {
  return JSON.stringify({
    app: 'tupu',
    schemaVersion: 2,
    exportedAt: new Date().toISOString(),
    plan: data.plan,
    reviews: data.reviews,
    revisions: data.revisions,
    preferences: data.preferences,
  }, null, 2);
}

export function importData(text: string): { data?: PersistedData; error?: string } {
  try {
    const parsed = JSON.parse(text);
    if (parsed && parsed.schemaVersion === 2) {
      const result = persistedSchema.safeParse(parsed);
      if (!result.success) return { error: '文件结构不符合 v2 格式，未导入任何数据。' };
      return { data: result.data as PersistedData };
    }
    if (parsed && parsed.plan) {
      const migrated = migrateV1(JSON.stringify(parsed));
      if (migrated) return { data: migrated };
    }
    return { error: '无法识别这个文件。请选择途谱导出的 JSON。' };
  } catch {
    return { error: '文件不是有效的 JSON。' };
  }
}

export function loadAiSettings(): AiSettings {
  if (typeof window === 'undefined') return aiSettingsSchema.parse({});
  const sessionRaw = read(window.sessionStorage, AI_KEY);
  const localRaw = read(window.localStorage, AI_KEY);
  const raw = sessionRaw || localRaw;
  if (raw) {
    try {
      const parsed = aiSettingsSchema.safeParse(JSON.parse(raw));
      if (parsed.success) return parsed.data as AiSettings;
    } catch {
      // ignore
    }
  }
  return aiSettingsSchema.parse({});
}

export function saveAiSettings(settings: AiSettings): { ok: boolean; error?: string } {
  const normalized = aiSettingsSchema.safeParse(settings);
  if (!normalized.success) return { ok: false, error: 'AI 设置有字段不合法。' };
  const payload = JSON.stringify(normalized.data);
  if (settings.remember === 'local') {
    remove(window.sessionStorage, AI_KEY);
    return write(window.localStorage, AI_KEY, payload) ? { ok: true } : { ok: false, error: '浏览器拒绝保存设置。' };
  }
  remove(window.localStorage, AI_KEY);
  return write(window.sessionStorage, AI_KEY, payload) ? { ok: true } : { ok: false, error: '浏览器拒绝保存设置。' };
}

export function clearAiKey(settings: AiSettings): AiSettings {
  const next = { ...settings, key: '' };
  saveAiSettings(next);
  return next;
}
