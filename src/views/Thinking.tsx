import { useStore } from '../state/store';

export function Thinking() {
  const pendingIdea = useStore((state) => state.pendingIdea);
  const raw = pendingIdea?.raw || '你的想法';

  return (
    <main className="thinking-view">
      <section className="thinking-card" aria-live="polite" aria-busy="true">
        <p className="eyebrow">02 / 正在读懂你的想法</p>
        <p className="thinking-quote">“{raw}”</p>
        <div className="thinking-track" aria-hidden="true"><span /></div>
        <div className="thinking-steps">
          <div className="thinking-step"><span className="tick">1</span><span>提取领域与关键词</span></div>
          <div className="thinking-step"><span className="tick">2</span><span>判断基础与期望结果</span></div>
          <div className="thinking-step"><span className="tick">3</span><span>匹配学习策略与阶段</span></div>
          <div className="thinking-step"><span className="tick">4</span><span>编排任务、周期与验收</span></div>
        </div>
        <div className="thinking-foot">
          <span className="mono">LOCAL ENGINE</span>
          <span>没有把想法发到任何服务器。信息不足时，我会先停下来问你。</span>
        </div>
      </section>
    </main>
  );
}
