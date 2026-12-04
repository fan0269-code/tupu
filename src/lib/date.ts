export function parseDate(value: string): Date {
  const [year, month, day] = value.split('-').map(Number);
  return new Date(year, (month || 1) - 1, day || 1);
}

export function dateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function todayKey(): string {
  return dateKey(new Date());
}

export function addDays(date: Date, days: number): Date {
  const next = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  next.setDate(next.getDate() + days);
  return next;
}

export function addWeeks(date: Date, weeks: number): Date {
  return addDays(date, weeks * 7);
}

export function startOfWeek(date: Date): Date {
  const copy = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const day = copy.getDay();
  const diff = day === 0 ? -6 : 1 - day;
  return addDays(copy, diff);
}

export function diffInDays(a: Date, b: Date): number {
  const one = new Date(a.getFullYear(), a.getMonth(), a.getDate()).getTime();
  const two = new Date(b.getFullYear(), b.getMonth(), b.getDate()).getTime();
  return Math.round((one - two) / 86_400_000);
}

export function weeksBetween(from: string, to: string): number {
  return Math.max(0, Math.floor(diffInDays(parseDate(to), parseDate(from)) / 7));
}

export function currentWeekIndex(startDate: string, today = todayKey()): number {
  return weeksBetween(startDate, today) + 1;
}

export function weekStartDate(startDate: string, week: number): Date {
  return addDays(parseDate(startDate), (week - 1) * 7);
}

export function weekEndDate(startDate: string, week: number): Date {
  return addDays(weekStartDate(startDate, week), 6);
}

export function formatCN(date: Date | string, withYear = false): string {
  const value = typeof date === 'string' ? parseDate(date) : date;
  const year = value.getFullYear();
  const month = value.getMonth() + 1;
  const day = value.getDate();
  const now = new Date();
  const needYear = withYear || year !== now.getFullYear();
  return `${needYear ? `${year}年` : ''}${month}月${day}日`;
}

export function formatWeekRange(startDate: string, week: number): string {
  const start = weekStartDate(startDate, week);
  const end = weekEndDate(startDate, week);
  return `${formatCN(start)}–${formatCN(end)}`;
}

export function isPastDate(value: string): boolean {
  return diffInDays(parseDate(value), parseDate(todayKey())) < 0;
}
