import { useState } from 'react';
import { useStore } from '../../state/store';
import { Modal } from '../../components/Modal';
import type { FeedbackKind } from '../../domain/feedback';
import type { Plan } from '../../domain/types';

const OPTIONS: { kind: FeedbackKind; label: string; hint: string; needsTask?: boolean }[] = [
  { kind: 'pace_fast', label: '节奏太快', hint: '每周投入减 1 小时，剩余任务重新排。' },
  { kind: 'less_time', label: '时间变少', hint: '周投入到约 65%，周期拉长但任务不丢。' },
  { kind: 'more_time', label: '时间变多', hint: '每周加 2 小时，缩短总周期。' },
  { kind: 'too_hard', label: '内容太难', hint: '拆开当前最大的任务。拆不开时不追加任务。' },
  { kind: 'too_easy', label: '想更挑战', hint: '在当前阶段加入一个可选挑战任务。' },
  { kind: 'split_task', label: '拆分某个任务', hint: '拆成两步，总时长保持不变。', needsTask: true },
  { kind: 'skip_task', label: '跳过某个任务', hint: '不计入完成度；已完成任务受保护。', needsTask: true },
  { kind: 'remove_task', label: '移除某个任务', hint: '只影响未完成的普通任务；已完成任务不可删除。', needsTask: true },
];

export function FeedbackDialog({ initialKind }: { initialKind?: FeedbackKind }) {
  const plan = useStore((state) => state.plan);
  const sendFeedback = useStore((state) => state.sendFeedback);
  const closeDialog = useStore((state) => state.closeDialog);
  const tasks = plan ? plan.stages.flatMap((stage) => stage.tasks) : [];
  const [kind, setKind] = useState<FeedbackKind>(initialKind || 'pace_fast');
  const [note, setNote] = useState('');
  const [taskId, setTaskId] = useState(tasks.find((task) => task.status === 'todo')?.id || tasks[0]?.id || '');
  const needsTask = OPTIONS.find((option) => option.kind === kind)?.needsTask;
  const selectedTask = tasks.find((task) => task.id === taskId);

  return (
    <Modal
      open
      eyebrow="FEEDBACK / 反馈重排"
      title="哪里不顺，就改哪里。"
      onClose={closeDialog}
      foot={(
        <>
          <span className="foot-note">操作会写入修订日志，并保留一次撤销快照。</span>
          <button className="btn btn-ghost" type="button" onClick={closeDialog}>取消</button>
          <button
            className="btn btn-primary"
            type="button"
            onClick={() => sendFeedback(kind, note, needsTask ? taskId : undefined)}
          >
            应用调整
          </button>
        </>
      )}
    >
      <p className="modal-lede">反馈不是“加一句抱怨”，而是一次显式重排。选一个最接近现在的感受，系统会修改路线并告诉你改了什么。</p>
      <fieldset className="feedback-options feedback-options-wide">
        <legend className="sr-only">反馈类型</legend>
        {OPTIONS.map((option) => (
          <div className="feedback-option" key={option.kind}>
            <input
              id={`fb-${option.kind}`}
              type="radio"
              name="feedbackKind"
              value={option.kind}
              checked={kind === option.kind}
              onChange={() => setKind(option.kind)}
            />
            <label htmlFor={`fb-${option.kind}`}>
              <span className="option-glyph">{option.label.slice(0, 1)}</span>
              <span><strong>{option.label}</strong><small>{option.hint}</small></span>
            </label>
          </div>
        ))}
      </fieldset>

      {needsTask ? (
        <div className="modal-section">
          <label className="field-label" htmlFor="feedbackTask">选择任务</label>
          <select id="feedbackTask" className="field-select" value={taskId} onChange={(event) => setTaskId(event.target.value)}>
            {taskGroups(plan).map((stage) => (
              <optgroup label={stage.title} key={stage.id}>
                {stage.tasks.map((task) => (
                  <option value={task.id} key={task.id} disabled={task.status === 'done'}>
                    {task.title}{task.status === 'done' ? '（已完成，受保护）' : ''}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
          {selectedTask?.status === 'done' ? <p className="form-error">已完成任务不能被移除或跳过，请选择其他任务。</p> : null}
        </div>
      ) : null}

      <div className="modal-section">
        <label className="field-label" htmlFor="feedbackNote">补充说明（可选）</label>
        <textarea
          id="feedbackNote"
          className="modal-textarea"
          rows={3}
          maxLength={500}
          value={note}
          onChange={(event) => setNote(event.target.value)}
          placeholder="例如：任务说明太抽象，不知道从哪里开始；或者这周只有两个晚上。"
        />
      </div>

      <div className="modal-note">
        <strong>不变量</strong>
        <span>不删除已完成任务；拆分不改变总时长；太难拆不开时不追加任务；每周投入夹在 2–40 小时之间；修改后自动重排后续周。</span>
      </div>
    </Modal>
  );
}

function taskGroups(plan: Plan | null) {
  return plan ? plan.stages : [];
}
