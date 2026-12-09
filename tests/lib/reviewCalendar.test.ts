import { describe, expect, it } from 'vitest';
import { buildReviewCalendar, nextSunday2100 } from '../../src/lib/reviewCalendar';

describe('review calendar export', () => {
  const from = new Date('2026-12-09T04:00:00Z');

  it('starts on the next Sunday at 21:00 Shanghai time', () => {
    expect(nextSunday2100(from)).toBe('20261213T210000');
    expect(nextSunday2100(new Date('2026-12-13T12:00:00Z'))).toBe('20261213T210000');
    expect(nextSunday2100(new Date('2026-12-13T13:30:00Z'))).toBe('20261220T210000');
  });

  it('builds a weekly Sunday reminder with a 15 minute duration and the route name', () => {
    const ics = buildReviewCalendar('从零做出可部署的个人网站', from);

    expect(ics).toContain('BEGIN:VCALENDAR');
    expect(ics).toContain('BEGIN:VEVENT');
    expect(ics).toContain('RRULE:FREQ=WEEKLY;BYDAY=SU');
    expect(ics).toContain('DTSTART;TZID=Asia/Shanghai:20261213T210000');
    expect(ics).toContain('DTEND;TZID=Asia/Shanghai:20261213T211500');
    expect(ics).toContain('SUMMARY:从零做出可部署的个人网站');
    expect(ics).toContain('DESCRIPTION:完成了什么\\n卡在哪\\n下周怎么调');
    expect(ics).toContain('END:VEVENT');
    expect(ics).toContain('END:VCALENDAR');
    expect(ics.endsWith('\r\n')).toBe(true);
  });

  it('escapes commas and line breaks in the route name', () => {
    const ics = buildReviewCalendar('前端, 后端\n全栈');
    expect(ics).toContain('SUMMARY:前端\\, 后端\\n全栈');
  });
});
