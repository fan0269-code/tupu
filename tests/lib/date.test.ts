import { describe, expect, it } from 'vitest';
import {
  addDays,
  currentWeekIndex,
  dateKey,
  diffInDays,
  formatCN,
  parseDate,
  startOfWeek,
  weekEndDate,
  weekStartDate,
} from '../../src/lib/date';

describe('date helpers', () => {
  it('treats Monday as the start of the week, including Sundays', () => {
    expect(dateKey(startOfWeek(new Date(2026, 2, 1)))).toBe('2026-02-23'); // Monday
    expect(dateKey(startOfWeek(new Date(2026, 2, 8)))).toBe('2026-03-02'); // Sunday belongs to the previous Monday
    expect(new Date(2026, 2, 8).getDay()).toBe(0);
  });

  it('moves across month and year boundaries', () => {
    expect(dateKey(addDays(new Date(2026, 11, 31), 1))).toBe('2027-01-01');
    expect(dateKey(addDays(new Date(2026, 0, 31), 1))).toBe('2026-02-01');
    expect(diffInDays(new Date(2027, 0, 1), new Date(2026, 11, 31))).toBe(1);
  });

  it('computes weekly ranges from the start date', () => {
    expect(currentWeekIndex('2026-11-30', '2026-11-30')).toBe(1);
    expect(currentWeekIndex('2026-11-30', '2026-12-06')).toBe(1);
    expect(currentWeekIndex('2026-11-30', '2026-12-07')).toBe(2);
    expect(dateKey(weekStartDate('2026-11-30', 2))).toBe('2026-12-07');
    expect(dateKey(weekEndDate('2026-11-30', 2))).toBe('2026-12-13');
  });

  it('formats Chinese dates with year only when needed', () => {
    const thisYear = new Date().getFullYear();
    expect(formatCN(`${thisYear}-03-05`)).toBe('3月5日');
    expect(formatCN(`${thisYear}-03-05`, true)).toBe(`${thisYear}年3月5日`);
    expect(parseDate('2026-03-05').getMonth()).toBe(2);
  });
});
