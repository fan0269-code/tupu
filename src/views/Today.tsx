import { useStore } from '../state/store';
import { currentWeekTasks, planMetrics, planStatusCopy } from '../domain/plan';
import { formatCN } from '../lib/date';
import { Icon } from '../components/Icon';
import { TaskRow } from '../components/TaskRow';
import { ProgressRing } from '../components/ProgressRing';
import { Heatmap } from '../components/Heatmap';
import { DeadlineNote } from '../components/DeadlineNote';

export function Today() {
  const plan = useStore((state) => state.plan);
  const toggleTask = useStore((state) => state.toggleTask);
  const openDrawer = useStore((state) => state.openDrawer);
  const openDialog = useStore((state) => state.openDialog);
  const setTab = useStore((state) => state.setTab);
  const reschedule = useStore((state) => state.reschedule);
  if (!plan) return null;

  const metrics = planMetrics(plan);
  const status = planStatusCopy(metrics.status);
  const weekTasks = currentWeekTasks(plan);
  const hasBacklog = plan.stages.some((stage) => stage.tasks.some((task) => task.status === 'todo' && task.plannedWeek < metrics.weekIndex));
  const openTasks = weekTasks.filter((task) => task.status === 'todo');
  const doneThisWeek = weekTasks.filter((task) => task.status === 'done');
  const next = metrics.nextEntry;
  const nextInWeek = next && weekTasks.some((task) => task.id === next.task.id) ? next : null;
  const shown = nextInWeek || next;

  return (
    <main className="view view-today">
      <header className="view-head">
        <div>
          <p className="eyebrow">TODAY / {formatCN(new Date(), true)}</p>
          <h1>今天，走下一步。</h1>
          <p className="view-lede">
            当前第 {metrics.weekIndex} 周，计划 {plan.weeklyHours} 小时。
            {openTasks.length ? `本周还有 ${openTasks.length} 项待完成。` : weekTasks.length ? '本周任务已清空。' : '本周没有排任务，可以去路线里调整。'}
          </p>
        </div>
        <div className="view-head-actions">
          <button className="btn btn-ghost btn-sm" type="button" onClick={() => openDialog({ type: 'goal' })}><Icon name="target" size={14} /> 修改目标</button>
          <button className="btn btn-ghost btn-sm" type="button" onClick={() => openDialog({ type: 'feedback' })}><Icon name="refresh" size={14} /> 记录反馈</button>
          <button className="btn btn-primary btn-sm" type="button" onClick={() => setTab('route')}><Icon name="route" size={14} /> 查看路线</button>
        </div>
      </header>

      <DeadlineNote plan={plan} />

      <section className="today-grid" aria-label="今日执行面板">
        <div className="today-main">
          {shown ? (
            <article className="focus-card today-focus">
              <div className="focus-top">
                <span className="focus-kicker">NEXT MOVE / 下一步</span>
                <span className="focus-week">第 {shown.task.plannedWeek} 周</span>
              </div>
              <p className="focus-stage">STAGE {String(shown.stage.index).padStart(2, '0')} · {shown.stage.title}</p>
              <h2>{shown.task.title}</h2>
              <p className="focus-meta">{shown.task.hours} 小时 · {shown.task.output}</p>
              <div className="focus-actions">
                <button className="btn" type="button" onClick={() => toggleTask(shown.task.id)}>
                  标记完成 <span aria-hidden="true">✓</span>
                </button>
                <button className="btn focus-secondary" type="button" onClick={() => openDrawer(shown.task.id)}>
                  查看任务档案
                </button>
              </div>
              <p className="focus-foot">完成标准：{shown.task.acceptance}</p>
            </article>
          ) : (
            <article className="focus-card today-focus is-complete">
              <div className="focus-top">
                <span className="focus-kicker">ROUTE COMPLETE / 抵达</span>
                <span className="focus-week">已结业</span>
              </div>
              <h2>你已经走完这条路线。</h2>
              <p className="focus-meta">回头写一段复盘，决定下一段要去哪里。</p>
              <div className="focus-actions">
                <button className="btn" type="button" onClick={() => setTab('review')}>写一段复盘 <span aria-hidden="true">↗</span></button>
              </div>
              <span className="focus-done">✓ {plan.totalWeeks} 周 · {plan.taskCount} 个任务全部完成</span>
            </article>
          )}

          <section className="panel week-panel">
            <div className="panel-head">
              <div>
                <span className="side-kicker">THIS WEEK / 本周清单</span>
                <h2>第 {metrics.weekIndex} 周 · {weekTasks.length} 项</h2>
              </div>
              <span className={`status-pill status-${metrics.status}`}>{status.label}</span>
            </div>
            {weekTasks.length ? (
              <div className="task-list">
                {weekTasks.map((task) => (
                  <TaskRow key={task.id} task={task} onToggle={toggleTask} onOpen={openDrawer} showWeek={false} />
                ))}
              </div>
            ) : shown ? (
              <div className="empty-inline">
                <p>这一周是空档。下一项是第 {shown.task.plannedWeek} 周的「{shown.task.title}」。</p>
                <button className="mini-link" type="button" onClick={reschedule}>提前到本周开始 →</button>
              </div>
            ) : (
              <div className="empty-inline">
                <p>这一周还没有分配任务。</p>
                <button className="mini-link" type="button" onClick={() => setTab('route')}>去路线里重排或添加任务 →</button>
              </div>
            )}
            <div className="week-summary">
              <span>已完成 {doneThisWeek.length} / {weekTasks.length}</span>
              <span>{doneThisWeek.reduce((sum, task) => sum + task.hours, 0).toFixed(1)}h / {weekTasks.reduce((sum, task) => sum + task.hours, 0).toFixed(1)}h</span>
              <span>{status.hint}</span>
            </div>
          </section>
        </div>

        <aside className="today-side">
          <section className="side-card status-card">
            <div className="side-head">
              <span className="side-kicker">CURRENT STATUS</span>
              <span className="side-live"><span className="dot" />LIVE</span>
            </div>
            <div className="status-main">
              <ProgressRing percent={metrics.percent} />
              <div className="status-copy">
                <div className="status-label">{status.label.toUpperCase()} / {metrics.status === 'done' ? 'FINISH' : 'ON ROUTE'}</div>
                <div className="status-stage">{metrics.currentStage ? metrics.currentStage.title : '路线已完成'}</div>
                <div className="status-stage-sub">{status.hint}</div>
              </div>
            </div>
            <div className="mini-stats">
              <div className="mini-stat"><strong>{metrics.doneTasks}/{plan.taskCount}</strong><span>任务完成</span></div>
              <div className="mini-stat"><strong>{metrics.doneHours}<small>h</small></strong><span>已投入</span></div>
              <div className="mini-stat"><strong>{metrics.weekIndex}<small>/{plan.totalWeeks}</small></strong><span>当前周</span></div>
            </div>
            <div className="status-foot">
              <span>预计 {formatCN(metrics.finishDate, true)} 完成</span>
              <button className="mini-link" type="button" onClick={() => openDialog({ type: 'analysis' })}>查看判读依据 →</button>
            </div>
            {hasBacklog ? (
              <button className="btn btn-ghost btn-sm reflow-btn" type="button" onClick={reschedule}>
                <Icon name="refresh" size={14} /> 从本周重排剩余任务
              </button>
            ) : null}
          </section>

          <section className="side-card">
            <div className="side-head">
              <span className="side-kicker">ACTIVITY / 最近 28 天</span>
              <span className="side-live">{metrics.doneTasks} DONE</span>
            </div>
            <Heatmap plan={plan} days={28} />
            <div className="side-footnote">每格是一个自然日；颜色越深，完成的任务越多。完成任务时会记录时间，可用于周复盘。</div>
          </section>

          <section className="feedback-card">
            <span className="side-kicker">FEEDBACK / 调整节奏</span>
            <h3>路线可以随时改。</h3>
            <p>太快、太难、时间变少，都不用推翻重来。选一个最接近现在的感受，系统会重排。</p>
            <div className="feedback-quick">
              <button className="feedback-chip" type="button" onClick={() => openDialog({ type: 'feedback', kind: 'pace_fast' })}>节奏太快</button>
              <button className="feedback-chip" type="button" onClick={() => openDialog({ type: 'feedback', kind: 'too_hard' })}>内容太难</button>
              <button className="feedback-chip" type="button" onClick={() => openDialog({ type: 'feedback', kind: 'less_time' })}>时间变少</button>
              <button className="feedback-chip" type="button" onClick={() => openDialog({ type: 'feedback', kind: 'too_easy' })}>想更挑战</button>
            </div>
            <button className="btn btn-ghost feedback-more" type="button" onClick={() => openDialog({ type: 'feedback' })}>写下具体反馈</button>
          </section>
        </aside>
      </section>
    </main>
  );
}
