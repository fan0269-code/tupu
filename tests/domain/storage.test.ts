import { beforeEach, describe, expect, it, vi } from 'vitest';
import { analyzeIdea } from '../../src/domain/analyze';
import { buildPlan } from '../../src/domain/plan';
import { emptyData, exportData, importData, loadData, migrateV1, saveData, clearData } from '../../src/state/storage';
import { BACKUP_KEY, LEGACY_KEY, STORAGE_KEY } from '../../src/state/storage';
import type { PersistedData } from '../../src/domain/types';

const V1_FIXTURE = {
  plan: {
    id: 'p-old-1',
    idea: '我想学 Python 做数据分析',
    headline: '从零开始，做出一个数据分析作品',
    outcome: '做出一个可展示的数据作品',
    domainKey: 'code',
    domainLabel: '编程与 AI',
    levelKey: 'zero',
    levelLabel: '零基础',
    weeklyHours: 5,
    startDate: '2025-11-03',
    createdAt: '2025-11-03T08:00:00.000Z',
    updatedAt: '2025-11-10T08:00:00.000Z',
    profile: {
      domainKey: 'code',
      domainLabel: '编程与 AI',
      levelKey: 'zero',
      weeklyHours: 5,
      outcomeKey: 'build',
      intent: '做出成果',
      assumptions: ['每周投入按 5 小时估算。'],
    },
    stages: [
      {
        id: 's-old-1',
        title: '建立编程心智',
        tagline: '先跑通一次',
        summary: '先把环境装好，跑通第一个脚本。',
        goal: '能独立写出并运行一个 Python 脚本',
        mastery: ['能解释变量与函数', '能读懂报错', '能独立完成一个小脚本'],
        weeks: 2,
        tasks: [
          { id: 't-old-1', title: '安装 Python 与编辑器', type: '学习', hours: 1.5, done: true, doneAt: '2025-11-04T09:30:00.000Z' },
          { id: 't-old-2', title: '写出第一个脚本', type: '实践', hours: 3, done: true, doneAt: '2025-11-06T10:00:00.000Z' },
          { id: 't-old-3', title: '读一份开源项目结构', type: '学习', hours: 2, done: false },
        ],
      },
      {
        id: 's-old-2',
        title: '完成第一个真实项目',
        tagline: '用作品证明',
        summary: '围绕一个真实问题完成分析。',
        goal: '完成一个可展示的数据分析小项目',
        mastery: ['能清洗真实数据', '能画出关键图表', '能讲清结论'],
        weeks: 3,
        tasks: [
          { id: 't-old-4', title: '清洗一份公开数据', type: '实践', hours: 4, done: false },
          { id: 't-old-5', title: '完成分析与展示', type: '项目', hours: 6, done: false },
          { id: 't-old-6', title: '写一页项目复盘', type: '复盘', hours: 1, done: false },
        ],
      },
    ],
  },
  revisions: [
    { id: 'r-old-1', title: '追加练习', detail: '加入了 SQL 练习。', date: '2025-11-05T08:00:00.000Z' },
  ],
  savedAt: '2025-11-10T08:00:00.000Z',
};

beforeEach(() => {
  window.localStorage.clear();
  window.sessionStorage.clear();
  vi.restoreAllMocks();
});

describe('migrateV1 – 旧数据迁移', () => {
  it('migrates completed tasks, metadata and revision history', () => {
    const data = migrateV1(JSON.stringify(V1_FIXTURE));
    expect(data).not.toBeNull();
    const plan = data!.plan!;
    expect(plan.schemaVersion).toBe(2);
    expect(plan.stages).toHaveLength(2);
    expect(plan.taskCount).toBe(6);

    const install = plan.stages[0].tasks[0];
    expect(install.status).toBe('done');
    expect(install.doneAt).toBe('2025-11-04T09:30:00.000Z');
    expect(install.actualMinutes).toBe(90);
    expect(install.actualSource).toBe('estimate');
    expect(install.type).toBe('read');
    expect(install.originKey).toContain('code|');

    expect(plan.stages[0].rubric).toHaveLength(4);
    expect(plan.stages[0].checkpoint.prompt).toContain('能独立写出并运行一个 Python 脚本');
    expect(plan.analysis.domain.source).toBe('legacy');
    expect(data!.revisions).toHaveLength(1);
    expect(data!.revisions[0].kind).toBe('migration');
    expect(data!.revisions[0].title).toBe('追加练习');
    expect(data!.preferences.openStageIds).toEqual([plan.stages[0].id]);
  });

  it('is deterministic and idempotent for the same payload', () => {
    const first = migrateV1(JSON.stringify(V1_FIXTURE));
    const second = migrateV1(JSON.stringify(V1_FIXTURE));
    expect(JSON.stringify(first!.plan)).toBe(JSON.stringify(second!.plan));
    expect(JSON.stringify(first!.revisions)).toBe(JSON.stringify(second!.revisions));
  });

  it('migrates when the old payload has no profile', () => {
    const legacy = structuredClone(V1_FIXTURE);
    delete (legacy.plan as { profile?: unknown }).profile;
    const data = migrateV1(JSON.stringify(legacy));
    expect(data?.plan?.analysis.domain.value.key).toBe('code');
    expect(data?.plan?.stages).toHaveLength(2);
  });

  it('returns null for corrupt or empty payloads', () => {
    expect(migrateV1('not json')).toBeNull();
    expect(migrateV1(JSON.stringify({ plan: { stages: [] } }))).toBeNull();
    expect(migrateV1(JSON.stringify({}))).toBeNull();
  });
});

