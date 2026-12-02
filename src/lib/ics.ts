import {
  addDays,
  compareYmd,
  diffDays,
  getZonedParts,
  weekdayFromYmd,
  ymdKey,
  zonedTimeToUtc,
  type Ymd,
} from './time';

export type CalendarEvent = {
  id: string;
  title: string;
  start: Date;
  end: Date | null;
  allDay: boolean;
  location?: string;
  demo?: boolean;
};

type Frequency = 'DAILY' | 'WEEKLY' | 'MONTHLY' | 'YEARLY';

type RRule = {
  freq: Frequency;
  interval: number;
  count: number | null;
  until: Date | null;
  byday: number[] | null;
};

type NormEvent = {
  uid: string;
  title: string;
  location?: string;
  allDay: boolean;
  start: Date;
  end: Date;
  zone: string;
  hour: number;
  minute: number;
  startYmd: Ymd;
  allDayDays: number;
  rrule: RRule | null;
  exdates: Set<string>;
};

const WEEKDAY_TOKEN: Record<string, number> = {
  SU: 0,
  MO: 1,
  TU: 2,
  WE: 3,
  TH: 4,
  FR: 5,
  SA: 6,
};

type ParsedStamp = {
  allDay: boolean;
  ymd: Ymd;
  hour: number;
  minute: number;
  second: number;
  utc: boolean;
  zone: string | null;
};

function unfold(text: string): string[] {
  const raw = text.replace(/^\uFEFF/, '').replace(/\r\n/g, '\n').replace(/\r/g, '\n').split('\n');
  const lines: string[] = [];
  for (const line of raw) {
    if ((line.startsWith(' ') || line.startsWith('\t')) && lines.length > 0) {
      lines[lines.length - 1] += line.slice(1);
    } else if (line !== '') {
      lines.push(line);
    }
  }
  return lines;
}

function unescapeText(value: string): string {
  let out = '';
  for (let i = 0; i < value.length; i++) {
    if (value[i] === '\\' && i + 1 < value.length) {
      const next = value[i + 1];
      if (next === 'n' || next === 'N') out += ' ';
      else if (next === ',') out += ',';
      else if (next === ';') out += ';';
      else if (next === '\\') out += '\\';
      else out += next;
      i++;
    } else {
      out += value[i];
    }
  }
  return out.trim();
}

function splitProp(line: string): { name: string; params: Record<string, string>; value: string } | null {
  const idx = line.indexOf(':');
  if (idx <= 0) return null;
  const left = line.slice(0, idx);
  const value = line.slice(idx + 1).trim();
  const pieces = left.split(';');
  const name = pieces[0]?.trim().toUpperCase();
  if (!name) return null;
  const params: Record<string, string> = {};
  for (const piece of pieces.slice(1)) {
    const eq = piece.indexOf('=');
    if (eq < 0) continue;
    let paramValue = piece.slice(eq + 1).trim();
    if (paramValue.startsWith('"') && paramValue.endsWith('"') && paramValue.length >= 2) {
      paramValue = paramValue.slice(1, -1);
    }
    params[piece.slice(0, eq).trim().toUpperCase()] = paramValue;
  }
  return { name, params, value };
}

function parseStamp(value: string, params: Record<string, string>): ParsedStamp | null {
  if (params.VALUE === 'DATE' || /^\d{8}$/.test(value)) {
    if (!/^\d{8}$/.test(value)) return null;
    return {
      allDay: true,
      ymd: { y: Number(value.slice(0, 4)), m: Number(value.slice(4, 6)), d: Number(value.slice(6, 8)) },
      hour: 0,
      minute: 0,
      second: 0,
      utc: false,
      zone: null,
    };
  }
  const match = /^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})?(Z)?$/.exec(value);
  if (!match) return null;
  return {
    allDay: false,
    ymd: { y: Number(match[1]), m: Number(match[2]), d: Number(match[3]) },
    hour: Number(match[4]),
    minute: Number(match[5]),
    second: Number(match[6] ?? 0),
    utc: match[7] === 'Z',
    zone: params.TZID ?? null,
  };
}

function safeZone(zone: string | null | undefined, fallback: string): string {
  if (!zone) return fallback;
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: zone });
    return zone;
  } catch {
    return fallback;
  }
}

