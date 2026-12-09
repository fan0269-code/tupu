import { useRef, useState } from 'react';
import { useStore, type DialogState, type Tab } from '../state/store';
import { planMetrics } from '../domain/plan';
import { Topbar } from '../components/Topbar';
import { Icon, type IconName } from '../components/Icon';
import { Today } from './Today';
import { Route } from './Route';
import { Review } from './Review';

const TABS: { key: Tab; label: string; en: string; icon: IconName }[] = [
  { key: 'today', label: '今日', en: 'TODAY', icon: 'today' },
  { key: 'route', label: '路线', en: 'ROUTE', icon: 'route' },
  { key: 'review', label: '复盘', en: 'REVIEW', icon: 'review' },
];

export function AppShell() {
  const plan = useStore((state) => state.plan);
  const tab = useStore((state) => state.tab);
  const setTab = useStore((state) => state.setTab);
  const openDialog = useStore((state) => state.openDialog);
  const [moreOpen, setMoreOpen] = useState(false);
  const openAnalysisView = useStore((state) => state.openAnalysisView);
  const openStageIds = useStore((state) => state.preferences.openStageIds);
  const toggleStage = useStore((state) => state.toggleStage);
  const tabRefs = useRef<Record<Tab, HTMLButtonElement | null>>({ today: null, route: null, review: null });

  if (!plan) return null;
  const metrics = planMetrics(plan);
  const current = metrics.currentStage;
  const openSet = new Set(openStageIds);

  const move = (from: Tab, direction: 1 | -1) => {
    const index = TABS.findIndex((item) => item.key === from);
    const next = TABS[(index + direction + TABS.length) % TABS.length].key;
    setTab(next);
    tabRefs.current[next]?.focus();
  };

  return (
    <div className="app-shell">
      <div className="app-top"><Topbar /></div>

      <div className="app-frame wrap">
        <aside className="app-side" aria-label="路线导航">
          <div className="side-route">
            <p className="side-kicker">ACTIVE ROUTE</p>
            <h2>{plan.headline}</h2>
            <p className="side-route-outcome">{plan.outcome}</p>
            <div className="side-route-track"><span style={{ width: `${metrics.percent}%` }} /></div>
            <div className="side-route-meta">
              <span>{metrics.percent}%</span>
              <span>第 {metrics.weekIndex}/{plan.totalWeeks} 周</span>
            </div>
          </div>

          <nav className="side-nav" aria-label="主要视图" role="tablist" aria-orientation="vertical">
            {TABS.map((item) => (
              <button
                key={item.key}
                ref={(node) => { tabRefs.current[item.key] = node; }}
                id={`tab-${item.key}`}
                className={`side-nav-btn ${tab === item.key ? 'is-active' : ''}`}
                type="button"
                role="tab"
                aria-selected={tab === item.key}
                aria-controls={`panel-${item.key}`}
                tabIndex={tab === item.key ? 0 : -1}
                onClick={() => setTab(item.key)}
                onKeyDown={(event) => {
                  if (event.key === 'ArrowDown' || event.key === 'ArrowRight') { event.preventDefault(); move(item.key, 1); }
                  if (event.key === 'ArrowUp' || event.key === 'ArrowLeft') { event.preventDefault(); move(item.key, -1); }
                  if (event.key === 'Home') { event.preventDefault(); setTab('today'); tabRefs.current.today?.focus(); }
                  if (event.key === 'End') { event.preventDefault(); setTab('review'); tabRefs.current.review?.focus(); }
                }}
              >
                <Icon name={item.icon} size={15} />
                <span className="side-nav-text"><strong>{item.label}</strong><small>{item.en}</small></span>
                {item.key === 'today' && metrics.doneTasks < plan.taskCount ? <span className="side-nav-badge">下一步</span> : null}
              </button>
            ))}
          </nav>

          <div className="side-stages">
            <div className="side-head">
              <span className="side-kicker">STAGES / 阶段</span>
              <span className="side-live">{plan.stages.length}</span>
            </div>
            {plan.stages.map((stage) => {
              const done = stage.tasks.filter((task) => task.status === 'done').length;
              const currentStage = current?.id === stage.id;
              return (
                <button
                  key={stage.id}
                  className={`side-stage ${currentStage ? 'is-current' : ''} ${done === stage.tasks.length ? 'is-done' : ''}`}
                  type="button"
                  onClick={() => {
                    setTab('route');
                    if (!openSet.has(stage.id)) toggleStage(stage.id);
                    window.setTimeout(() => document.getElementById(stage.id)?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 60);
                  }}
                  title={stage.title}
                >
                  <span className="side-stage-node">{done === stage.tasks.length ? '✓' : String(stage.index).padStart(2, '0')}</span>
                  <span className="side-stage-copy"><strong>{stage.title}</strong><small>{done}/{stage.tasks.length} · {stage.weeks}w</small></span>
                </button>
              );
            })}
          </div>

          <div className="side-actions">
            <button className="side-action" type="button" onClick={() => openDialog({ type: 'goal' })}><Icon name="target" size={14} /> 修改目标</button>
            <button className="side-action" type="button" onClick={() => openDialog({ type: 'feedback' })}><Icon name="refresh" size={14} /> 反馈重排</button>
            <button className="side-action" type="button" onClick={() => openDialog({ type: 'ai-settings' })}><Icon name="ai" size={14} /> AI 设置</button>
            <button className="side-action" type="button" onClick={() => openDialog({ type: 'export' })}><Icon name="export" size={14} /> 导出 / 导入</button>
            <button className="side-action quiet" type="button" onClick={() => openDialog({ type: 'confirm-new' })}><Icon name="plus" size={14} /> 重新构想</button>
            <button className="side-action quiet" type="button" onClick={openAnalysisView}><Icon name="route" size={14} /> 回到分析</button>
          </div>
          <p className="side-footnote">进度自动保存在本机。AI 只在你主动点击时调用。</p>
        </aside>

        <div className="app-main">
          <div className="app-tabbar" role="tablist" aria-label="主要视图">
            {TABS.map((item) => (
              <button
                key={item.key}
                className={`app-tab ${tab === item.key ? 'is-active' : ''}`}
                type="button"
                role="tab"
                aria-selected={tab === item.key}
                aria-controls={`panel-${item.key}`}
                tabIndex={tab === item.key ? 0 : -1}
                onClick={() => setTab(item.key)}
              >
                <span className="app-tab-en">{item.en}</span>
                <span>{item.label}</span>
              </button>
            ))}
            <span className="app-tab-note">第 {metrics.weekIndex} 周 / {plan.totalWeeks} 周</span>
          </div>
          <div id={`panel-${tab}`} role="tabpanel" aria-labelledby={`tab-${tab}`} className="app-panel" tabIndex={-1}>
            {tab === 'today' ? <Today /> : tab === 'route' ? <Route /> : <Review />}
          </div>
        </div>
      </div>

      <nav className="mobile-nav" aria-label="主要视图">
        {TABS.map((item) => (
          <button
            key={item.key}
            className={`mobile-nav-btn ${tab === item.key ? 'is-active' : ''}`}
            type="button"
            aria-current={tab === item.key ? 'page' : undefined}
            onClick={() => setTab(item.key)}
          >
            <Icon name={item.icon} size={18} />
            <span>{item.label}</span>
          </button>
        ))}
        <button
          className={`mobile-nav-btn ${moreOpen ? 'is-active' : ''}`}
          type="button"
          aria-expanded={moreOpen}
          onClick={() => setMoreOpen((open) => !open)}
        >
          <Icon name="settings" size={18} />
          <span>更多</span>
        </button>
      </nav>
      {moreOpen ? (
        <div className="mobile-more" role="menu">
          {([
            ['修改目标', 'goal'],
            ['反馈重排', 'feedback'],
            ['导出 / 导入', 'export'],
            ['AI 设置', 'ai-settings'],
            ['重新构想', 'confirm-new'],
          ] as const satisfies ReadonlyArray<readonly [string, Exclude<DialogState, null>['type']]>).map(([label, type]) => (
            <button
              key={type}
              type="button"
              onClick={() => {
                setMoreOpen(false);
                openDialog({ type });
              }}
            >
              {label}
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}
