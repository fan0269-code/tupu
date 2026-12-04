import { useState } from 'react';
import { useStore } from '../../state/store';
import { Modal } from '../../components/Modal';
import { Icon } from '../../components/Icon';

export function AIDiffDialog({ mode }: { mode: 'analysis' | 'route' }) {
  const analysisDiff = useStore((state) => state.aiAnalysisDiff);
  const routeDiff = useStore((state) => state.aiRouteDiff);
  const routePatch = useStore((state) => state.aiRoutePatch);
  const applyAnalysis = useStore((state) => state.applyAiAnalysis);
  const applyRoute = useStore((state) => state.applyAiRoute);
  const closeDialog = useStore((state) => state.closeDialog);
  const [selected, setSelected] = useState<Set<string | number>>(() => {
    if (mode === 'analysis') return new Set(analysisDiff.filter((item) => item.accepted).map((item) => item.id));
    return new Set(routeDiff.filter((item) => item.valid && item.accepted).map((item) => item.index));
  });

  const items = mode === 'analysis' ? analysisDiff : routeDiff;
  const toggle = (key: string | number) => {
    setSelected((current) => {
      const next = new Set(current);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const apply = () => {
    if (mode === 'analysis') applyAnalysis(Array.from(selected) as string[]);
    else applyRoute(Array.from(selected) as number[]);
  };

  return (
    <Modal
      open
      wide
      eyebrow={mode === 'analysis' ? 'AI / ANALYSIS DIFF' : 'AI / ROUTE DIFF'}
      title={mode === 'analysis' ? 'AI 读出了这些差异。' : 'AI 建议这样调整路线。'}
      onClose={closeDialog}
      foot={(
        <>
          <span className="foot-note">只有勾选的{ mode === 'analysis' ? '字段' : '操作'}会写入。AI 不会自动修改路线。</span>
          <button className="btn btn-ghost" type="button" onClick={closeDialog}>保留规则结果</button>
          <button className="btn btn-primary" type="button" onClick={apply} disabled={selected.size === 0}>
            应用 {selected.size} 项
          </button>
        </>
      )}
    >
      <p className="modal-lede">
        {mode === 'analysis'
          ? 'AI 只补充它更有把握的判读字段。逐项确认后再合并；未勾选的字段保持规则结果。'
          : routePatch?.summary || 'AI 返回一组操作，先检查增删改，再决定是否应用。已完成任务不会被删除。'}
      </p>

      {items.length === 0 ? (
        <div className="empty-inline">
          <p>AI 没有提出可应用的差异，规则结果保持不变。</p>
        </div>
      ) : null}

      {mode === 'analysis' ? (
        <div className="diff-list">
          {analysisDiff.map((item) => (
            <label className={`diff-item ${selected.has(item.id) ? 'is-selected' : ''}`} key={item.id}>
              <input type="checkbox" checked={selected.has(item.id)} onChange={() => toggle(item.id)} />
              <span className="diff-check" aria-hidden="true"><Icon name="check" size={12} /></span>
              <span className="diff-body">
                <span className="diff-label">{item.label}{item.confidence ? <em>{Math.round(item.confidence * 100)}% 置信</em> : null}</span>
                <span className="diff-values"><span className="diff-before">{item.before}</span><span className="diff-arrow">→</span><span className="diff-after">{item.after}</span></span>
                {item.evidence ? <span className="diff-evidence">依据：{item.evidence}</span> : null}
              </span>
            </label>
          ))}
        </div>
      ) : (
        <div className="diff-list">
          {routeDiff.map((item) => (
            <label className={`diff-item ${!item.valid ? 'is-invalid' : ''} ${selected.has(item.index) ? 'is-selected' : ''}`} key={item.index}>
              <input
                type="checkbox"
                checked={selected.has(item.index)}
                disabled={!item.valid}
                onChange={() => toggle(item.index)}
              />
              <span className="diff-check" aria-hidden="true"><Icon name="check" size={12} /></span>
              <span className="diff-body">
                <span className="diff-label">{item.label}{!item.valid ? <em className="invalid">已丢弃</em> : null}</span>
                <span className="diff-detail">{item.detail}</span>
              </span>
            </label>
          ))}
        </div>
      )}

      <div className="modal-note">
        <strong>{mode === 'analysis' ? '合并方式' : '保护规则'}</strong>
        <span>
          {mode === 'analysis'
            ? '应用后会用确认后的判读重建任务与周期；已完成任务按 originKey 保留状态、时间与笔记。'
            : '操作白名单、任务/阶段 id、任务数量与时长都会再次校验；未知或非法操作不会进入路线。'}
        </span>
      </div>
    </Modal>
  );
}
