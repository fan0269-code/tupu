import { useStore } from '../state/store';
import { Icon } from './Icon';

export function Topbar({ compact = false }: { compact?: boolean }) {
  const theme = useStore((state) => state.preferences.theme);
  const toggleTheme = useStore((state) => state.toggleTheme);
  const openDialog = useStore((state) => state.openDialog);
  const aiSettings = useStore((state) => state.aiSettings);
  const aiEnabled = Boolean(
    aiSettings.enabled
    && aiSettings.baseUrl
    && aiSettings.model
    && (aiSettings.key || /localhost|127\.0\.0\.1/.test(aiSettings.baseUrl)),
  );
  const plan = useStore((state) => state.plan);

  return (
    <header className="topbar">
      <a className="brand" href="#today" aria-label="途谱首页">
        <svg className="brand-mark" viewBox="0 0 38 38" fill="none" aria-hidden="true">
          <rect x="1" y="1" width="36" height="36" rx="10" stroke="currentColor" strokeWidth="1.4" />
          <path d="M9 27.5c5.5-2 6.5-7 11-9.5 3.6-2 6-2.2 9-1" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
          <circle cx="9.5" cy="27.5" r="2.1" fill="currentColor" />
          <circle cx="29" cy="17" r="3.1" stroke="currentColor" strokeWidth="1.4" />
          <path d="M19.5 12.5h6" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" />
        </svg>
        <span className="brand-text">
          <span className="brand-name">途谱</span>
          <span className="brand-sub">TU PU / FIELD ROUTE</span>
        </span>
      </a>
      <div className="top-actions">
        <span className="local-chip" title={aiEnabled ? '已配置 AI 端点，可在分析与路线中调用' : '规则判读在本机完成'}>
          <span className="dot" />
          <span className="long">{aiEnabled ? 'AI 增强已配置' : '本地规则'}</span>
        </span>
        {plan && !compact ? (
          <button className="top-link" type="button" onClick={() => openDialog({ type: 'export' })}>
            <Icon name="export" size={14} /> <span className="top-link-label">数据</span>
          </button>
        ) : null}
        <button className="top-link" type="button" onClick={() => openDialog({ type: 'ai-settings' })}>
          <Icon name="settings" size={14} /> <span className="top-link-label">AI</span>
        </button>
        <button className="top-link" type="button" onClick={toggleTheme} aria-label={theme === 'dark' ? '切换到浅色' : '切换到深色'}>
          <Icon name={theme === 'dark' ? 'sun' : 'moon'} size={15} />
        </button>
      </div>
    </header>
  );
}
