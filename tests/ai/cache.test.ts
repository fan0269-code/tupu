import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cacheKey, clearAiCache, getCached, setCached } from '../../src/ai/cache';

const CACHE_KEY = 'tupu.ai.cache.v1';
const DAY = 86_400_000;

beforeEach(() => {
  window.localStorage.clear();
  vi.restoreAllMocks();
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('AI cache', () => {
  it('stores and retrieves a value by a stable key', () => {
    const key = cacheKey(['idea', 8, 'analysis', 'v1']);
    expect(key).toBe(cacheKey(['idea', 8, 'analysis', 'v1']));
    expect(key).not.toBe(cacheKey(['idea', 12, 'analysis', 'v1']));
    setCached(key, { answer: 42 });
    expect(getCached<{ answer: number }>(key)).toEqual({ answer: 42 });
  });

  it('expires entries after seven days', () => {
    const now = 1_800_000_000_000;
    const spy = vi.spyOn(Date, 'now').mockReturnValue(now);
    const key = cacheKey(['expiry']);
    setCached(key, 'value');
    spy.mockReturnValue(now + 8 * DAY);
    expect(getCached(key)).toBeNull();
    const map = JSON.parse(window.localStorage.getItem(CACHE_KEY) || '{}');
    expect(map[key]).toBeUndefined();
  });

  it('keeps at most twenty entries and evicts the oldest', () => {
    const spy = vi.spyOn(Date, 'now');
    for (let index = 0; index < 25; index += 1) {
      spy.mockReturnValue(1_800_000_000_000 + index);
      setCached(cacheKey([`entry-${index}`]), index);
    }
    const map = JSON.parse(window.localStorage.getItem(CACHE_KEY) || '{}');
    expect(Object.keys(map)).toHaveLength(20);
    expect(map[cacheKey(['entry-24'])]).toBeTruthy();
    expect(map[cacheKey(['entry-0'])]).toBeUndefined();
  });

  it('survives corrupt cache data and can be cleared', () => {
    window.localStorage.setItem(CACHE_KEY, 'not-json');
    expect(getCached('anything')).toBeNull();
    setCached('k', 'v');
    clearAiCache();
    expect(window.localStorage.getItem(CACHE_KEY)).toBeNull();
  });
});
