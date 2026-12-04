import { TASK_TYPE_LABEL, type Task } from '../domain/types';
import { Icon } from './Icon';

export function TaskRow({
  task,
  onToggle,
  onOpen,
  showWeek = true,
}: {
  task: Task;
  onToggle: (id: string) => void;
  onOpen: (id: string) => void;
  showWeek?: boolean;
}) {
  const label = TASK_TYPE_LABEL[task.type];
  return (
    <div className={`task ${task.status === 'done' ? 'is-done' : ''} ${task.status === 'skipped' ? 'is-skipped' : ''}`}>
      <label className="task-check-label" aria-label={`${task.status === 'done' ? '取消完成' : '标记完成'}：${task.title}`}>
        <input
          type="checkbox"
          checked={task.status === 'done'}
          onChange={() => onToggle(task.id)}
        />
        <span className="task-check" aria-hidden="true" />
      </label>
      <button className="task-main task-open-btn" type="button" onClick={() => onOpen(task.id)}>
        <span className="task-title">{task.title}</span>
        <span className="task-meta">
          <span className="task-type" data-type={label}>{label}</span>
          <span>{task.hours}h</span>
          {showWeek ? <span>第 {task.plannedWeek || 1} 周</span> : null}
          {task.status === 'done' ? <span>· 已完成</span> : null}
          {task.status === 'skipped' ? <span>· 已跳过</span> : null}
          {task.optional ? <span>· 可选</span> : null}
        </span>
      </button>
      <button className="task-open-icon" type="button" onClick={() => onOpen(task.id)} aria-label={`查看任务详情：${task.title}`}>
        <Icon name="arrow" size={13} />
      </button>
    </div>
  );
}
