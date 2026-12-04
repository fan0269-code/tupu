import { useEffect, useMemo, useState } from 'react';
import { useStore } from '../state/store';
import { TASK_TYPE_LABEL } from '../domain/types';
import { formatMinutes } from '../domain/feedback';
import { Drawer } from './Drawer';
import { Icon } from './Icon';

export function TaskDrawer() {
  const taskId = useStore((state) => state.drawerTaskId);
  const plan = useStore((state) => state.plan);
  const close = useStore((state) => state.closeDrawer);
  const toggleTask = useStore((state) => state.toggleTask);
  const skipTask = useStore((state) => state.skipTask);
  const saveTask = useStore((state) => state.saveTask);
  const sendFeedback = useStore((state) => state.sendFeedback);

  const entry = useMemo(() => {
    if (!plan || !taskId) return null;
    for (const stage of plan.stages) {
      const task = stage.tasks.find((item) => item.id === taskId);
      if (task) return { stage, task };
    }
    return null;
  }, [plan, taskId]);

  const [notes, setNotes] = useState('');
  const [minutes, setMinutes] = useState('0');
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const [now, setNow] = useState(Date.now());

  useEffect(() => {
    if (!entry) return;
    setNotes(entry.task.notes || '');
    setMinutes(String(entry.task.actualMinutes || 0));
    setStartedAt(null);
  }, [entry?.task.id]);

  useEffect(() => {
    if (!startedAt) return;
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [startedAt]);

  if (!entry) return null;
  const { stage, task } = entry;
  const runningMinutes = startedAt ? Math.max(0, Math.round((now - startedAt) / 60000)) : 0;
  const displayMinutes = (Number(minutes) || 0) + runningMinutes;

  const stopTimer = () => {
    if (!startedAt) return;
    const extra = Math.max(1, Math.round((Date.now() - startedAt) / 60000));
    const total = (Number(minutes) || 0) + extra;
    setMinutes(String(total));
    setStartedAt(null);
    saveTask(task.id, { actualMinutes: total, actualSource: 'timer' });
  };

  return (
    <Drawer open={Boolean(taskId)} onClose={close} label={`任务：${task.title}`}>
      <div className="drawer-body">
        <p className="eyebrow">STAGE {String(stage.index).padStart(2, '0')} / {stage.title}</p>
        <h2 className="drawer-title">{task.title}</h2>
        <div className="drawer-tags">
          <span className="task-type" data-type={TASK_TYPE_LABEL[task.type]}>{TASK_TYPE_LABEL[task.type]}</span>
          <span>预计 {task.hours} 小时</span>
          <span>第 {task.plannedWeek || 1} 周</span>
          <span>{task.status === 'done' ? '已完成' : task.status === 'skipped' ? '已跳过' : '待完成'}</span>
        </div>

        <section className="drawer-section">
          <h3>为什么做</h3>
          <p>{task.detail}</p>
        </section>
        <section className="drawer-section">
          <h3>产出物</h3>
          <p>{task.output}</p>
        </section>
        <section className="drawer-section drawer-acceptance">
          <h3>完成标准</h3>
          <p>{task.acceptance}</p>
        </section>

        <section className="drawer-section">
          <h3>时间记录</h3>
          <div className="time-row">
            <div>
              <strong>{displayMinutes ? formatMinutes(displayMinutes) : '还没有记录'}</strong>
              <span className="drawer-hint">预计 {task.hours} 小时；可以手动补记，也可以计时。</span>
            </div>
            <button className={`btn btn-sm ${startedAt ? 'btn-primary' : 'btn-ghost'}`} type="button" onClick={startedAt ? stopTimer : () => setStartedAt(Date.now())}>
              <Icon name="clock" size={14} /> {startedAt ? '结束并记录' : '开始计时'}
            </button>
          </div>
          <label className="field-label drawer-label" htmlFor="taskMinutes">已投入分钟</label>
          <div className="time-input-row">
            <input
              id="taskMinutes"
              className="input-line"
              type="number"
              min="0"
              step="5"
              value={minutes}
              onChange={(event) => setMinutes(event.target.value)}
              onBlur={() => saveTask(task.id, { actualMinutes: Number(minutes) || 0, actualSource: 'manual' })}
            />
            <span className="mono">分钟</span>
          </div>
        </section>

        <section className="drawer-section">
          <label className="field-label drawer-label" htmlFor="taskNotes">笔记 / 卡点</label>
          <textarea
            id="taskNotes"
            className="modal-textarea"
            rows={4}
            value={notes}
            placeholder="写下关键步骤、报错、灵感或下次继续的位置……"
            onChange={(event) => setNotes(event.target.value)}
            onBlur={() => saveTask(task.id, { notes })}
          />
        </section>

        <div className="drawer-actions">
          <button className={`btn ${task.status === 'done' ? 'btn-ghost' : 'btn-primary'}`} type="button" onClick={() => toggleTask(task.id)}>
            <Icon name="check" size={15} /> {task.status === 'done' ? '取消完成' : '标记完成'}
          </button>
          <button className="btn btn-ghost btn-sm" type="button" onClick={() => skipTask(task.id)}>
            <Icon name="skip" size={14} /> 跳过
          </button>
        </div>

        <div className="drawer-feedback">
          <span className="side-kicker">TASK FEEDBACK</span>
          <div className="feedback-quick">
            <button className="feedback-chip" type="button" onClick={() => sendFeedback('task_hard', '', task.id)}>这个任务太难</button>
            <button className="feedback-chip" type="button" onClick={() => sendFeedback('task_easy', '', task.id)}>这个任务太简单</button>
            <button className="feedback-chip" type="button" onClick={() => sendFeedback('split_task', '', task.id)}>拆成两步</button>
          </div>
          {task.optional ? (
            <button className="mini-link danger-link" type="button" onClick={() => sendFeedback('remove_task', '', task.id)}>
              <Icon name="trash" size={13} /> 移除这个可选任务
            </button>
          ) : null}
        </div>
      </div>
    </Drawer>
  );
}
