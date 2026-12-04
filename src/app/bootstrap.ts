/**
 * SPA 启动引导：解析 URL query（?idea= / ?domain= / autostart=1），
 * 供 Landing 预填输入框或直接提交。内容站 CTA 链接都指向这里。
 */
export type Bootstrap = {
  idea: string;
  domain: string;
  autostart: boolean;
};

let cached: Bootstrap | null = null;

export function getBootstrap(): Bootstrap {
  if (cached) return cached;
  const params = new URLSearchParams(window.location.search);
  cached = {
    idea: params.get('idea') || '',
    domain: params.get('domain') || '',
    autostart: params.get('autostart') === '1',
  };
  return cached;
}

/** 清除 query，避免刷新后重复触发（在 submitIdea 或读取后调用） */
export function clearBootstrapQuery(): void {
  if (!window.location.search) return;
  window.history.replaceState(null, '', window.location.pathname + window.location.hash);
}
