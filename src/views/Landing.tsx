import { useEffect, useRef, useState } from 'react';
import { useStore } from '../state/store';
import { Topbar } from '../components/Topbar';
import { getBootstrap, clearBootstrapQuery } from '../app/bootstrap';

const EXAMPLES = [
  { label: 'Python + 作品集', text: '我想在半年内从零学会 Python，做出自己的作品集网站' },
  { label: '转行产品经理', text: '我想转行做产品经理，目前做运营两年' },
  { label: '英语口语 / 开会', text: '我想把英语口语练到能开会，每天只有 30 分钟' },
  { label: '摄影 / 人像组照', text: '我想学摄影，能独立拍一组人像' },
];

const WEEK_OPTIONS = [3, 5, 8, 12];

export function Landing() {
  const submitIdea = useStore((state) => state.submitIdea);
  const bootstrap = getBootstrap();
  const [draft, setDraft] = useState(bootstrap.idea);
  const [weekly, setWeekly] = useState(5);
  const [touched, setTouched] = useState(false);
  const [error, setError] = useState('');
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const autoSubmitted = useRef(false);

  useEffect(() => {
    if (bootstrap.autostart && bootstrap.idea && !autoSubmitted.current) {
      autoSubmitted.current = true;
      clearBootstrapQuery();
      submitIdea(bootstrap.idea, weekly, touched);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const send = () => {
    const text = draft.trim();
    if (!text) {
      setError('先写下一句想学什么，哪怕还不完整。');
      inputRef.current?.focus();
      return;
    }
    setError('');
    clearBootstrapQuery();
    submitIdea(text, weekly, touched);
  };

  return (
    <div className="landing-shell">
      <div className="wrap">
        <Topbar />
      </div>
      <main className="landing wrap">
        <section className="hero-grid">
          <div className="hero-copy">
            <p className="eyebrow">01 / 从一句想法开始</p>
            <h1 className="hero-title">
              把一句想法，
              <br />
              <span className="route-accent">走成一条路。</span>
            </h1>
            <p className="hero-lede">
              说出你想做成的事。途谱会读懂你的<strong>意图、领域、起点和结果</strong>，把它拆成一条可执行、可调整的路线，终点是可验证的作品或阶段目标。
              <span className="inline-mono">每周投入几小时，就从哪里开始。</span>
            </p>
            <form
              className="idea-card"
              noValidate
              onSubmit={(event) => {
                event.preventDefault();
                send();
              }}
            >
              <div className="idea-card-head">
                <label className="field-label" htmlFor="ideaInput">你现在最想做成什么？</label>
                <span className="field-hint">PART 01 / INTENT</span>
              </div>
              <textarea
                ref={inputRef}
                className="idea-input"
                id="ideaInput"
                name="idea"
                rows={3}
                maxLength={280}
                value={draft}
                onChange={(event) => {
                  setDraft(event.target.value);
                  if (error) setError('');
                }}
                onKeyDown={(event) => {
                  if ((event.metaKey || event.ctrlKey) && event.key === 'Enter') {
                    event.preventDefault();
                    send();
                  }
                }}
                aria-describedby={error ? 'ideaError' : undefined}
                placeholder="例如：我想在半年内从零学会 Python，做出自己的作品集网站"
              />
              <div className="example-row" aria-label="试试这些例子">
                <span className="example-label">试试：</span>
                {EXAMPLES.map((example) => (
                  <button
                    key={example.label}
                    className="example-chip"
                    type="button"
                    onClick={() => {
                      setDraft(example.text);
                      setError('');
                      inputRef.current?.focus();
                    }}
                  >
                    {example.label}
                  </button>
                ))}
              </div>
              <div className="idea-controls">
                <div className="weekly-control">
                  <span className="weekly-label">每周可投入</span>
                  <div className="segmented" role="group" aria-label="每周可投入时间">
                    {WEEK_OPTIONS.map((hours) => (
                      <span className="seg" key={hours}>
                        <input
                          id={`weekly-${hours}`}
                          type="radio"
                          name="weekly"
                          value={hours}
                          checked={weekly === hours}
                          onChange={() => {
                            setWeekly(hours);
                            setTouched(true);
                          }}
                        />
                        <label htmlFor={`weekly-${hours}`}>{hours}h</label>
                      </span>
                    ))}
                  </div>
                </div>
                <button className="btn btn-primary btn-lg submit-idea" type="submit">
                  生成我的路线 <span className="arrow" aria-hidden="true">↗</span>
                </button>
              </div>
              <p className="form-error" id="ideaError" role="alert">{error}</p>
              <p className="form-foot">
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                  <path d="M7 11V8a5 5 0 0 1 10 0v3" stroke="currentColor" strokeWidth="1.5" />
                  <rect x="4" y="10" width="16" height="11" rx="3" stroke="currentColor" strokeWidth="1.5" />
                </svg>
                不注册、不上传。想法与进度只留在你的浏览器；AI 只有在你主动配置后才会收到分析所需的文本。
              </p>
            </form>
          </div>

          <aside className="hero-side" aria-label="示例路线">
            <div className="specimen-back" aria-hidden="true" />
            <div className="specimen">
              <div className="specimen-top">
                <span className="specimen-label">SPECIMEN ROUTE / 示例</span>
                <span className="specimen-badge"><span className="dot" />路线进行中</span>
              </div>
              <h2>从零到独立开发</h2>
              <p className="specimen-sub">Python · 每周 5 小时 · 示意 18 周 · 以可展示项目验收</p>
              <div className="specimen-progress">
                <span className="specimen-track"><span /></span>
                <span className="specimen-percent">42%</span>
              </div>
              <div className="specimen-meta"><span>5 个阶段 / 19 个任务</span><span>预计 4 月完成</span></div>
              <div className="mini-route">
                {[
                  ['01', '建立编程心智', 'W01–W04', 'done'],
                  ['02', '补齐核心工具箱', 'W05–W08', 'done'],
                  ['03', '完成第一个真实项目', 'W09–W13', 'current'],
                  ['04', '工程化与 AI 协作', 'W14–W16', 'upcoming'],
                  ['05', '作品与阶段核对', 'W17–W18', 'upcoming'],
                ].map(([num, title, weeks, state]) => (
                  <div className={`mini-stage ${state}`} key={num}>
                    <span className="mini-node">{state === 'done' ? '✓' : num}</span>
                    <span className="mini-title">{title}</span>
                    <span className="mini-weeks">{weeks}</span>
                  </div>
                ))}
              </div>
              <div className="specimen-foot">
                <div className="specimen-tags"><span className="specimen-tag">#作品驱动</span><span className="specimen-tag">#每周复盘</span></div>
                <span className="specimen-stamp">可调整</span>
              </div>
            </div>
            <div className="specimen-note"><strong>ROUTE NOTE</strong>路线不是刻好的石头。标记完成、换节奏，后面的阶段会重新排。</div>
          </aside>
        </section>

        <section className="method-strip" aria-label="工作方式">
          {[
            ['01', '读懂意图', '从一句话里提取领域、基础、目标与限制，信息不足时先问清楚。'],
            ['02', '生成路线', '按“起步—核心—实战—进阶—作品核对”组织阶段，每个阶段都有可验证的过关标准。'],
            ['03', '执行跟踪', '勾选任务，看到真实投入、当前阶段与下一项动作，计划随进度推进。'],
            ['04', '反馈重排', '太快、太难或时间变少，都可以重算周期和任务，不必推倒重来。'],
          ].map(([num, title, text]) => (
            <div className="method-item" key={num}>
              <span className="method-num">{num}</span>
              <h3>{title}</h3>
              <p>{text}</p>
            </div>
          ))}
        </section>
        <div className="landing-foot">
          <span>输入一句想法，先得到一张能走的地图，再决定每一步怎么走。</span>
          <span className="mono">NO ACCOUNT · NO CLOUD · JUST A ROUTE</span>
        </div>
        <nav className="landing-links" aria-label="内容导航">
          <a href={`${import.meta.env.BASE_URL}routes/`}>学习路线库</a>
          <a href={`${import.meta.env.BASE_URL}guides/`}>自学指南</a>
          <a href={`${import.meta.env.BASE_URL}templates/`}>模板库</a>
          <a href={`${import.meta.env.BASE_URL}faq/`}>常见问题</a>
          <a href={`${import.meta.env.BASE_URL}about/`}>关于途谱</a>
        </nav>
      </main>
    </div>
  );
}
