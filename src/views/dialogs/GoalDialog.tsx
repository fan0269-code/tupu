import { useState } from 'react';
import { useStore } from '../../state/store';
import { Modal } from '../../components/Modal';
import { levelLabel } from '../../domain/analyze';
import type { Level } from '../../domain/types';

export function GoalDialog() {
  const plan = useStore((state) => state.plan);
  const pendingPlan = useStore((state) => state.pendingPlan);
  const saveGoal = useStore((state) => state.saveGoal);
  const closeDialog = useStore((state) => state.closeDialog);
  const base = plan || pendingPlan;

  const [outcome, setOutcome] = useState(base?.outcome || '');
  const [level, setLevel] = useState<Level>(base?.analysis.level.value || 'zero');
  const [weekly, setWeekly] = useState(String(base?.weeklyHours || 5));

  if (!base) return null;

  return (
    <Modal
      open
      eyebrow="GOAL / 目标校准"
      title="改目标，不丢已完成的路。"
      onClose={closeDialog}
      foot={(
        <>
          <span className="foot-note">已完成和跳过的任务按任务身份保留；手写任务留在原阶段；未完成部分按新目标重排，笔记和投入时间跟着走。</span>
          <button className="btn btn-ghost" type="button" onClick={closeDialog}>取消</button>
          <button
            className="btn btn-primary"
            type="button"
            onClick={() => saveGoal(outcome, level, Number(weekly) || base.weeklyHours)}
          >
            保存并重排
          </button>
        </>
      )}
    >
      <p className="modal-lede">只改真正变化的部分。路线会重新生成任务与周期，但已完成的记录、跳过的任务、手写任务，以及未完成任务上的笔记和投入时间都会留下。</p>
      <label className="field-label" htmlFor="goalOutcome">期望结果</label>
      <textarea
        id="goalOutcome"
        className="modal-textarea"
        rows={3}
        maxLength={200}
        value={outcome}
        onChange={(event) => setOutcome(event.target.value)}
        placeholder="例如：能独立完成一组可发布的人像组照"
      />

      <fieldset className="modal-section">
        <legend className="field-label">当前水平</legend>
        <div className="choice-grid">
          {(['zero', 'some', 'exp'] as Level[]).map((value) => (
            <label className="choice" key={value}>
              <input type="radio" name="goalLevel" value={value} checked={level === value} onChange={() => setLevel(value)} />
              <span>{levelLabel(value)}</span>
            </label>
          ))}
        </div>
      </fieldset>

      <div className="modal-section">
        <label className="field-label" htmlFor="goalWeekly">每周可投入小时</label>
        <div className="goal-weekly">
          <input
            id="goalWeekly"
            type="range"
            min="2"
            max="40"
            step="1"
            value={Number(weekly) || 5}
            onChange={(event) => setWeekly(event.target.value)}
          />
          <input
            className="input-line goal-weekly-num"
            type="number"
            min="2"
            max="40"
            aria-label="每周小时数"
            value={weekly}
            onChange={(event) => setWeekly(event.target.value)}
          />
          <span className="mono">h / 周</span>
        </div>
        <p className="field-hint">每周投入变化会直接改变阶段周数，但不会抹掉已经完成的任务，也不会清掉未完成任务上的笔记和投入时间。</p>
      </div>

      <div className="modal-note">
        <strong>保留规则</strong>
        <span>完成状态、跳过状态、完成/跳过时间、实际分钟与笔记按任务身份迁移；手写任务留在同名阶段；新生成的任务从“待完成”开始。</span>
      </div>
    </Modal>
  );
}