function stampToDate(stamp: ParsedStamp, dashboardTz: string): Date {
  if (stamp.allDay) return zonedTimeToUtc(stamp.ymd.y, stamp.ymd.m, stamp.ymd.d, 0, 0, dashboardTz);
  if (stamp.utc) {
    return new Date(Date.UTC(stamp.ymd.y, stamp.ymd.m - 1, stamp.ymd.d, stamp.hour, stamp.minute, stamp.second));
  }
  const zone = safeZone(stamp.zone, dashboardTz);
  return zonedTimeToUtc(stamp.ymd.y, stamp.ymd.m, stamp.ymd.d, stamp.hour, stamp.minute, zone);
}

function parseByDay(value: string): number[] {
  const days: number[] = [];
  for (const token of value.split(',')) {
    const match = /(?:[+-]?\d{1,2})?(SU|MO|TU|WE|TH|FR|SA)/i.exec(token.trim());
    if (!match) continue;
    const day = WEEKDAY_TOKEN[match[1].toUpperCase()];
    if (day != null && !days.includes(day)) days.push(day);
  }
  return days;
}

function parseRrule(value: string, dashboardTz: string): RRule | null {
  const bits: Record<string, string> = {};
  for (const part of value.split(';')) {
    const eq = part.indexOf('=');
    if (eq < 0) continue;
    bits[part.slice(0, eq).trim().toUpperCase()] = part.slice(eq + 1).trim();
  }
  const freq = bits.FREQ as Frequency;
  if (freq !== 'DAILY' && freq !== 'WEEKLY' && freq !== 'MONTHLY' && freq !== 'YEARLY') return null;
  const interval = Math.max(1, Number(bits.INTERVAL) || 1);
  const countNumber = bits.COUNT ? Number(bits.COUNT) : null;
  let until: Date | null = null;
  if (bits.UNTIL) {
    const untilParams: Record<string, string> = /^\d{8}$/.test(bits.UNTIL) ? { VALUE: 'DATE' } : {};
    const stamp = parseStamp(bits.UNTIL, untilParams);
    if (stamp?.allDay) {
      const next = addDays(stamp.ymd, 1);
      until = zonedTimeToUtc(next.y, next.m, next.d, 0, 0, dashboardTz);
    } else if (stamp) {
      until = stampToDate(stamp, dashboardTz);
    }
  }
  const byday = bits.BYDAY ? parseByDay(bits.BYDAY) : [];
  return {
    freq,
    interval,
    count: countNumber && Number.isFinite(countNumber) && countNumber > 0 ? Math.floor(countNumber) : null,
    until,
    byday: byday.length ? byday : null,
  };
}

function parseDurationMs(value: string): number | null {
  const match = /^P(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?)?$/i.exec(value.trim());
  if (!match) return null;
  const days = Number(match[1] ?? 0);
  const hours = Number(match[2] ?? 0);
  const minutes = Number(match[3] ?? 0);
  const seconds = Number(match[4] ?? 0);
  return ((days * 24 + hours) * 60 + minutes) * 60_000 + seconds * 1_000;
}

function weekIndexSunday(ymd: Ymd): number {
  const utc = Date.UTC(ymd.y, ymd.m - 1, ymd.d);
  const sunday = utc - new Date(utc).getUTCDay() * 86_400_000;
  return Math.round(sunday / 86_400_000 / 7);
}

function patternMatch(event: NormEvent, day: Ymd): boolean {
  const rule = event.rrule;
  if (!rule) return ymdKey(day) === ymdKey(event.startYmd);
  if (compareYmd(day, event.startYmd) < 0) return false;
  if (rule.freq === 'DAILY') {
    const span = diffDays(event.startYmd, day);
    if (span % rule.interval !== 0) return false;
    if (rule.byday && !rule.byday.includes(weekdayFromYmd(day))) return false;
    return true;
  }
  if (rule.freq === 'WEEKLY') {
    const byday = rule.byday ?? [weekdayFromYmd(event.startYmd)];
    if (!byday.includes(weekdayFromYmd(day))) return false;
    const weeks = weekIndexSunday(day) - weekIndexSunday(event.startYmd);
    return weeks >= 0 && weeks % rule.interval === 0;
  }
  if (rule.freq === 'MONTHLY') {
    if (day.d !== event.startYmd.d) return false;
    const months = (day.y - event.startYmd.y) * 12 + (day.m - event.startYmd.m);
    return months >= 0 && months % rule.interval === 0;
  }
  if (day.m !== event.startYmd.m || day.d !== event.startYmd.d) return false;
  const years = day.y - event.startYmd.y;
  return years >= 0 && years % rule.interval === 0;
}

