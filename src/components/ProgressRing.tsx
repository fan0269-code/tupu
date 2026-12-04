import type { CSSProperties } from 'react';

export function ProgressRing({ percent, label = 'DONE' }: { percent: number; label?: string }) {
  const value = Math.max(0, Math.min(100, Math.round(percent)));
  return (
    <div className="progress-ring" style={{ '--p': value } as CSSProperties} role="img" aria-label={`总进度 ${value}%`}>
      <span className="ring-center">
        <strong>{value}<span aria-hidden="true">%</span></strong>
        <small>{label}</small>
      </span>
    </div>
  );
}
