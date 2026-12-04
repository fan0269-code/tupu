import { useState } from 'react';
import type { Plan, Stage } from '../domain/types';
import { stageWeekRange } from '../domain/plan';
import { Icon } from '../components/Icon';
import { TaskRow } from '../components/TaskRow';
import { RubricTable } from '../components/RubricTable';

const RATING_LABEL = ['', '合格', '熟练', '精通'];

export function StageCard({
  plan,
  stage,
  open,
  isCurrent,
  onToggle,
  onToggleTask,
  onOpenTask,
  onAssess,
  onAddTask,
}: {
  plan: Plan;
  stage: Stage;
  open: boolean;
  isCurrent: boolean;
  onToggle: () => void;
  onToggleTask: (id: string) => void;
  onOpenTask: (id: string) => void;
  onAssess: (stageId: string, ratings: number[], note: string) => void;
  onAddTask: (stageId: string, title: string, hours: number) => void;
}) {
  const [ratings, setRatings] = useState<number[]>(() => plan.assessments[stage.id]?.ratings || stage.rubric.map(() => 0));
  const [note, setNote] = useState(() => plan.assessments[stage.id]?.note || '');
  const [newTitle, setNewTitle] = useState('');
  const [newHours, setNewHours] = useState('1');
  const [adding, setAdding] = useState(false);

  const done = stage.tasks.filter((task) => task.status === 'done').length;
  const percent = stage.tasks.length ? Math.round((done / stage.tasks.length) * 100) : 0;
  const isDone = stage.tasks.every((task) => task.status !== 'todo');
  const range = stageWeekRange(plan, stage.index - 1);
  const saved = plan.assessments[stage.id];

  const setRating = (index: number, value: number) => {
    setRatings((current) => {
      const next = current.slice();
      next[index] = value;
      return next;
    });
  };

  return (
    <article
      className={`stage ${isDone ? 'is-done' : ''} ${isCurrent ? 'is-current' : ''} ${open ? 'is-open' : ''} ${stage.index === plan.stages.length ? 'is-final' : ''}`}
      id={stage.id}
      aria-labelledby={`stage-title-${stage.id}`}
    >
      <div className="stage-rail" aria-hidden="true">
        <span className="stage-node">{isDone ? '✓' : String(stage.index).padStart(2, '0')}</span>
      </div>
      <div className="stage-card">
        <button className="stage-toggle" type="button" onClick={onToggle} aria-expanded={open} aria-controls={`stage-body-${stage.id}`}>
          <span className="stage-title-wrap">
            <span className="stage-kicker">
              {isCurrent ? <span className="live-dot" /> : null}
              STAGE {String(stage.index).padStart(2, '0')} / {isDone ? <span className="done-mark">已完成</span> : isCurrent ? '进行中' : '未开始'}
            </span>
            <h3 id={`stage-title-${stage.id}`}>{stage.title}</h3>
            <span className="stage-tagline">{stage.tagline}</span>
          </span>
          <span className="stage-meta">
            <span>{stage.weeks} 周</span><i /><span>{stage.hours}h</span><i /><span>{done}/{stage.tasks.length} 任务</span>
          </span>
          <span className="chevron"><Icon name="chevron" size={14} /></span>
        </button>
        <div className="stage-progress" aria-hidden="true"><span style={{ width: `${percent}%` }} /></div>

        <div className="stage-body" id={`stage-body-${stage.id}`} hidden={!open}>
          <div className="stage-divider" />
          <p className="stage-summary">{stage.why}</p>
          <div className="stage-goal">
            <span className="stage-goal-label">阶段目标</span>
            <p>{stage.objective}</p>
          </div>

          <div className="stage-concepts">
            <span className="stage-goal-label">核心概念</span>
            <div className="concept-row">
              {stage.concepts.map((concept) => <span className="concept" key={concept}>{concept}</span>)}
            </div>
          </div>

          <div className="stage-task-head">
            <span className="stage-goal-label">任务</span>
            <span className="stage-task-hint">{range.weeks}</span>
          </div>
          <div className="task-list">
            {stage.tasks.map((task) => (
              <TaskRow key={task.id} task={task} onToggle={onToggleTask} onOpen={onOpenTask} />
            ))}
          </div>

          <div className="stage-add">
            {adding ? (
              <form
                className="add-task-form"
                onSubmit={(event) => {
                  event.preventDefault();
                  onAddTask(stage.id, newTitle, Number(newHours) || 1);
                  setNewTitle('');
                  setNewHours('1');
                  setAdding(false);
                }}
              >
                <label className="sr-only" htmlFor={`add-title-${stage.id}`}>任务标题</label>
                <input
                  id={`add-title-${stage.id}`}
                  className="input-line"
                  value={newTitle}
                  onChange={(event) => setNewTitle(event.target.value)}
                  placeholder="补充一个具体任务"
                  autoFocus
                />
                <label className="sr-only" htmlFor={`add-hours-${stage.id}`}>预计小时</label>
                <input
                  id={`add-hours-${stage.id}`}
                  className="input-line add-hours"
                  type="number"
                  min="0.5"
                  max="12"
                  step="0.5"
                  value={newHours}
                  onChange={(event) => setNewHours(event.target.value)}
                />
                <button className="btn btn-primary btn-sm" type="submit">加入</button>
                <button className="btn btn-quiet btn-sm" type="button" onClick={() => setAdding(false)}>取消</button>
              </form>
            ) : (
              <button className="mini-link" type="button" onClick={() => setAdding(true)}><Icon name="plus" size={13} /> 添加自己的任务</button>
            )}
          </div>

          <div className="stage-deliverable">
            <span className="stage-goal-label">阶段产出</span>
            <p>{stage.deliverable}</p>
          </div>

          <div className="stage-rubric">
            <div className="rubric-head">
              <span className="stage-goal-label">精通度评估</span>
              <span className="rubric-note">合格 / 熟练 / 精通</span>
            </div>
            <RubricTable rows={stage.rubric} />
          </div>

          <div className="checkpoint">
            <span className="checkpoint-label">CHECKPOINT / 过关检查</span>
            <p>{stage.checkpoint.prompt}</p>
            <span className="checkpoint-hint">证据提示：{stage.checkpoint.evidenceHint}</span>
          </div>

          <details className="assess" open={Boolean(saved)}>
            <summary>阶段自评 {saved ? '· 已保存' : ''}</summary>
            <div className="assess-grid">
              {stage.rubric.map((row, index) => (
                <div className="assess-row" key={row.criterion}>
                  <span className="assess-criterion">{row.criterion}</span>
                  <div className="assess-options" role="group" aria-label={`${row.criterion} 自评`}>
                    {[1, 2, 3].map((value) => (
                      <button
                        key={value}
                        className={`assess-chip ${(ratings[index] || 0) === value ? 'is-active' : ''}`}
                        type="button"
                        aria-pressed={(ratings[index] || 0) === value}
                        onClick={() => setRating(index, value)}
                      >
                        {RATING_LABEL[value]}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
            <label className="sr-only" htmlFor={`assess-note-${stage.id}`}>自评备注</label>
            <textarea
              id={`assess-note-${stage.id}`}
              className="modal-textarea assess-note"
              rows={2}
              value={note}
              placeholder="写下你的证据：做成了什么、卡在哪里……"
              onChange={(event) => setNote(event.target.value)}
            />
            <div className="assess-actions">
              <span className="assess-hint">自评只记录你的判断，不会自动跳过任务。</span>
              <button className="btn btn-ghost btn-sm" type="button" onClick={() => onAssess(stage.id, ratings, note)}>保存自评</button>
            </div>
          </details>

          <div className="stage-dates">
            <span>{range.weeks}</span>
            <span className="stage-open-hint">{stage.tasks.some((task) => task.addedBy === 'ai') ? '含 AI 调整任务' : '任务均可单独打开记录'}</span>
          </div>
        </div>
      </div>
    </article>
  );
}
