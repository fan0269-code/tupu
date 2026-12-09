import { useState } from 'react';
import { useStore } from '../state/store';
import { currentWeekTasks, planMetrics, planStatusCopy } from '../domain/plan';
import { formatMinutes } from '../domain/feedback';
import { formatCN } from '../lib/date';
import { downloadReviewCalendar } from '../lib/reviewCalendar';
import { Icon } from '../components/Icon';
import { Heatmap } from '../components/Heatmap';

const ADJUSTMENTS = [
  { value: 'less', label: '下周减量', hint: '把每周投入降到 75%，先保住连续性' },
  { value: 'keep', label: '保持节奏', hint: '任务量与投入不变，继续推进' },
  { value: 'more', label: '下周加量', hint: '每周增加 1 小时，适合进度超前' },
  { value: 'rebalance', label: '重新分配', hint: '总量不变，必做的未完成任务排在可选题前面，再重排后续周' },
  { value: 'goal', label: '调整目标', hint: '结果或水平变了，重算整条路线' },
] as const;

const ADJUSTMENT_LABEL: Record<string, string> = {
  less: '减量',
  keep: '保持',
  more: '加量',
  rebalance: '重排',
  goal: '改目标',
};

export function Review() {
  const plan = useStore((state) => state.plan);
  const reviews = useStore((state) => state.reviews);
  const revisions = useStore((state) => state.revisions);
  const submitReview = useStore((state) => state.submitReview);
  const undoRevision = useStore((state) => state.undoRevision);
  const openDialog = useStore((state) => state.openDialog);

  const [blockers, setBlockers] = useState('');
  const [win, setWin] = useState('');
  const [adjustment, setAdjustment] = useState<typeof ADJUSTMENTS[number]['value']>('keep');
  const [saved, setSaved] = useState(false);
  const [minutes, setMinutes] = useState('');

  if (!plan) return null;
  const metrics = planMetrics(plan);
  const status = planStatusCopy(metrics.status);
  const weekTasks = currentWeekTasks(plan);
  const doneTasks = weekTasks.filter((task) => task.status === 'done');
  const skippedTasks = weekTasks.filter((task) => task.status === 'skipped');
  const plannedHours = weekTasks.reduce((sum, task) => sum + task.hours, 0);
  const actualMinutes = doneTasks.reduce((sum, task) => sum + (task.actualMinutes || Math.round(task.hours * 60)), 0);
  const minutesValue = minutes === '' ? String(actualMinutes) : minutes;
  const completion = weekTasks.length ? Math.round((doneTasks.length / weekTasks.length) * 100) : 0;
  const suggestion = completion >= 80 ? '进度不错，可以考虑保持或小幅加量。' : completion >= 45 ? '大致按计划推进，保持节奏即可。' : '完成率偏低，建议减量或重排，而不是硬扛。';

  return (
    <main className="view view-review">
      <header className="view-head">
        <div>
          <p className="eyebrow">REVIEW / 第 {metrics.weekIndex} 周复盘</p>
          <h1>把这一周，收进路线里。</h1>
          <p className="view-lede">计划 {plannedHours.toFixed(1)} 小时，完成 {doneTasks.length}/{weekTasks.length} 项，记录投入 {formatMinutes(actualMinutes)}。复盘只记录事实，调整由下一周执行。</p>
        </div>
        <div className="view-head-actions">
          <button className="btn btn-ghost btn-sm" type="button" onClick={() => openDialog({ type: 'feedback' })}><Icon name="refresh" size={14} /> 反馈重排</button>
          <button className="btn btn-ghost btn-sm" type="button" onClick={() => openDialog({ type: 'goal' })}><Icon name="target" size={14} /> 修改目标</button>
        </div>
      </header>

      <section className="review-stats stats-band" aria-label="本周数据">
        <div className="stat"><span className="stat-label">WEEK PROGRESS</span><span className="stat-value">{completion}<small>%</small></span><span className="stat-sub">本周完成率</span></div>
        <div className="stat"><span className="stat-label">PLANNED</span><span className="stat-value">{plannedHours.toFixed(1)}<small>h</small></span><span className="stat-sub">计划投入</span></div>
        <div className="stat"><span className="stat-label">ACTUAL</span><span className="stat-value">{(actualMinutes / 60).toFixed(1)}<small>h</small></span><span className="stat-sub">记录投入</span></div>
        <div className="stat"><span className="stat-label">ROUTE TOTAL</span><span className="stat-value">{metrics.percent}<small>%</small></span><span className="stat-sub">{status.label}</span></div>
      </section>

      <div className="review-grid">
        <section className="panel review-form-panel">
          <div className="panel-head">
            <div>
              <span className="side-kicker">WEEKLY LOG / 本周记录</span>
              <h2>这一周发生了什么？</h2>
            </div>
            <span className={`status-pill status-${metrics.status}`}>{status.label}</span>
          </div>
          <p className="review-hint">{suggestion}</p>

          <label className="field-label" htmlFor="reviewWin">做成了什么 / 什么方法有效</label>
          <textarea
            id="reviewWin"
            className="modal-textarea"
            rows={3}
            value={win}
            onChange={(event) => { setWin(event.target.value); setSaved(false); }}
            placeholder="例如：把练习拆成 30 分钟一段后，能连续做三天。"
          />

          <label className="field-label review-label" htmlFor="reviewBlockers">最大的卡点</label>
          <textarea
            id="reviewBlockers"
            className="modal-textarea"
            rows={3}
            value={blockers}
            onChange={(event) => { setBlockers(event.target.value); setSaved(false); }}
            placeholder="例如：环境配置总出错；下班后没有整块时间；任务说明太空。"
          />

          <div className="review-minutes">
            <label className="field-label" htmlFor="reviewMinutes">本周实际投入（分钟）</label>
            <input
              id="reviewMinutes"
              className="input-line"
              type="number"
              min="0"
              step="15"
              value={minutesValue}
              onChange={(event) => setMinutes(event.target.value)}
            />
            <span className="hint-text">默认取已记录的任务时间；可以手动修正。</span>
          </div>

          <fieldset className="review-adjust">
            <legend className="field-label">下周怎么走</legend>
            <div className="feedback-options">
              {ADJUSTMENTS.map((option) => (
                <div className="feedback-option" key={option.value}>
                  <input
                    id={`adjust-${option.value}`}
                    type="radio"
                    name="adjustment"
                    value={option.value}
                    checked={adjustment === option.value}
                    onChange={() => { setAdjustment(option.value); setSaved(false); }}
                  />
                  <label htmlFor={`adjust-${option.value}`}>
                    <span className="option-glyph">{option.value === 'less' ? '↓' : option.value === 'more' ? '↑' : option.value === 'goal' ? '◎' : option.value === 'rebalance' ? '⇄' : '='}</span>
                    <span><strong>{option.label}</strong><small>{option.hint}</small></span>
                  </label>
                </div>
              ))}
            </div>
          </fieldset>

          <div className="review-actions">
            <span className="assess-hint">{saved ? '已保存，可以继续修改后再保存。' : '保存后会生成一条修订记录，可撤销一次。'}</span>
            <div className="review-action-buttons">
              <button
                className="btn btn-ghost"
                type="button"
                onClick={() => downloadReviewCalendar(plan.headline)}
              >
                <Icon name="calendar" size={14} /> 导出日历提醒
              </button>
              <button
                className="btn btn-primary"
                type="button"
                onClick={() => {
                  if (adjustment === 'goal') {
                    openDialog({ type: 'goal' });
                    return;
                  }
                  submitReview({ blockers, win, actualMinutes: Math.max(0, Number(minutesValue) || 0), adjustment });
                  setSaved(true);
                }}
              >
                保存本周复盘 <span className="arrow" aria-hidden="true">↗</span>
              </button>
            </div>
          </div>
        </section>

        <aside className="review-side">
          <section className="side-card">
            <div className="side-head">
              <span className="side-kicker">WEEK DETAIL / 本周明细</span>
              <span className="side-live">{skippedTasks.length} SKIPPED</span>
            </div>
            <div className="review-task-list">
              {weekTasks.map((task) => (
                <div className={`review-task ${task.status}`} key={task.id}>
                  <span className="review-task-mark">{task.status === 'done' ? '✓' : task.status === 'skipped' ? '—' : '○'}</span>
                  <span className="review-task-title">{task.title}</span>
                </div>
              ))}
              {!weekTasks.length ? <p className="rev-empty">本周没有排任务。</p> : null}
            </div>
          </section>

          <section className="side-card">
            <div className="side-head">
              <span className="side-kicker">28 DAYS / 执行密度</span>
            </div>
            <Heatmap plan={plan} days={28} />
          </section>
        </aside>
      </div>

      <div className="review-history-grid">
        <section className="panel">
          <div className="panel-head">
            <div><span className="side-kicker">HISTORY / 历史复盘</span><h2>{reviews.length ? `${reviews.length} 次记录` : '还没有复盘'}</h2></div>
          </div>
          {reviews.length ? (
            <div className="history-list">
              {reviews.map((review) => (
                <article className="history-item" key={review.id}>
                  <div className="history-top">
                    <span className="mono">{formatCN(review.weekStart, true)}</span>
                    <span className="history-adjust">{ADJUSTMENT_LABEL[review.adjustment]}</span>
                  </div>
                  <p className="history-hours">计划 {review.plannedHours.toFixed(1)}h · 实际 {formatMinutes(review.actualMinutes)} · 完成 {review.completedTaskIds.length}/{review.plannedTaskIds.length}</p>
                  {review.win ? <p className="history-note">有效：{review.win}</p> : null}
                  {review.blockers ? <p className="history-note">卡点：{review.blockers}</p> : null}
                </article>
              ))}
            </div>
          ) : (
            <p className="rev-empty">保存一次本周复盘后，这里会形成你的执行档案。</p>
          )}
        </section>

        <section className="panel">
          <div className="panel-head">
            <div><span className="side-kicker">REVISIONS / 修订日志</span><h2>{revisions.length ? `${revisions.length} 次调整` : '还没有调整'}</h2></div>
          </div>
          {revisions.length ? (
            <div className="rev-list">
              {revisions.map((revision) => (
                <div className="rev-item" key={revision.id}>
                  <span className="rev-dot" />
                  <div>
                    <p className="rev-title">{revision.title}</p>
                    <p className="rev-detail">{revision.beforeSummary} → {revision.afterSummary}</p>
                    <p className="rev-date">{formatCN(revision.at.slice(0, 10), true)} · {revision.detail.slice(0, 80)}</p>
                    {revision.snapshot ? (
                      <button className="mini-link" type="button" onClick={() => undoRevision(revision.id)}><Icon name="undo" size={12} /> 撤销这次修订</button>
                    ) : null}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="rev-empty">反馈、改目标或 AI 调整都会记在这里，并保留可恢复的快照。</p>
          )}
        </section>
      </div>
    </main>
  );
}
