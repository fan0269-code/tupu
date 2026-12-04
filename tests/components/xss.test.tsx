import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { TaskRow } from '../../src/components/TaskRow';
import { escapeHtml } from '../../src/lib/escape';
import { TASK_TYPE_LABEL, type Task } from '../../src/domain/types';

function task(title: string): Task {
  return {
    id: 't-xss',
    originKey: 'code|stage|task',
    title,
    type: 'practice',
    detail: 'detail',
    output: 'output',
    acceptance: 'acceptance',
    hours: 1,
    optional: false,
    status: 'todo',
    doneAt: null,
    skippedAt: null,
    actualMinutes: 0,
    actualSource: 'estimate',
    notes: '',
    plannedWeek: 1,
    levelTags: ['zero'],
    addedBy: 'user',
  };
}

describe('XSS safety', () => {
  it('renders malicious task text as text, never as markup', () => {
    const payload = '<img src=x onerror="window.__xss = 1">';
    const { container } = render(<TaskRow task={task(payload)} onToggle={() => {}} onOpen={() => {}} />);
    expect(screen.getByText(payload)).toBeInTheDocument();
    expect(container.querySelector('img')).toBeNull();
    expect(container.querySelector('[onerror]')).toBeNull();
    expect((window as unknown as { __xss?: number }).__xss).toBeUndefined();
  });

  it('escapes HTML for any string-based rendering path', () => {
    expect(escapeHtml('<script>alert("x")</script>')).toBe('&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt;');
  });

  it('keeps the task type label visible and stable', () => {
    render(<TaskRow task={task('普通任务')} onToggle={() => {}} onOpen={() => {}} />);
    expect(screen.getByText(TASK_TYPE_LABEL.practice)).toBeInTheDocument();
  });
});
