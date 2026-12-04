import { beforeEach, describe, expect, it, vi } from 'vitest';
import { analyzeIdea } from '../../src/domain/analyze';
import { buildPlan } from '../../src/domain/plan';
import { analyzeWithAi, normalizeEndpoint, optimizeWithAi, testConnection } from '../../src/ai/client';
import type { AiSettings } from '../../src/domain/types';

function settings(overrides: Partial<AiSettings> = {}): AiSettings {
  return {
    enabled: true,
    preset: 'custom',
    baseUrl: 'http://127.0.0.1:5190/v1',
    model: 'mock-model',
    key: '',
    remember: 'session',
    timeoutMs: 5000,
    temperature: 0.2,
    ...overrides,
  };
}

function okResponse(content: unknown) {
  return {
    ok: true,
    status: 200,
    json: async () => ({ choices: [{ message: { content: typeof content === 'string' ? content : JSON.stringify(content) } }] }),
    text: async () => '',
  };
}

function errorResponse(status: number, body = 'server says no') {
  return {
    ok: false,
    status,
    json: async () => ({}),
    text: async () => body,
  };
}

beforeEach(() => {
  window.localStorage.clear();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('normalizeEndpoint – 安全与标准化', () => {
  it('adds the chat completions path and keeps https', () => {
    expect(normalizeEndpoint('https://api.deepseek.com/v1').endpoint).toBe('https://api.deepseek.com/v1/chat/completions');
    expect(normalizeEndpoint('https://api.openai.com/v1/chat/completions').endpoint).toBe('https://api.openai.com/v1/chat/completions');
    expect(normalizeEndpoint('api.deepseek.com/v1').endpoint).toBe('https://api.deepseek.com/v1/chat/completions');
  });

  it('allows plain http only for local hosts', () => {
    expect(normalizeEndpoint('http://localhost:11434/v1').endpoint).toBe('http://localhost:11434/v1/chat/completions');
    expect(normalizeEndpoint('http://127.0.0.1:5190/v1').endpoint).toBe('http://127.0.0.1:5190/v1/chat/completions');
    expect(normalizeEndpoint('http://example.com/v1').error?.code).toBe('bad_url');
  });

  it('rejects empty, malformed and script-like URLs', () => {
    expect(normalizeEndpoint('').error?.code).toBe('bad_url');
    expect(normalizeEndpoint('javascript:alert(1)').error?.code).toBe('bad_url');
  });
});

describe('request errors – 可操作提示', () => {
  it('requires a key for non-local endpoints', async () => {
    const analysis = analyzeIdea('我想学英语', { weeklyHours: 5, weeklyTouched: true });
    const result = await analyzeWithAi(settings({ baseUrl: 'https://api.example.com/v1', key: '' }), analysis);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.code).toBe('no_key');
  });

  it('maps 401, 429, 404, 500 and broken JSON', async () => {
    const analysis = analyzeIdea('我想学英语', { weeklyHours: 5, weeklyTouched: true });
    const cases: [number, string][] = [[401, 'auth_401'], [403, 'forbidden_403'], [404, 'model_not_found'], [429, 'rate_limit_429'], [500, 'server_5xx']];
    for (const [status, code] of cases) {
      vi.stubGlobal('fetch', vi.fn(async () => errorResponse(status)));
      const result = await analyzeWithAi(settings(), analysis);
      expect(result.ok).toBe(false);
      if (!result.ok) expect(result.error.code).toBe(code);
    }

    vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, status: 200, json: async () => { throw new Error('bad'); }, text: async () => '' })));
    const broken = await analyzeWithAi(settings(), analysis);
    expect(broken.ok).toBe(false);
    if (!broken.ok) expect(broken.error.code).toBe('bad_json');
  });

  it('maps a network failure to a CORS-aware message', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => { throw new TypeError('Failed to fetch'); }));
    const analysis = analyzeIdea('我想学英语', { weeklyHours: 5, weeklyTouched: true });
    const result = await analyzeWithAi(settings(), analysis);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.code).toBe('network_or_cors');
      expect(result.error.message).toContain('CORS');
    }
  });

  it('reports a timeout when the endpoint never answers', async () => {
    vi.useFakeTimers();
    vi.stubGlobal('fetch', vi.fn((_url: string, init: { signal: AbortSignal }) => new Promise((_resolve, reject) => {
      init.signal.addEventListener('abort', () => reject(new DOMException('Aborted', 'AbortError')));
    })));
    const analysis = analyzeIdea('我想学英语', { weeklyHours: 5, weeklyTouched: true });
    const pending = analyzeWithAi(settings({ timeoutMs: 5000 }), analysis);
    await vi.advanceTimersByTimeAsync(5000);
    const result = await pending;
    vi.useRealTimers();
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.code).toBe('timeout');
  });
});

describe('AI flow – 模式回退与缓存', () => {
  it('retries without JSON mode when the endpoint rejects response_format', async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(errorResponse(400, 'response_format unsupported'))
      .mockResolvedValueOnce(okResponse({ outcome: { text: '能独立用英语完成一次会议表达' } }));
    vi.stubGlobal('fetch', fetchMock);
    const analysis = analyzeIdea('我想学英语，每周 5 小时', { weeklyHours: 5, weeklyTouched: true });
    const result = await analyzeWithAi(settings(), analysis);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.value.outcome?.text).toContain('英语');
  });

  it('caches a successful analysis patch and reuses it', async () => {
    const fetchMock = vi.fn(async () => okResponse({ outcome: { text: '能独立用英语完成一次会议表达' } }));
    vi.stubGlobal('fetch', fetchMock);
    const analysis = analyzeIdea('我想学英语，每周 5 小时', { weeklyHours: 5, weeklyTouched: true });
    const first = await analyzeWithAi(settings(), analysis);
    const second = await analyzeWithAi(settings(), analysis);
    expect(first.ok && second.ok).toBe(true);
    if (second.ok) expect(second.cached).toBe(true);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('returns a schema error when the model output is not a usable patch', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => okResponse({ nonsense: true })));
    const analysis = analyzeIdea('我想学英语', { weeklyHours: 5, weeklyTouched: true });
    const result = await analyzeWithAi(settings(), analysis);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.code).toBe('schema_invalid');
  });

  it('rejects an empty route patch', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => okResponse({ summary: '没什么可改', ops: [] })));
    const analysis = analyzeIdea('我想学英语', { weeklyHours: 5, weeklyTouched: true });
    const plan = buildPlan(analysis, { startDate: '2026-01-05' })!;
    const result = await optimizeWithAi(settings(), plan);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.message).toContain('没有给出');
  });

  it('testConnection only needs any non-empty answer', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => okResponse('OK')));
    const result = await testConnection(settings());
    expect(result).toEqual({ ok: true, value: true });
  });
});
