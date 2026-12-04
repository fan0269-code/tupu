import { hashString } from '../lib/hash';

const CACHE_KEY = 'tupu.ai.cache.v1';
const MAX_ENTRIES = 20;
const MAX_AGE = 7 * 86_400_000;

type CacheEntry = { at: number; value: unknown };

type CacheMap = Record<string, CacheEntry>;

function readCache(): CacheMap {
  try {
    const raw = window.localStorage.getItem(CACHE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as CacheMap;
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function writeCache(map: CacheMap): void {
  try {
    window.localStorage.setItem(CACHE_KEY, JSON.stringify(map));
  } catch {
    // ignore quota errors
  }
}

export function cacheKey(parts: unknown[]): string {
  return hashString(JSON.stringify(parts));
}

export function getCached<T>(key: string): T | null {
  const map = readCache();
  const entry = map[key];
  if (!entry) return null;
  if (Date.now() - entry.at > MAX_AGE) {
    delete map[key];
    writeCache(map);
    return null;
  }
  return entry.value as T;
}

export function setCached(key: string, value: unknown): void {
  const map = readCache();
  map[key] = { at: Date.now(), value };
  const entries = Object.entries(map).sort((a, b) => b[1].at - a[1].at).slice(0, MAX_ENTRIES);
  writeCache(Object.fromEntries(entries));
}

export function clearAiCache(): void {
  try {
    window.localStorage.removeItem(CACHE_KEY);
  } catch {
    // ignore
  }
}