/** 1-based index of this day among occurrences. Only used when COUNT is set. */
function occurrenceOrdinal(event: NormEvent, day: Ymd): number {
  const rule = event.rrule;
  if (!rule) return ymdKey(day) === ymdKey(event.startYmd) ? 1 : 0;
  let count = 0;
  let cursor = event.startYmd;
  const step = rule.freq === 'DAILY' && !rule.byday ? rule.interval : 1;
  for (let guard = 0; guard < 20_000 && compareYmd(cursor, day) <= 0; guard++) {
    if (patternMatch(event, cursor) && !event.exdates.has(ymdKey(cursor))) {
      count += 1;
      if (ymdKey(cursor) === ymdKey(day)) return count;
    }
    cursor = addDays(cursor, step);
  }
  return count + 1;
}

function isOccurrenceStart(event: NormEvent, day: Ymd): boolean {
  if (event.exdates.has(ymdKey(day))) return false;
  if (!event.rrule) return ymdKey(day) === ymdKey(event.startYmd);
  if (!patternMatch(event, day)) return false;
  if (event.rrule.until) {
    const instant = event.allDay
      ? zonedTimeToUtc(day.y, day.m, day.d, 12, 0, 'UTC')
      : zonedTimeToUtc(day.y, day.m, day.d, event.hour, event.minute, event.zone);
    if (instant > event.rrule.until) return false;
  }
  if (event.rrule.count != null && occurrenceOrdinal(event, day) > event.rrule.count) return false;
  return true;
}

type RawEvent = {
  uid?: string;
  title?: string;
  location?: string;
  start?: { value: string; params: Record<string, string> };
  end?: { value: string; params: Record<string, string> };
  duration?: string;
  rrule?: string;
  exdates: { value: string; params: Record<string, string> }[];
};

function finalize(raw: RawEvent, dashboardTz: string, index: number): NormEvent | null {
  if (!raw.start) return null;
  const startStamp = parseStamp(raw.start.value, raw.start.params);
  if (!startStamp) return null;
  const zone = startStamp.utc ? 'UTC' : safeZone(startStamp.zone, dashboardTz);
  const start = stampToDate(startStamp, dashboardTz);
  let end: Date;
  let allDayDays = 1;
  if (startStamp.allDay) {
    const endStamp = raw.end ? parseStamp(raw.end.value, raw.end.params) : null;
    if (endStamp?.allDay) allDayDays = Math.max(1, diffDays(startStamp.ymd, endStamp.ymd));
    const endYmd = addDays(startStamp.ymd, allDayDays);
    end = zonedTimeToUtc(endYmd.y, endYmd.m, endYmd.d, 0, 0, dashboardTz);
  } else if (raw.end) {
    const endStamp = parseStamp(raw.end.value, raw.end.params);
    end = endStamp ? stampToDate(endStamp, dashboardTz) : new Date(start.getTime() + 30 * 60_000);
    if (end.getTime() <= start.getTime()) end = new Date(start.getTime() + 30 * 60_000);
  } else if (raw.duration) {
    const ms = parseDurationMs(raw.duration);
    end = new Date(start.getTime() + (ms && ms > 0 ? ms : 30 * 60_000));
  } else {
    end = new Date(start.getTime() + 30 * 60_000);
  }

  const exdates = new Set<string>();
  for (const item of raw.exdates) {
    for (const piece of item.value.split(',')) {
      const stamp = parseStamp(piece.trim(), item.params);
      if (stamp) exdates.add(ymdKey(stamp.ymd));
    }
  }

  return {
    uid: raw.uid || `${raw.title ?? 'event'}-${index}`,
    title: raw.title?.trim() || 'Untitled',
    location: raw.location?.trim() || undefined,
    allDay: startStamp.allDay,
    start,
    end,
    zone,
    hour: startStamp.hour,
    minute: startStamp.minute,
    startYmd: startStamp.ymd,
    allDayDays,
    rrule: raw.rrule ? parseRrule(raw.rrule, dashboardTz) : null,
    exdates,
  };
}

