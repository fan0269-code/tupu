import { useStore } from '../state/store';
import { deadlinePressure } from '../domain/plan';
import type { Plan } from '../domain/types';
import { Icon } from './Icon';

export function DeadlineNote({ plan }: { plan: Plan }) {
  const openDialog = useStore((state) => state.openDialog);
  const pressure = deadlinePressure(plan);
  if (!pressure) return null;
  return (
    <div className="deadline-note" role="status">
      <Icon name="alert" size={14} />
      <p>
        按当前节奏，剩余任务还需 <strong>{pressure.remainingPlanWeeks} 周</strong>，晚于你设定的 {pressure.deadlineWeeks} 周。
        剩余 {pressure.remainingHours} 小时；若严格按期完成，约需每周 {pressure.neededWeeklyHours} 小时（当前 {plan.weeklyHours} 小时）。
        {pressure.aggregateFits ? ' 部分空档来自阶段之间的整周边界。' : ''}
        {' '}系统不会自动改动投入，你可以调整目标，或做一次反馈重排。
      </p>
      <button className="mini-link" type="button" onClick={() => openDialog({ type: 'goal' })}>调整目标</button>
    </div>
  );
}
