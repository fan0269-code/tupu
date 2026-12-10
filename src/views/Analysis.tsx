import { useMemo, useState } from 'react';
import { useStore } from '../state/store';
import { Topbar } from '../components/Topbar';
import { Icon } from '../components/Icon';
import { intakeQuestions, levelLabel } from '../domain/analyze';
import { addDays, formatCN, parseDate } from '../lib/date';
import { aiErrorMessage } from '../ai/client';
import type { Source } from '../domain/types';

function sourceLabel(source: Source): string {
  if (source === 'assumption') return '默认假设';
  if (source === 'user') return '你补充';
  if (source === 'ai') return 'AI 判读';
  if (source === 'legacy') return '旧版数据';
  return '原文识别';
}

export function Analysis() {
  const analysis = useStore((state) => state.analysis);
  const plan = useStore((state) => state.pendingPlan);
  const restart = useStore((state) => state.restartIdea);
  const applyClarify = useStore((state) => state.applyClarify);
  const enterWorkspace = useStore((state) => state.enterWorkspace);
  const openDialog = useStore((state) => state.openDialog);
  const runAiAnalysis = useStore((state) => state.runAiAnalysis);
  const ai = useStore((state) => state.aiAnalysis);
  const aiSettings = useStore((state) => state.aiSettings);

  const questions = useMemo(() => (analysis ? intakeQuestions(analysis) : []), [analysis]);
  const initialAnswers: Record<string, string> = {};
  if (analysis) {
    initialAnswers.domain = analysis.domain.value.key || '';
    initialAnswers.level = analysis.level.value;
    initialAnswers.outcome = analysis.outcome.value.key;
  }
  const [answers, setAnswers] = useState<Record<string, string>>(initialAnswers);
  const [domainOther, setDomainOther] = useState('');
  const [answerError, setAnswerError] = useState('');

  if (!analysis) return null;

  const confidence = analysis.confidence
    ?? Math.round(((analysis.domain.confidence + analysis.level.confidence + analysis.outcome.confidence + analysis.weeklyHours.confidence) / 4) * 100);
  // 三个确认项是生成前的一次确认。路线已经按回答生成后，不能再因为这些问题始终存在而挡住入口。
  const clarify = !plan && questions.length > 0;
  const outcomeCriteria = analysis.outcome.value.successCriteria;
  const endDate = plan ? formatCN(addDays(parseDate(plan.startDate), Math.max(1, plan.totalWeeks) * 7 - 1), true) : '';

  const submitClarify = () => {
    if (questions.some((question) => !answers[question.field])) {
      setAnswerError('每个问题都选一个答案，路线才能按你的起点生成。');
      return;
    }
    if (answers.domain === 'other' && !domainOther.trim()) {
      setAnswerError('写下你想学的领域名称，或用“其他领域”以外的选项。');
      return;
    }
    setAnswerError('');
    applyClarify({ ...answers, ...(domainOther.trim() ? { domainOther: domainOther.trim() } : {}) });
  };

  return (
    <div className="analysis-shell">
      <div className="wrap"><Topbar compact /></div>
      <main className="analysis-page wrap">
        <div className="analysis-topbar">
          <button className="btn btn-quiet" type="button" onClick={restart}>← 修改想法</button>
          <span className="top-note">DISCOVERY ← INTENT READING ← ROUTE</span>
        </div>

        <section className="analysis-intro">
          <div>
            <p className="eyebrow">03 / 意图判读</p>
            <blockquote className="analysis-quote">{analysis.raw}</blockquote>
          </div>
          <div className="analysis-readout">
            <div className="readout-row"><span>判读置信度</span><strong>{confidence}%</strong></div>
            <div className="confidence-bar" aria-hidden="true"><span style={{ width: `${confidence}%` }} /></div>
            <div className="readout-row"><span>未确定项</span><strong>{clarify ? `${questions.length} 项` : '0 项'}</strong></div>
            <div className="readout-row"><span>判读引擎</span><strong>{analysis.engine === 'rule+ai' ? 'RULE + AI' : 'LOCAL / 规则判读'}</strong></div>
          </div>
        </section>

        <section className="analysis-grid" aria-label="意图分析结果">
          <div className="analysis-cell">
            <div className="cell-label"><span>核心意图</span><span className="cell-source">原文识别</span></div>
            <div className="cell-value">{analysis.intent}</div>
            <div className="cell-sub">你希望以什么方式使用这项能力</div>
          </div>
          <div className="analysis-cell">
            <div className="cell-label"><span>目标领域</span><span className={`cell-source ${analysis.domain.source === 'assumption' ? 'assumed' : ''}`}>{sourceLabel(analysis.domain.source)}</span></div>
            <div className="cell-value">{analysis.domain.value.label}</div>
            <div className="cell-sub">{analysis.domain.value.key === 'custom' ? '通用学习框架' : '已匹配专用路线模板'}{analysis.domain.value.subdomainKey ? ' · 细分方向' : ''}</div>
          </div>
          <div className="analysis-cell">
            <div className="cell-label"><span>当前水平</span><span className={`cell-source ${analysis.level.source === 'assumption' ? 'assumed' : ''}`}>{sourceLabel(analysis.level.source)}</span></div>
            <div className="cell-value">{levelLabel(analysis.level.value)}</div>
            <div className="cell-sub">{analysis.level.evidence || '用于决定起点任务与挑战难度'}</div>
          </div>
          <div className="analysis-cell">
            <div className="cell-label"><span>期望结果</span><span className={`cell-source ${analysis.outcome.source === 'assumption' ? 'assumed' : ''}`}>{sourceLabel(analysis.outcome.source)}</span></div>
            <div className="cell-value">{analysis.outcome.value.text}</div>
            <div className="cell-sub">路线的最终验收方向</div>
          </div>
          <div className="analysis-cell">
            <div className="cell-label"><span>每周投入</span><span className={`cell-source ${analysis.weeklyHours.source === 'assumption' ? 'assumed' : ''}`}>{sourceLabel(analysis.weeklyHours.source)}</span></div>
            <div className="cell-value">{analysis.weeklyHours.value} 小时</div>
            <div className="cell-sub">{analysis.weeklyHours.evidence || '用于估算阶段周期'}{analysis.weeklySuggestion && analysis.weeklySuggestion !== analysis.weeklyHours.value ? ` · 原文建议 ${analysis.weeklySuggestion}h` : ''}</div>
          </div>
          <div className="analysis-cell">
            <div className="cell-label"><span>预计周期</span><span className="cell-source">自动估算</span></div>
            <div className="cell-value">{clarify ? '待补充' : plan ? `${plan.totalWeeks} 周` : '待估算'}</div>
            <div className="cell-sub">{plan && !clarify ? `每周 ${analysis.weeklyHours.value} 小时 · ${plan.taskCount} 个任务 · 约 ${endDate} 完成` : '补充 1–3 个信息后生成'}</div>
          </div>
        </section>

        <div className="analysis-below">
          <div className="analysis-note">
            {clarify ? (
              <><strong>先确认我理解的诉求。</strong>下面 {questions.length} 项已按你的原话预选，改完或直接确认后再生路线。</>
            ) : plan ? (
              <><strong>路线已生成。</strong>{analysis.assumptions.length ? `其中 ${analysis.assumptions.length} 处是默认假设，可在进入路线后调整。` : '判读到的信息足够完整，可以直接进入路线。'}</>
            ) : (
              <><strong>等待信息补全。</strong>确认后系统会自动生成阶段、任务与验收标准。</>
            )}
          </div>
          <div className="keyword-row" aria-label="判读依据">
            {[analysis.domain.evidence, analysis.level.evidence, analysis.outcome.evidence].filter(Boolean).map((evidence, index) => (
              <span className="keyword" key={index}>#{evidence}</span>
            ))}
            {analysis.domain.value.subdomainKey ? <span className="keyword">#细分方向</span> : null}
          </div>
        </div>

        {ai.status === 'error' && ai.error ? (
          <div className="ai-fallback-note" role="status">
            <Icon name="alert" size={14} />
            <span>AI 没有返回可用结果：{aiErrorMessage(ai.error)}。已保留规则判读，可继续使用。</span>
          </div>
        ) : null}

        {clarify ? (
          <section className="clarify-panel">
            <div className="clarify-head">
              <div>
                <h2>我是这样理解你的诉求。</h2>
                <p>这 {questions.length} 项决定路线的起点和验收方式。可以直接确认，也可以改。</p>
              </div>
              <span className="clarify-count">{String(questions.length).padStart(2, '0')}</span>
            </div>
            <div>
              {questions.map((question, index) => (
                <fieldset className="question" key={question.field}>
                  <legend><span>{String(index + 1).padStart(2, '0')}</span>{question.legend}</legend>
                  <div className="choice-grid">
                    {question.options.map((option) => (
                      <label className="choice" key={option.value}>
                        <input
                          type="radio"
                          name={question.field}
                          value={option.value}
                          checked={answers[question.field] === option.value}
                          onChange={() => setAnswers((current) => ({ ...current, [question.field]: option.value }))}
                        />
                        <span>{option.label}</span>
                      </label>
                    ))}
                  </div>
                  {question.field === 'domain' && answers.domain === 'other' ? (
                    <div className="choice-other">
                      <label className="sr-only" htmlFor="domainOther">其他领域名称</label>
                      <input
                        className="input-line"
                        id="domainOther"
                        type="text"
                        maxLength={24}
                        value={domainOther}
                        onChange={(event) => setDomainOther(event.target.value)}
                        placeholder="写下领域名称，例如：烹饪"
                      />
                      <span className="hint-text">选“其他领域”时填写</span>
                    </div>
                  ) : null}
                </fieldset>
              ))}
            </div>
            <p className="form-error" role="alert">{answerError}</p>
            <div className="clarify-actions">
              <p>你的回答会留在本地，和后续进度一起保存。</p>
              <button className="btn btn-primary btn-lg" type="button" onClick={submitClarify}>
                确认并生成路线 <span className="arrow" aria-hidden="true">↗</span>
              </button>
            </div>
          </section>
        ) : (
          <section className="plan-ready">
            <div className="ready-top">
              <div>
                <h2>{plan ? plan.headline : '信息补全后，路线会出现在这里。'}</h2>
                <p>
                  {plan
                    ? `${plan.stages.length} 个阶段 · ${plan.totalWeeks} 周 · ${plan.taskCount} 个可验证任务 · 预计 ${endDate} 完成`
                    : '现在还没有足够信息生成阶段和任务。'}
                </p>
              </div>
              <span className="ready-stamp">ROUTE READY / 已生成</span>
            </div>
            {plan ? (
              <>
                <div className="preview-stages" aria-label="路线阶段预览">
                  {plan.stages.map((stage) => (
                    <div className="preview-stage" key={stage.id}>
                      <span className="pnum">STAGE {String(stage.index).padStart(2, '0')}</span>
                      <span className="ptitle">{stage.title}</span>
                      <span className="pweeks">{stage.weeks} 周 / {stage.hours}h</span>
                    </div>
                  ))}
                </div>
                <div className="ready-actions">
                  <button className="btn btn-primary btn-lg" type="button" onClick={enterWorkspace}>
                    进入我的路线 <span className="arrow" aria-hidden="true">↗</span>
                  </button>
                  <button className="btn btn-ghost" type="button" onClick={() => openDialog({ type: 'goal' })}>调整判读</button>
                  <button className="btn btn-ghost" type="button" onClick={() => void runAiAnalysis()} disabled={ai.status === 'loading'}>
                    <Icon name="spark" size={14} /> {ai.status === 'loading' ? 'AI 判读中…' : 'AI 深度解读'}
                  </button>
                  {!aiSettings.enabled ? <span className="ready-hint">AI 需在右上角配置；未配置时规则模式完整可用。</span> : null}
                </div>
              </>
            ) : null}
          </section>
        )}

        <div className="analysis-foot">
          <span>{analysis.engine === 'rule+ai' ? '已使用你配置的 AI 端点增强判读；原文、领域枚举与规则判读会发送到该端点。' : '判读由本地规则完成，不会把你的想法发送到外部服务。你可以随时修正。'}</span>
          <span className="mono">NO ACCOUNT · LOCAL FIRST</span>
        </div>
      </main>
    </div>
  );
}
