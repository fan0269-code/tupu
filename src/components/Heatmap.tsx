import { activityStats } from '../domain/plan';
import type { Plan } from '../domain/types';

export function Heatmap({ plan, days = 28 }: { plan: Plan; days?: number }) {
  const stats = activityStats(plan, days);
  const max = Math.max(1, ...stats.days.map((day) => day.count));
  const first = stats.days[0];
  const leading = first ? (new Date(`${first.key}T00:00:00`).getDay() + 6) % 7 : 0;
  return (
    <div className="heatmap-wrap">
      <div className="heatmap" role="img" aria-label={`最近 ${days} 天完成记录，共 ${stats.weekTotal} 项`}>
        {Array.from({ length: leading }, (_, index) => (
          <span key={`blank-${index}`} className="heatmap-cell is-empty" aria-hidden="true" />
        ))}
        {stats.days.map((day) => {
          const level = day.count === 0 ? 0 : Math.min(4, Math.ceil((day.count / max) * 4));
          return (
            <span
              key={day.key}
              className={`heatmap-cell level-${level} ${day.today ? 'is-today' : ''}`}
              title={`${day.key} · 周${day.label} · ${day.count} 项 · ${day.minutes} 分钟`}
            />
          );
        })}
      </div>
      <div className="heatmap-legend">
        <span>{days} 天</span>
        <span className="heatmap-scale" aria-hidden="true"><i className="level-0" /><i className="level-1" /><i className="level-2" /><i className="level-3" /><i className="level-4" /></span>
        <span>连续 {stats.streak} 天</span>
      </div>
    </div>
  );
}
