import { describe, expect, it } from 'vitest';
import {
  analyzeIdea,
  applyClarifyAnswers,
  findDomain,
  intakeQuestions,
  selectClarifyQuestions,
} from '../../src/domain/analyze';

const IDEA = '我想在三个月内从零学会 Python，做出一个能展示的数据分析小作品，每周能投入 8 小时';

describe('analyzeIdea – 领域识别', () => {
  it('does not treat the "ai" inside "email" as the AI domain', () => {
    const match = findDomain('我每天用 email 处理邮件，想提高工作效率');
    expect(match?.pack.key).not.toBe('ai');
  });

  it('maps an explicit niche keyword to its domain', () => {
    const match = findDomain('我想学视频剪辑，做一支完整的短片');
    expect(match?.pack.key).toBe('video');
  });

  it('falls back to a custom topic when no domain matches', () => {
    const analysis = analyzeIdea('我想学点东西', { weeklyHours: 5, weeklyTouched: false });
    expect(analysis.domain.source).toBe('assumption');
    expect(analysis.domain.value.key).toBe('');
  });
});

describe('analyzeIdea – 字段与证据', () => {
  it('detects intent, level, outcome, deadline and weekly hours', () => {
    const analysis = analyzeIdea(IDEA, { weeklyHours: 8, weeklyTouched: false });
    expect(analysis.level.value).toBe('zero');
    expect(analysis.level.source).toBe('idea');
    expect(analysis.deadline.value.weeks).toBe(13);
    expect(analysis.weeklyHours.value).toBe(8);
    expect(analysis.weeklyHours.source).toBe('idea');
    expect(analysis.intent).toBe('做出成果');
    expect(analysis.outcome.value.text.length).toBeGreaterThan(0);
    expect(analysis.confidence).toBeGreaterThanOrEqual(42);
  });

  it('keeps an explicit form choice over the text estimate', () => {
    const analysis = analyzeIdea(IDEA, { weeklyHours: 12, weeklyTouched: true });
    expect(analysis.weeklyHours.value).toBe(12);
    expect(analysis.weeklyHours.source).toBe('user');
    expect(analysis.weeklySuggestion).toBe(8);
  });

  it('converts daily hours to weekly hours', () => {
    const analysis = analyzeIdea('我想每天投入 2 小时学英语', { weeklyHours: 5, weeklyTouched: false });
    expect(analysis.weeklyHours.value).toBe(14);
  });

  it('clamps weekly hours to the supported range', () => {
    const low = analyzeIdea('我想学英语', { weeklyHours: 0, weeklyTouched: true });
    const high = analyzeIdea('我想学英语', { weeklyHours: 99, weeklyTouched: true });
    expect(low.weeklyHours.value).toBe(2);
    expect(high.weeklyHours.value).toBe(40);
  });

  it('only records evidence that appears in the original idea', () => {
    const analysis = analyzeIdea(IDEA, { weeklyHours: 8, weeklyTouched: true });
    expect(analysis.raw.includes(analysis.level.evidence || '')).toBe(true);
    expect(analysis.level.evidence).toBe('从零');
  });
});

describe('clarify – 自适应澄清', () => {
  it('asks at most three questions for a vague idea', () => {
    const analysis = analyzeIdea('我想学点东西', { weeklyHours: 5, weeklyTouched: false });
    const questions = selectClarifyQuestions(analysis);
    expect(analysis.needsClarify).toBe(true);
    expect(questions.length).toBeLessThanOrEqual(3);
    expect(questions.map((item) => item.field)).toEqual(['domain', 'level', 'outcome']);
  });

  it('does not ask again after the user answers', () => {
    const analysis = analyzeIdea('我想学点东西', { weeklyHours: 5, weeklyTouched: false });
    const answered = applyClarifyAnswers(analysis, { domain: 'code', level: 'some', outcome: 'job' });
    expect(answered.domain.source).toBe('user');
    expect(answered.level.value).toBe('some');
    expect(answered.outcome.source).toBe('user');
    expect(selectClarifyQuestions(answered)).toEqual([]);
    // 生成前的三个确认项仍会返回，但回答已经写入，页面不能再把它们当成未完成项。
    expect(answered.needsClarify).toBe(false);
    expect(intakeQuestions(answered).map((item) => item.field)).toEqual(['domain', 'level', 'outcome']);
  });

  it('keeps a known domain and does not ask about it', () => {
    const analysis = analyzeIdea(IDEA, { weeklyHours: 8, weeklyTouched: false });
    const fields = selectClarifyQuestions(analysis).map((item) => item.field);
    expect(fields).not.toContain('domain');
  });

  it('accepts a custom domain answer and rebuilds assumptions', () => {
    const analysis = analyzeIdea('我想学点东西', { weeklyHours: 5, weeklyTouched: false });
    const answered = applyClarifyAnswers(analysis, { domain: 'other', domainOther: '咖啡烘焙' });
    expect(answered.domain.value.key).toBe('custom');
    expect(answered.domain.value.label).toBe('咖啡烘焙');
    expect(answered.assumptions.some((item) => item.includes('咖啡烘焙'))).toBe(true);
  });
});