function parseIcs(text: string, dashboardTz: string): NormEvent[] {
  const stack: string[] = [];
  let current: RawEvent | null = null;
  const events: NormEvent[] = [];
  for (const line of unfold(text)) {
    const prop = splitProp(line);
    if (!prop) continue;
    if (prop.name === 'BEGIN') {
      stack.push(prop.value.toUpperCase());
      if (prop.value.toUpperCase() === 'VEVENT') current = { exdates: [] };
      continue;
    }
    if (prop.name === 'END') {
      const ending = stack.pop();
      if (ending === 'VEVENT' && current) {
        const event = finalize(current, dashboardTz, events.length);
        if (event) events.push(event);
        current = null;
      }
      continue;
    }
    if (!current || stack[stack.length - 1] !== 'VEVENT') continue;
    if (prop.name === 'UID') current.uid = prop.value;
    else if (prop.name === 'SUMMARY') current.title = unescapeText(prop.value);
    else if (prop.name === 'LOCATION') current.location = unescapeText(prop.value);
    else if (prop.name === 'DTSTART') current.start = { value: prop.value, params: prop.params };
    else if (prop.name === 'DTEND') current.end = { value: prop.value, params: prop.params };
    else if (prop.name === 'DURATION') current.duration = prop.value;
    else if (prop.name === 'RRULE') current.rrule = prop.value;
    else if (prop.name === 'EXDATE') current.exdates.push({ value: prop.value, params: prop.params });
  }
  return events;
}

function coversTomorrow(event: NormEvent, tomorrow: Ymd, windowStart: Date, windowEnd: Date, timeZone: string): { start: Date; end: Date } | null {
  if (!event.rrule && !event.allDay) {
    if (event.start < windowEnd && event.end > windowStart) return { start: event.start, end: event.end };
    return null;
  }

  const lookback = event.allDay ? event.allDayDays : 1;
  for (let offset = lookback - 1; offset >= 0; offset--) {
    const day = addDays(tomorrow, -offset);
    if (!isOccurrenceStart(event, day)) continue;
    if (event.allDay) {
      const endYmd = addDays(day, event.allDayDays);
      return {
        start: zonedTimeToUtc(day.y, day.m, day.d, 0, 0, timeZone),
        end: zonedTimeToUtc(endYmd.y, endYmd.m, endYmd.d, 0, 0, timeZone),
      };
    }
    const start = zonedTimeToUtc(day.y, day.m, day.d, event.hour, event.minute, event.zone);
    const duration = Math.max(60_000, event.end.getTime() - event.start.getTime());
    const end = new Date(start.getTime() + duration);
    if (start < windowEnd && end > windowStart) return { start, end };
  }
  return null;
}

/** Events that overlap the dashboard's local tomorrow. Recurrence support covers daily, weekly, monthly, and yearly rules. */
export function icsEventsTomorrow(ics: string, now: Date, timeZone: string): CalendarEvent[] {
  const today = getZonedParts(now, timeZone);
  const tomorrow = addDays(today, 1);
  const dayAfter = addDays(tomorrow, 1);
  const windowStart = zonedTimeToUtc(tomorrow.y, tomorrow.m, tomorrow.d, 0, 0, timeZone);
  const windowEnd = zonedTimeToUtc(dayAfter.y, dayAfter.m, dayAfter.d, 0, 0, timeZone);
  const result: CalendarEvent[] = [];
  for (const event of parseIcs(ics, timeZone)) {
    const hit = coversTomorrow(event, tomorrow, windowStart, windowEnd, timeZone);
    if (!hit) continue;
    result.push({
      id: `${event.uid}@${ymdKey(tomorrow)}`,
      title: event.title,
      start: hit.start,
      end: hit.end,
      allDay: event.allDay,
      location: event.location,
    });
  }
  result.sort((a, b) => {
    if (a.allDay !== b.allDay) return a.allDay ? -1 : 1;
    return a.start.getTime() - b.start.getTime();
  });
  return result;
}
