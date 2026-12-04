import { useStore } from '../../state/store';
import { Modal } from '../../components/Modal';
import { levelLabel } from '../../domain/analyze';

export function AnalysisDialog() {
  const analysis = useStore((state) => state.analysis) || useStore((state) => state.plan?.analysis) || null;
  const closeDialog = useStore((state) => state.closeDialog);
  const openDialog = useStore((state) => state.openDialog);

  if (!analysis) return null;
  const confidence = analysis.confidence ?? Math.round(((analysis.domain.confidence + analysis.level.confidence + analysis.outcome.confidence + analysis.weeklyHours.confidence) / 4) * 100);

  const rows = [
    { label: '原始想法', value: analysis.raw, source: '原文', evidence: '' },
    { label: '核心意图', value: analysis.intent, source: '规则识别', evidence: '' },
    { label: '目标领域', value: analysis.domain.value.label, source: analysis.domain.source, evidence: analysis.domain.evidence },
    { label: '当前水平', value: levelLabel(analysis.level.value), source: analysis.level.source, evidence: analysis.level.evidence },
    { label: '期望结果', value: analysis.outcome.value.text, source: analysis.outcome.source, evidence: analysis.outcome.evidence },
    { label: '每周投入', value: `${analysis.weeklyHours.value} 小时`, source: analysis.weeklyHours.source, evidence: analysis.weeklyHours.evidence },
    { label: '截止时间', value: analysis.deadline.value.weeks ? `${analysis.deadline.value.weeks} 周` : '未设定', source: analysis.deadline.source, evidence: analysis.deadline.evidence },
  ];

  return (
    <Modal
      open
      wide
      eyebrow="INTENT FILE / 判读档案"
      title="这条路线是怎么读出来的。"
      onClose={closeDialog}
      foot={(
        <>
          <span className="foot-note">判读置信度 {confidence}% · {analysis.engine === 'rule+ai' ? '规则 + AI 增强' : '本地规则'}</span>
          <button className="btn btn-ghost" type="button" onClick={closeDialog}>关闭</button>
          <button className="btn btn-primary" type="button" onClick={() => openDialog({ type: 'goal' })}>修正目标与水平</button>
        </>
      )}
    >
      <p className="modal-lede">每个字段都带着来源与置信度。默认假设不是事实，你可以用“修正目标与水平”覆盖它们。</p>
      <div className="analysis-detail-list">
        {rows.map((row) => (
          <div className="analysis-detail" key={row.label}>
            <span className="analysis-detail-label">{row.label}</span>
            <span className="analysis-detail-value">{row.value}</span>
            <span className={`cell-source ${row.source === 'assumption' ? 'assumed' : ''}`}>{row.source === 'assumption' ? '默认假设' : row.source === 'user' ? '你补充' : row.source === 'ai' ? 'AI' : row.source === 'idea' ? '原文识别' : row.source}</span>
            {row.evidence ? <span className="analysis-detail-evidence">依据：{row.evidence}</span> : null}
          </div>
        ))}
      </div>

      <section className="modal-section">
        <h3>验收标准</h3>
        <ul className="detail-bullets">
          {analysis.outcome.value.successCriteria.map((criterion) => <li key={criterion}>{criterion}</li>)}
        </ul>
      </section>

      {analysis.assumptions.length ? (
        <section className="modal-section">
          <h3>默认假设（{analysis.assumptions.length}）</h3>
          <ul className="detail-bullets">
            {analysis.assumptions.map((assumption) => <li key={assumption}>{assumption}</li>)}
          </ul>
        </section>
      ) : (
        <p className="rev-empty">没有未说明的默认假设。</p>
      )}
    </Modal>
  );
}
