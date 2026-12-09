const TIMEZONE = 'Asia/Shanghai';
const DURATION_MINUTES = 15;

const REVIEW_QUESTIONS = ['完成了什么', '卡在哪', '下周怎么调'];

function pad(value: number): string {
  return String(value).padStart(2, '0');
}

function shanghaiParts(from: Date): { year: number; month: number; day: number; weekday: number; hour: number; minute: number } {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    weekday: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(from);
  const pick = (type: Intl.DateTimeFormatPartTypes) => parts.find((part) => part.type === type)?.value ?? '';
  const weekday = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(pick('weekday').slice(0, 3));
  return {
    year: Number(pick('year')),
    month: Number(pick('month')),
    day: Number(pick('day')),
    weekday,
    hour: Number(pick('hour')),
    minute: Number(pick('minute')),
  };
}

/** Next Sunday 21:00 in Asia/Shanghai, as a floating local date-time. Today counts if it is still before 21:00. */
export function nextSunday2100(from = new Date()): string {
  const { year, month, day, weekday, hour, minute } = shanghaiParts(from);
  let daysAhead = (7 - weekday) % 7;
  if (daysAhead === 0 && (hour > 21 || (hour === 21 && minute > 0))) daysAhead = 7;
  const start = new Date(Date.UTC(year, month - 1, day));
  start.setUTCDate(start.getUTCDate() + daysAhead);
  return `${start.getUTCFullYear()}${pad(start.getUTCMonth() + 1)}${pad(start.getUTCDate())}T210000`;
}

function foldLine(line: string): string {
  if (new TextEncoder().encode(line).length <= 75) return line;
  const chunks: string[] = [];
  let current = '';
  let size = 0;
  for (const char of line) {
    const charSize = new TextEncoder().encode(char).length;
    const limit = chunks.length === 0 ? 75 : 74;
    if (size + charSize > limit && current) {
      chunks.push(current);
      current = char;
      size = charSize;
    } else {
      current += char;
      size += charSize;
    }
  }
  if (current) chunks.push(current);
  return chunks.join('\r\n ');
}

function escapeIcs(value: string): string {
  return value
    .replace(/\\/g, '\\\\')
    .replace(/\r\n|\n|\r/g, '\\n')
    .replace(/,/g, '\\,')
    .replace(/;/g, '\\;');
}

function addMinutes(local: string, minutes: number): string {
  const year = Number(local.slice(0, 4));
  const month = Number(local.slice(4, 6));
  const day = Number(local.slice(6, 8));
  const hour = Number(local.slice(9, 11));
  const minute = Number(local.slice(11, 13));
  const date = new Date(Date.UTC(year, month - 1, day, hour, minute + minutes));
  return `${date.getUTCFullYear()}${pad(date.getUTCMonth() + 1)}${pad(date.getUTCDate())}T${pad(date.getUTCHours())}${pad(date.getUTCMinutes())}00`;
}

export function buildReviewCalendar(routeName: string, from = new Date()): string {
  const start = nextSunday2100(from);
  const end = addMinutes(start, DURATION_MINUTES);
  const stamp = from.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
  const title = routeName.trim() || '途谱复盘';
  const description = REVIEW_QUESTIONS.map(escapeIcs).join('\\n');
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//途谱//复盘提醒//CN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VTIMEZONE',
    `TZID:${TIMEZONE}`,
    `X-LIC-LOCATION:${TIMEZONE}`,
    'BEGIN:STANDARD',
    'TZOFFSETFROM:+0800',
    'TZOFFSETTO:+0800',
    'TZNAME:CST',
    'DTSTART:19700101T000000',
    'END:STANDARD',
    'END:VTIMEZONE',
    'BEGIN:VEVENT',
    `UID:tupu-review-${start}@tupu`,
    `DTSTAMP:${stamp}`,
    `DTSTART;TZID=${TIMEZONE}:${start}`,
    `DTEND;TZID=${TIMEZONE}:${end}`,
    'RRULE:FREQ=WEEKLY;BYDAY=SU',
    foldLine(`SUMMARY:${escapeIcs(title)}`),
    foldLine(`DESCRIPTION:${description}`),
    'END:VEVENT',
    'END:VCALENDAR',
  ];
  return `${lines.join('\r\n')}\r\n`;
}

export function downloadReviewCalendar(routeName: string): void {
  const text = buildReviewCalendar(routeName);
  const blob = new Blob([text], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = 'tupu-review.ics';
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
