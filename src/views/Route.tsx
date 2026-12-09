import { useEffect, useRef } from 'react';
import { useStore } from '../state/store';
import { planMetrics, planStatusCopy } from '../domain/plan';
import { Icon } from '../components/Icon';
import { RubricTable } from '../components/RubricTable';
import { StageCard } from './StageCard';
import { DeadlineNote } from '../components/DeadlineNote';
import { aiErrorMessage } from '../ai/client';

export function Route() {
  const plan = useStore((state) => state.plan);
  const openStageIds = useStore((state) => state.preferences.openStageIds);
  const toggleStage = useStore((state) => state.toggleStage);
  const toggleTask = useStore((state) => state.toggleTask);
  const openDrawer = useStore((state) => state.openDrawer);
  const assessStage = useStore((state) => state.assessStage);
  const addTask = useStore((state) => state.addTask);
  const openDialog = useStore((state) => state.openDialog);
  const runAiRoute = useStore((state) => state.runAiRoute);
  const ai = useStore((state) => state.aiRoute);
  const seeded = useRef(false);

  const metrics = plan ? planMetrics(plan) : null;
  const current = metrics?.currentStage || null;
  const status = metrics ? planStatusCopy(metrics.status) : null;

  useEffect(() => {
    if (!plan || seeded.current || !current) return;
    seeded.current = true;
    if (openStageIds.length === 0) toggleStage(current.id);
  }, [plan, current, openStageIds.length, toggleStage]);

  if (!plan || !metrics || !status) return null;

  const openSet = new Set(openStageIds);
  const lastStage = plan.stages[plan.stages.length - 1];

  return (
    <main className="view view-route">
      <header className="view-head">
        <div>
          <p className="eyebrow">ROUTE / 五阶段路线</p>
          <h1>从起点到可核对的作品。</h1>
          <p className="view-lede">
            {plan.stages.length} 个阶段 · {plan.totalWeeks} 周 · {plan.taskCount} 个可验证任务。
            当前{current ? `在第 ${current.index} 阶段「${current.title}」` : '路线已完成'}，{status.label}。
          </p>
        </div>
        <div className="view-head-actions">
          <button className="btn btn-ghost btn-sm" type="button" onClick={() => openDialog({ type: 'goal' })}><Icon name="target" size={14} /> 修改目标</button>
          <button className="btn btn-ghost btn-sm" type="button" onClick={() => openDialog({ type: 'feedback' })}><Icon name="refresh" size={14} /> 反馈重排</button>
          <button className="btn btn-primary btn-sm" type="button" onClick={() => void runAiRoute()} disabled={ai.status === 'loading'}>
            <Icon name="spark" size={14} /> {ai.status === 'loading' ? 'AI 优化中…' : 'AI 优化路线'}
          </button>
          <button className="btn btn-ghost btn-sm" type="button" onClick={() => openDialog({ type: 'export' })}><Icon name="export" size={14} /> 数据</button>
        </div>
      </header>

      <section className="route-band" aria-label="路线概览">
        <div className="route-band-goal">
          <span className="side-kicker">ACTIVE ROUTE / 进行中</span>
          <h2>{plan.headline}</h2>
          <p>{plan.outcome}</p>
        </div>
        <div className="route-band-meta">
          <div><strong>{metrics.percent}%</strong><span>总进度</span></div>
          <div><strong>{metrics.doneTasks}/{plan.taskCount}</strong><span>任务</span></div>
          <div><strong>{plan.weeklyHours}h</strong><span>每周投入</span></div>
          <div><strong>{plan.totalWeeks}w</strong><span>预计周期</span></div>
        </div>
      </section>

      <DeadlineNote plan={plan} />

      {ai.status === 'error' && ai.error ? (
        <div className="ai-fallback-note" role="status">
          <Icon name="alert" size={14} />
          <span>AI 路线优化失败：{aiErrorMessage(ai.error)}。当前路线没有被修改，可继续使用规则模式。</span>
        </div>
      ) : null}

      <div className="route-layout">
        <section className="route-list" aria-label="阶段列表">
          {plan.stages.map((stage) => (
            <StageCard
              key={stage.id}
              plan={plan}
              stage={stage}
              open={openSet.has(stage.id)}
              isCurrent={current?.id === stage.id}
              onToggle={() => toggleStage(stage.id)}
              onToggleTask={toggleTask}
              onOpenTask={openDrawer}
              onAssess={assessStage}
              onAddTask={addTask}
            />
          ))}
        </section>

        <aside className="route-side">
          <section className="side-card">
            <div className="side-head">
              <span className="side-kicker">MASTERY / 精通标准</span>
              <span className="side-live">{plan.stages.length} STAGES</span>
            </div>
            <p className="side-lede">每个阶段都有四维 rubric。最终阶段把整条路线的能力整合成一次可展示的评估。</p>
            <div className="rubric-compact">
              {lastStage.rubric.slice(0, 3).map((row) => (
                <div key={row.criterion}>
                  <strong>{row.criterion}</strong>
                  <span>{row.master}</span>
                </div>
              ))}
            </div>
            <div className="side-footnote">合格是能独立完成；熟练是能稳定复用；精通是能诊断并改进。自评不会替你勾任务。</div>
          </section>

          <section className="side-card">
            <div className="side-head">
              <span className="side-kicker">HOW TO USE / 使用方式</span>
            </div>
            <ol className="how-list">
              <li>先展开当前阶段，读阶段目标和检查点。</li>
              <li>打开一个任务，看产出与验收标准，再计时或补记分钟。</li>
              <li>每周去复盘页记录计划与实际，必要时做一次反馈重排。</li>
            </ol>
            <button className="mini-link" type="button" onClick={() => openDialog({ type: 'analysis' })}>查看判读依据与假设 →</button>
          </section>

          <section className="side-card final-card">
            <span className="side-kicker">FINAL ASSESSMENT / 结业评估</span>
            <h3>{lastStage.title}</h3>
            <p>{lastStage.deliverable}</p>
            <RubricTable rows={lastStage.rubric} />
          </section>
        </aside>
      </div>
    </main>
  );
}
