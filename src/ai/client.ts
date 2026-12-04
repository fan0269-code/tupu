import { DOMAIN_REGISTRY_VERSION } from '../domain/catalog';
import type { AiSettings, Analysis, Plan } from '../domain/types';
import { cacheKey, getCached, setCached } from './cache';
import { buildAnalysisPrompt, buildRoutePrompt } from './prompts';
import { parseAnalysisPatch, parseRoutePatch } from './validate';
import type { AiError, AiResult, AnalysisPatch, ChatMessage, RoutePatch } from './types';

export const AI_PRESETS: { key: string; label: string; baseUrl: string; model: string; hint: string }[] = [
  { key: 'deepseek', label: 'DeepSeek', baseUrl: 'https://api.deepseek.com/v1', model: 'deepseek-chat', hint: '国内访问稳定，OpenAI 兼容' },
  { key: 'openai', label: 'OpenAI', baseUrl: 'https://api.openai.com/v1', model: 'gpt-4o-mini', hint: '需要能访问 OpenAI 的网络' },
  { key: 'moonshot', label: 'Moonshot', baseUrl: 'https://api.moonshot.cn/v1', model: 'moonshot-v1-8k', hint: 'Kimi 开放平台' },
  { key: 'ollama', label: 'Ollama 本地', baseUrl: 'http://localhost:11434/v1', model: 'llama3.2', hint: '本地模型，无需 key；需允许浏览器跨域' },
  { key: 'custom', label: '自定义', baseUrl: '', model: '', hint: '任何 OpenAI 兼容 /chat/completions 端点' },
];

function localHost(host: string): boolean {
  return host === 'localhost' || host === '127.0.0.1' || host === '::1';
}

export function normalizeEndpoint(input: string): { endpoint?: string; error?: AiError } {
  const text = input.trim();
  if (!text) return { error: { code: 'bad_url', message: '请先填写 API 地址。' } };
  let url: URL;
  try {
    url = new URL(/^https?:\/\//i.test(text) ? text : `https://${text}`);
  } catch {
    return { error: { code: 'bad_url', message: 'API 地址格式不正确。' } };
  }
  if (url.protocol !== 'https:' && !(url.protocol === 'http:' && localHost(url.hostname))) {
    return { error: { code: 'bad_url', message: '只允许 https 地址，或本机 http://localhost。' } };
  }
  let path = url.pathname.replace(/\/+$/, '');
  if (!path.endsWith('/chat/completions')) path = `${path}/chat/completions`;
  return { endpoint: `${url.origin}${path}` };
}

function mapHttpError(status: number, body: string): AiError {
  const detail = body.replace(/\s+/g, ' ').slice(0, 180);
  if (status === 401) return { code: 'auth_401', status, message: `密钥无效或已过期。${detail ? `服务端：${detail}` : ''}` };
  if (status === 403) return { code: 'forbidden_403', status, message: `请求被拒绝，可能是密钥权限或地区限制。${detail ? `服务端：${detail}` : ''}` };
  if (status === 404) return { code: 'model_not_found', status, message: `端点或模型不存在，请检查地址和模型名。${detail ? `服务端：${detail}` : ''}` };
  if (status === 429) return { code: 'rate_limit_429', status, retryable: true, message: '请求过于频繁或额度不足，稍后再试。' };
  if (status >= 500) return { code: 'server_5xx', status, retryable: true, message: `服务端暂时不可用（${status}），稍后再试。` };
  return { code: 'unknown', status, message: `请求失败（${status}）。${detail}` };
}

function stripFences(text: string): string {
  const trimmed = text.trim();
  const fenced = trimmed.match(/^```(?:json)?\s*([\s\S]*?)```$/i);
  return fenced ? fenced[1].trim() : trimmed;
}

async function requestChat(
  settings: AiSettings,
  messages: ChatMessage[],
  options: { jsonMode?: boolean; maxTokens?: number; signal?: AbortSignal } = {},
): Promise<AiResult<string>> {
  const { endpoint, error } = normalizeEndpoint(settings.baseUrl);
  if (error || !endpoint) return { ok: false, error: error || { code: 'bad_url', message: 'API 地址无效。' } };
  if (!settings.key && !localHost(new URL(endpoint).hostname)) {
    return { ok: false, error: { code: 'no_key', message: '还没有填写 API key。请打开 AI 设置。' } };
  }

  const perform = async (withJson: boolean): Promise<Response> => {
    const controller = new AbortController();
    let timedOut = false;
    const timeout = window.setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, settings.timeoutMs);
    const onAbort = () => controller.abort();
    if (options.signal) options.signal.addEventListener('abort', onAbort, { once: true });
    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (settings.key) headers.Authorization = `Bearer ${settings.key}`;
      const body: Record<string, unknown> = {
        model: settings.model,
        messages,
        temperature: settings.temperature,
        max_tokens: options.maxTokens || 1400,
      };
      if (withJson) body.response_format = { type: 'json_object' };
      return await fetch(endpoint, {
        method: 'POST',
        headers,
        body: JSON.stringify(body),
        signal: controller.signal,
      });
    } catch (cause) {
      const aborted = cause instanceof DOMException && cause.name === 'AbortError';
      if (timedOut) throw { code: 'timeout', message: '请求超时，可以降低输出长度或稍后重试。', retryable: true } satisfies AiError;
      if (aborted || options.signal?.aborted) throw { code: 'aborted', message: '请求已取消。' } satisfies AiError;
      throw {
        code: 'network_or_cors',
        message: '浏览器没有拿到响应。常见原因是端点不允许浏览器直连（CORS），或地址/网络不可达。',
        retryable: true,
      } satisfies AiError;
    } finally {
      window.clearTimeout(timeout);
      if (options.signal) options.signal.removeEventListener('abort', onAbort);
    }
  };

  let response: Response;
  try {
    const jsonMode = Boolean(options.jsonMode);
    response = await perform(jsonMode);
    if (jsonMode && response.status === 400) {
      await response.text().catch(() => '');
      response = await perform(false);
    }
  } catch (cause) {
    return { ok: false, error: cause as AiError };
  }

  if (!response.ok) {
    const body = await response.text().catch(() => '');
    return { ok: false, error: mapHttpError(response.status, body) };
  }

  let payload: unknown;
  try {
    payload = await response.json();
  } catch {
    return { ok: false, error: { code: 'bad_json', message: '服务端返回的不是 JSON。' } };
  }
  const choices = (payload as { choices?: { message?: { content?: unknown } }[] }).choices;
  const rawContent = choices?.[0]?.message?.content;
  const content = Array.isArray(rawContent)
    ? rawContent.map((item) => (typeof item === 'string' ? item : (item as { text?: string }).text || '')).join('')
    : typeof rawContent === 'string'
      ? rawContent
      : '';
  if (!content.trim()) return { ok: false, error: { code: 'bad_json', message: '模型没有返回内容。' } };
  return { ok: true, value: stripFences(content) };
}

