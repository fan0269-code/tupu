import { describe, expect, it } from 'vitest';
import { emptyData, hydrateFromIdb, saveData } from '../../src/state/storage';
import { idbClear, idbLoad, idbSave } from '../../src/state/idb';
import { analyzeIdea } from '../../src/domain/analyze';
import { buildPlan } from '../../src/domain/plan';
import type { PersistedData } from '../../src/domain/types';

function sampleData(): PersistedData {
  const analysis = analyzeIdea('我想学 Python', { weeklyHours: 8, weeklyTouched: true });
  const plan = buildPlan(analysis, { startDate: '2026-01-05' });
  return { ...emptyData(), plan };
}

describe('idb persistence', () => {
  it('saveData 双写：localStorage 快照 + IndexedDB 权威', async () => {
    const data = sampleData();
    saveData(data);
    const idbData = await idbLoad();
    expect(idbData?.data.plan?.id).toBe(data.plan!.id);
    await idbClear();
  });

  it('hydrateFromIdb：IDB 为空时把 localStorage 数据迁移进去', async () => {
    await idbClear();
    const data = { ...sampleData(), savedAt: new Date().toISOString() };
    const { updated } = await hydrateFromIdb(data);
    expect(updated).toBe(false);
    const idbData = await idbLoad();
    expect(idbData?.data.plan?.id).toBe(data.plan!.id);
    await idbClear();
  });

  it('hydrateFromIdb：IDB 数据更新时返回 updated 并覆盖', async () => {
    await idbClear();
    const newer = { ...sampleData(), savedAt: new Date(Date.now() + 60000).toISOString() };
    await idbSave(newer);
    const older = { ...emptyData(), savedAt: new Date(Date.now() - 60000).toISOString() };
    const { data, updated } = await hydrateFromIdb(older);
    expect(updated).toBe(true);
    expect(data.plan?.id).toBe(newer.plan!.id);
    await idbClear();
  });

  it('hydrateFromIdb：快照更新时不覆盖', async () => {
    await idbClear();
    const older = { ...sampleData(), savedAt: new Date(Date.now() - 60000).toISOString() };
    await idbSave(older);
    const newer = { ...emptyData(), savedAt: new Date(Date.now() + 60000).toISOString() };
    const { data, updated } = await hydrateFromIdb(newer);
    expect(updated).toBe(false);
    expect(data.plan).toBeNull();
    await idbClear();
  });

  it('hydrateFromIdb：快照时间为空时不用旧 IDB 覆盖', async () => {
    await idbClear();
    const stored = { ...sampleData(), savedAt: new Date(Date.now() - 60000).toISOString() };
    await idbSave(stored);
    const current = { ...sampleData(), savedAt: null };
    const { data, updated } = await hydrateFromIdb(current);
    expect(updated).toBe(false);
    expect(data.plan?.id).toBe(current.plan!.id);
    await idbClear();
  });
});
