/**
 * IndexedDB 持久化层（Dexie）。
 *
 * 架构（Super Productivity 模式）：
 * - IndexedDB 是长期主存储（容量大、结构化、为云同步铺路）。
 * - localStorage 保留为「启动快照」（同步可读），store 初始化时先用快照渲染，
 *   随后异步从 IndexedDB 加载权威数据并 hydrate（若 IDB 数据更新）。
 * - 写入时双写：IDB（权威）+ localStorage（快照，带容量保护）。
 *
 * 迁移：首次打开时，若 IDB 为空但 localStorage 有数据，自动迁移到 IDB。
 */
import Dexie, { type EntityTable } from 'dexie';
import type { PersistedData } from '../domain/types';

export type RouteRow = {
  id: string; // 'main'
  data: PersistedData;
  savedAt: string;
};

const db = new Dexie('tupu') as Dexie & {
  route: EntityTable<RouteRow, 'id'>;
};

db.version(1).stores({
  route: 'id',
});

export function idbAvailable(): boolean {
  try {
    return typeof indexedDB !== 'undefined';
  } catch {
    return false;
  }
}

export type IdbRecord = {
  data: PersistedData;
  /** 行级时间，比较新旧时以它为准，避免 payload 内 savedAt 被调用方写丢。 */
  savedAt: string;
};

export async function idbLoad(): Promise<IdbRecord | null> {
  if (!idbAvailable()) return null;
  try {
    const row = await db.route.get('main');
    if (!row) return null;
    return { data: row.data, savedAt: row.savedAt || row.data.savedAt || '' };
  } catch {
    return null;
  }
}

export async function idbSave(data: PersistedData, savedAt = data.savedAt || new Date().toISOString()): Promise<boolean> {
  if (!idbAvailable()) return false;
  try {
    await db.route.put({ id: 'main', data: { ...data, savedAt }, savedAt });
    return true;
  } catch {
    return false;
  }
}

export async function idbClear(): Promise<void> {
  if (!idbAvailable()) return;
  try {
    await db.route.delete('main');
  } catch {
    // ignore
  }
}