describe('loadData – 启动与兜底', () => {
  it('round-trips a saved v2 payload', () => {
    const analysis = analyzeIdea('我想学 Python', { weeklyHours: 8, weeklyTouched: true });
    const plan = buildPlan(analysis, { startDate: '2026-01-05' });
    const data: PersistedData = { ...emptyData(), plan };
    expect(saveData(data)).toBe(true);
    const loaded = loadData();
    expect(loaded.migrated).toBe(false);
    expect(loaded.error).toBeUndefined();
    expect(loaded.data.plan?.id).toBe(plan!.id);
  });

  it('migrates legacy storage when no v2 data exists', () => {
    window.localStorage.setItem(LEGACY_KEY, JSON.stringify(V1_FIXTURE));
    const loaded = loadData();
    expect(loaded.migrated).toBe(true);
    expect(loaded.data.plan?.taskCount).toBe(6);
    expect(window.localStorage.getItem(STORAGE_KEY)).toBeTruthy();
    expect(window.localStorage.getItem(BACKUP_KEY)).toBe(JSON.stringify(V1_FIXTURE));
  });

  it('keeps a backup instead of silently overwriting corrupt data', () => {
    window.localStorage.setItem(STORAGE_KEY, '{broken');
    const loaded = loadData();
    expect(loaded.data.plan).toBeNull();
    expect(loaded.error).toContain('备份');
    expect(window.localStorage.getItem(BACKUP_KEY)).toBe('{broken');
    expect(window.localStorage.getItem(STORAGE_KEY)).toBe('{broken');
  });

  it('reports a schema mismatch without throwing', () => {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ schemaVersion: 2, plan: { stages: 'nope' } }));
    const loaded = loadData();
    expect(loaded.data.plan).toBeNull();
    expect(loaded.error).toBeTruthy();
    expect(window.localStorage.getItem(BACKUP_KEY)).toBeTruthy();
  });
});

describe('export / import – 备份与安全', () => {
  function sampleData(): PersistedData {
    const analysis = analyzeIdea('我想学 Python', { weeklyHours: 8, weeklyTouched: true });
    const plan = buildPlan(analysis, { startDate: '2026-01-05' });
    return { ...emptyData(), plan };
  }

  it('exports only route data and never AI credentials', () => {
    const text = exportData(sampleData());
    expect(text).toContain('"schemaVersion": 2');
    expect(text).not.toContain('baseUrl');
    expect(text).not.toContain('apiKey');
    expect(text).not.toContain('tupu.ai');
    expect(text).not.toContain('Bearer');
  });

  it('imports its own export', () => {
    const data = sampleData();
    const result = importData(exportData(data));
    expect(result.error).toBeUndefined();
    expect(result.data?.plan?.id).toBe(data.plan!.id);
  });

  it('imports a v1 file', () => {
    const result = importData(JSON.stringify(V1_FIXTURE));
    expect(result.error).toBeUndefined();
    expect(result.data?.plan?.taskCount).toBe(6);
  });

  it('rejects invalid JSON and unknown shapes without touching existing data', () => {
    expect(importData('{oops').error).toContain('JSON');
    expect(importData(JSON.stringify({ hello: 'world' })).error).toBeTruthy();
    expect(importData(JSON.stringify({ schemaVersion: 2, plan: { bad: true } })).error).toBeTruthy();
  });

  it('returns false when the browser refuses storage', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('quota exceeded');
    });
    expect(saveData(sampleData())).toBe(false);
  });

  it('clears the route, legacy and backup keys on an explicit request', () => {
    window.localStorage.setItem(STORAGE_KEY, 'v2');
    window.localStorage.setItem(LEGACY_KEY, 'v1');
    window.localStorage.setItem(BACKUP_KEY, 'backup');
    clearData();
    expect(window.localStorage.getItem(STORAGE_KEY)).toBeNull();
    expect(window.localStorage.getItem(LEGACY_KEY)).toBeNull();
    expect(window.localStorage.getItem(BACKUP_KEY)).toBeNull();
  });
});