export async function testConnection(settings: AiSettings, signal?: AbortSignal): Promise<AiResult<true>> {
  const result = await requestChat(
    settings,
    [
      { role: 'system', content: '你是连接测试助手。' },
      { role: 'user', content: '只回复 OK 两个字母。' },
    ],
    { maxTokens: 8, signal },
  );
  if (!result.ok) return result;
  return { ok: true, value: true };
}

export async function analyzeWithAi(
  settings: AiSettings,
  analysis: Analysis,
  signal?: AbortSignal,
): Promise<AiResult<AnalysisPatch>> {
  const key = cacheKey(['analysis', analysis.raw, analysis.weeklyHours.value, settings.baseUrl, settings.model, DOMAIN_REGISTRY_VERSION, 1]);
  const cached = getCached<AnalysisPatch>(key);
  if (cached) return { ok: true, value: cached, cached: true };

  const messages = buildAnalysisPrompt(analysis);
  const result = await requestChat(settings, messages, { jsonMode: true, maxTokens: 1200, signal });
  if (!result.ok) return result;
  const parsed = parseAnalysisPatch(result.value, analysis);
  if (!parsed.patch) return { ok: false, error: { code: 'schema_invalid', message: parsed.error || 'AI 分析补丁格式不正确。' } };
  setCached(key, parsed.patch);
  return { ok: true, value: parsed.patch };
}

export async function optimizeWithAi(
  settings: AiSettings,
  plan: Plan,
  note?: string,
  signal?: AbortSignal,
): Promise<AiResult<RoutePatch>> {
  const key = cacheKey(['route', plan.id, plan.updatedAt, settings.baseUrl, settings.model, 1]);
  const cached = getCached<RoutePatch>(key);
  if (cached) return { ok: true, value: cached, cached: true };

  const messages = buildRoutePrompt(plan, note);
  const result = await requestChat(settings, messages, { jsonMode: true, maxTokens: 2200, signal });
  if (!result.ok) return result;
  const parsed = parseRoutePatch(result.value, plan);
  if (!parsed.patch) return { ok: false, error: { code: 'schema_invalid', message: parsed.error || 'AI 路线补丁格式不正确。' } };
  if (!parsed.patch.ops.length) return { ok: false, error: { code: 'schema_invalid', message: 'AI 没有给出可应用的修改。' } };
  setCached(key, parsed.patch);
  return { ok: true, value: parsed.patch };
}

export function aiErrorMessage(error: AiError): string {
  return error.message.replace(/[。.!！]+$/, '');
}
