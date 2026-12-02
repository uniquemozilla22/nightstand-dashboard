export type Ymd = { y: number; m: number; d: number };

export type ZonedParts = Ymd & {
  hour: number;
  minute: number;
  second: number;
  /** 0 = Sunday … 6 = Saturday, for the calendar date in this zone. */
  weekday: number;
};

const WEEKDAY_INDEX: Record<string, number> = {
  Sun: 0,
  Mon: 1,
  Tue: 2,
  Wed: 3,
  Thu: 4,
  Fri: 5,
  Sat: 6,
};

export function getZonedParts(date: Date, timeZone: string): ZonedParts {
  const fmt = new Intl.DateTimeFormat('en-US', {
    timeZone,
    hourCycle: 'h23',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    weekday: 'short',
  });
  const bag: Record<string, string> = {};
  for (const part of fmt.formatToParts(date)) {
    if (part.type !== 'literal') bag[part.type] = part.value;
  }
  let hour = Number(bag.hour);
  if (!Number.isFinite(hour) || hour === 24) hour = 0;
  const y = Number(bag.year);
  const m = Number(bag.month);
  const d = Number(bag.day);
  const weekdayShort = (bag.weekday ?? '').slice(0, 3);
  const weekday =
    WEEKDAY_INDEX[weekdayShort] ?? new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  return {
    y,
    m,
    d,
    hour,
    minute: Number(bag.minute) || 0,
    second: Number(bag.second) || 0,
    weekday,
  };
}

export function addDays(ymd: Ymd, days: number): Ymd {
  const dt = new Date(Date.UTC(ymd.y, ymd.m - 1, ymd.d + days));
  return { y: dt.getUTCFullYear(), m: dt.getUTCMonth() + 1, d: dt.getUTCDate() };
}

export function diffDays(from: Ymd, to: Ymd): number {
  const start = Date.UTC(from.y, from.m - 1, from.d);
  const end = Date.UTC(to.y, to.m - 1, to.d);
  return Math.round((end - start) / 86_400_000);
}

/** Negative when `a` is before `b`, matching `Array#sort`. */
export function compareYmd(a: Ymd, b: Ymd): number {
  return diffDays(b, a);
}

export function weekdayFromYmd(ymd: Ymd): number {
  return new Date(Date.UTC(ymd.y, ymd.m - 1, ymd.d)).getUTCDay();
}

export function ymdKey(ymd: Ymd): string {
  return `${ymd.y}-${String(ymd.m).padStart(2, '0')}-${String(ymd.d).padStart(2, '0')}`;
}

export function parseYmd(value: string): Ymd | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return null;
  return { y: Number(match[1]), m: Number(match[2]), d: Number(match[3]) };
}

/**
 * UTC instant whose wall clock in `timeZone` is the given date and time.
 * Iterates to absorb the zone's offset, including daylight-saving gaps.
 */
export function zonedTimeToUtc(
  y: number,
  m: number,
  d: number,
  hour: number,
  minute: number,
  timeZone: string,
): Date {
  let guess = Date.UTC(y, m - 1, d, hour, minute, 0);
  for (let i = 0; i < 4; i++) {
    const parts = getZonedParts(new Date(guess), timeZone);
    const got = Date.UTC(parts.y, parts.m - 1, parts.d, parts.hour, parts.minute, parts.second);
    const want = Date.UTC(y, m - 1, d, hour, minute, 0);
    const delta = got - want;
    if (delta === 0) break;
    guess -= delta;
  }
  return new Date(guess);
}

export function isValidTimeZone(timeZone: string): boolean {
  try {
    new Intl.DateTimeFormat('en-US', { timeZone });
    return true;
  } catch {
    return false;
  }
}

export function zoneLabel(timeZone: string): string {
  try {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone,
      timeZoneName: 'longGeneric',
    }).formatToParts(new Date());
    return parts.find((part) => part.type === 'timeZoneName')?.value ?? timeZone;
  } catch {
    return timeZone;
  }
}

export function formatLongDate(date: Date, timeZone: string): string {
  return new Intl.DateTimeFormat('en-US', {
    timeZone,
    weekday: 'long',
    month: 'long',
    day: 'numeric',
  }).format(date);
}

export function formatWeekdayShort(date: Date, timeZone: string): string {
  return new Intl.DateTimeFormat('en-US', { timeZone, weekday: 'short' }).format(date);
}

export function formatHourMinute(hour24: number, minute: number): { time: string; period: 'AM' | 'PM' } {
  const period = hour24 >= 12 ? 'PM' : 'AM';
  let hour = hour24 % 12;
  if (hour === 0) hour = 12;
  return { time: `${hour}:${String(minute).padStart(2, '0')}`, period };
}

export function formatClock(date: Date, timeZone: string): { time: string; period: 'AM' | 'PM' } {
  const parts = getZonedParts(date, timeZone);
  return formatHourMinute(parts.hour, parts.minute);
}

export function formatTimeShort(date: Date, timeZone: string): string {
  const clock = formatClock(date, timeZone);
  return `${clock.time} ${clock.period}`;
}
