import { useState } from 'react';
import { useStore } from '../../state/store';
import { Modal } from '../../components/Modal';
import { AI_PRESETS, aiErrorMessage } from '../../ai/client';
import type { AiSettings } from '../../domain/types';

export function AISettingsDialog() {
  const current = useStore((state) => state.aiSettings);
  const persist = useStore((state) => state.persistAiSettings);
  const testAi = useStore((state) => state.testAi);
  const closeDialog = useStore((state) => state.closeDialog);
  const [settings, setSettings] = useState<AiSettings>({ ...current });
  const [showKey, setShowKey] = useState(false);
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<{ ok: boolean; message: string } | null>(null);
  const [advanced, setAdvanced] = useState(false);

  const patch = (value: Partial<AiSettings>) => {
    setSettings((state) => ({ ...state, ...value }));
    setTestResult(null);
  };

  const choosePreset = (key: string) => {
    const preset = AI_PRESETS.find((item) => item.key === key);
    if (!preset) return;
    patch({
      preset: key,
      ...(key === 'custom' ? {} : { baseUrl: preset.baseUrl, model: preset.model }),
    });
  };

  const runTest = async () => {
    setTesting(true);
    setTestResult(null);
    const result = await testAi(settings);
    setTesting(false);
    setTestResult(result.ok ? { ok: true, message: '连接成功，模型已返回可用响应。' } : { ok: false, message: aiErrorMessage(result.error) });
  };

  return (
    <Modal
      open
      eyebrow="AI / OPTIONAL ENHANCEMENT"
      title="AI 是增强，不是依赖。"
      onClose={closeDialog}
      foot={(
        <>
          <span className="foot-note">密钥不写入导出文件，也不会进入日志或错误提示。</span>
          <button className="btn btn-ghost" type="button" onClick={closeDialog}>取消</button>
          <button className="btn btn-primary" type="button" onClick={() => persist(settings)}>保存设置</button>
        </>
      )}
    >
      <p className="modal-lede">不配置也能完整使用规则判读、路线、执行与复盘。配置后，你可以在分析页和路线页主动请求一次 AI 增强；结果会先作为差异预览，确认后才写入。</p>

      <div className="ai-enable-row">
        <label className="switch-row" htmlFor="aiEnabled">
          <input
            id="aiEnabled"
            type="checkbox"
            checked={settings.enabled}
            onChange={(event) => patch({ enabled: event.target.checked })}
          />
          <span className="switch-ui" aria-hidden="true" />
          <span><strong>启用 AI 增强</strong><small>默认关闭；关闭时所有功能仍可用</small></span>
        </label>
        <span className={`ai-state ${settings.enabled ? 'is-on' : ''}`}>{settings.enabled ? 'ENABLED' : 'RULES ONLY'}</span>
      </div>

      <div className="field-grid">
        <div>
          <label className="field-label" htmlFor="aiPreset">服务预设</label>
          <select id="aiPreset" className="field-select" value={settings.preset} onChange={(event) => choosePreset(event.target.value)}>
            {AI_PRESETS.map((preset) => <option value={preset.key} key={preset.key}>{preset.label}</option>)}
          </select>
          <p className="field-hint">{AI_PRESETS.find((preset) => preset.key === settings.preset)?.hint}</p>
        </div>
        <div>
          <label className="field-label" htmlFor="aiModel">模型</label>
          <input id="aiModel" className="field-input" value={settings.model} onChange={(event) => patch({ model: event.target.value })} placeholder="deepseek-chat" />
        </div>
      </div>

      <div className="modal-section">
        <label className="field-label" htmlFor="aiBaseUrl">API 地址（Base URL）</label>
        <input id="aiBaseUrl" className="field-input" value={settings.baseUrl} onChange={(event) => patch({ baseUrl: event.target.value })} placeholder="https://api.deepseek.com/v1" />
        <p className="field-hint">只允许 https；本机 Ollama 可用 http://localhost:11434/v1。会自动补上 /chat/completions。</p>
      </div>

      <div className="modal-section">
        <label className="field-label" htmlFor="aiKey">API Key</label>
        <div className="key-row">
          <input
            id="aiKey"
            className="field-input"
            type={showKey ? 'text' : 'password'}
            value={settings.key}
            onChange={(event) => patch({ key: event.target.value })}
            placeholder="sk-…（Ollama 可留空）"
            autoComplete="off"
            spellCheck={false}
          />
          <button className="btn btn-ghost btn-sm" type="button" onClick={() => setShowKey((value) => !value)}>{showKey ? '隐藏' : '显示'}</button>
          {settings.key ? <button className="btn btn-quiet btn-sm" type="button" onClick={() => patch({ key: '' })}>清除</button> : null}
        </div>
        <label className="remember-row" htmlFor="aiRemember">
          <input
            id="aiRemember"
            type="checkbox"
            checked={settings.remember === 'local'}
            onChange={(event) => patch({ remember: event.target.checked ? 'local' : 'session' })}
          />
          <span>在这台设备上记住密钥</span>
        </label>
        <p className="field-hint">默认只存当前标签页会话（sessionStorage）。勾选后会写入 localStorage，仅在私人设备上使用。</p>
      </div>

      <div className="ai-warning">
        <strong>直连风险</strong>
        <span>判读请求会把原始想法、规则判读和领域列表发到你填写的端点。优化路线还会发送阶段和任务的标题、时长、状态、验收标准。笔记和复盘正文不会发送。密钥只出现在发往该端点的 Authorization 头里，不进请求正文；勾选记住后明文存在 localStorage。该端点及其 CORS 配置由你负责；公开电脑上请勿记住密钥。</span>
      </div>

      <button className="mini-link" type="button" onClick={() => setAdvanced((value) => !value)}>{advanced ? '收起高级设置' : '高级设置（超时 / 温度）'}</button>
      {advanced ? (
        <div className="field-grid advanced-grid">
          <div>
            <label className="field-label" htmlFor="aiTimeout">超时（毫秒）</label>
            <input
              id="aiTimeout"
              className="field-input"
              type="number"
              min="5000"
              max="180000"
              step="5000"
              value={settings.timeoutMs}
              onChange={(event) => patch({ timeoutMs: Number(event.target.value) || 45000 })}
            />
          </div>
          <div>
            <label className="field-label" htmlFor="aiTemp">温度</label>
            <input
              id="aiTemp"
              className="field-input"
              type="number"
              min="0"
              max="2"
              step="0.1"
              value={settings.temperature}
              onChange={(event) => patch({ temperature: Number(event.target.value) || 0 })}
            />
          </div>
        </div>
      ) : null}

      <div className="ai-test-row">
        <button className="btn btn-ghost btn-sm" type="button" onClick={() => void runTest()} disabled={testing}>
          {testing ? '测试中…' : '测试连接'}
        </button>
        {testResult ? <span className={`ai-test-result ${testResult.ok ? 'is-ok' : 'is-error'}`} role="status">{testResult.message}</span> : <span className="field-hint">发送一个最小请求，确认地址、密钥与模型可用。</span>}
      </div>
    </Modal>
  );
}
