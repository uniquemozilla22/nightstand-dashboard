import {
  addDays,
  formatTimeShort,
  getZonedParts,
  zonedTimeToUtc,
  type Ymd,
} from './time';

export type Alarm = {
  id: string;
  label: string;
  hour: number;
  minute: number;
  enabled: boolean;
  /** Empty means ring once, at the next occurrence. Otherwise 0 = Sunday … 6 = Saturday. */
  days: number[];
};

export type SnoozeState = {
  until: number;
  label: string;
  alarmIds: string[];
};

export type Upcoming = {
  at: Date;
  label: string;
  detail: string;
  snoozed: boolean;
};

const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;

export function alarmRepeatLabel(days: number[]): string {
  const sorted = [...new Set(days.filter((day) => day >= 0 && day <= 6))].sort((a, b) => a - b);
  if (sorted.length === 0) return 'Once';
  if (sorted.length === 7) return 'Every day';
  const same = (want: number[]) => want.length === sorted.length && want.every((day, index) => day === sorted[index]);
  if (same([1, 2, 3, 4, 5])) return 'Weekdays';
  if (same([0, 6])) return 'Weekends';
  return sorted.map((day) => DAY_NAMES[day]).join(' ');
}

export function nextAlarmInstant(alarm: Alarm, now: Date, timeZone: string): Date | null {
  if (!alarm.enabled) return null;
  const today = getZonedParts(now, timeZone);
  for (let offset = 0; offset < 8; offset++) {
    const ymd: Ymd = addDays(today, offset);
    const weekday = new Date(Date.UTC(ymd.y, ymd.m - 1, ymd.d)).getUTCDay();
    if (alarm.days.length > 0 && !alarm.days.includes(weekday)) continue;
    const at = zonedTimeToUtc(ymd.y, ymd.m, ymd.d, alarm.hour, alarm.minute, timeZone);
    if (at.getTime() - now.getTime() > 1_500) return at;
  }
  return null;
}

/** True during the 90 seconds after a scheduled alarm time, in the dashboard timezone. */
export function isAlarmDue(alarm: Alarm, now: Date, timeZone: string): boolean {
  if (!alarm.enabled) return false;
  const parts = getZonedParts(now, timeZone);
  if (alarm.days.length > 0 && !alarm.days.includes(parts.weekday)) return false;
  const at = zonedTimeToUtc(parts.y, parts.m, parts.d, alarm.hour, alarm.minute, timeZone);
  const delta = now.getTime() - at.getTime();
  return delta >= 0 && delta < 90_000;
}

export function dueKey(alarm: Alarm, now: Date, timeZone: string): string {
  const parts = getZonedParts(now, timeZone);
  return `${alarm.id}|${parts.y}-${parts.m}-${parts.d}|${alarm.hour}:${alarm.minute}`;
}

export function formatLead(target: Date, now: Date): string {
  const minutes = Math.round((target.getTime() - now.getTime()) / 60_000);
  if (minutes <= 0) return 'now';
  if (minutes < 60) return `in ${minutes} min`;
  const hours = Math.floor(minutes / 60);
  const remain = minutes % 60;
  if (hours < 36) return remain ? `in ${hours}h ${remain}m` : `in ${hours}h`;
  const days = Math.floor(hours / 24);
  const left = hours % 24;
  return left ? `in ${days}d ${left}h` : `in ${days}d`;
}

export function describeWhen(target: Date, now: Date, timeZone: string): string {
  const today = getZonedParts(now, timeZone);
  const then = getZonedParts(target, timeZone);
  const delta =
    Date.UTC(then.y, then.m - 1, then.d) - Date.UTC(today.y, today.m - 1, today.d);
  const days = Math.round(delta / 86_400_000);
  const time = formatTimeShort(target, timeZone);
  if (days === 0) return `Today · ${time}`;
  if (days === 1) return `Tomorrow · ${time}`;
  const weekday = new Intl.DateTimeFormat('en-US', { timeZone, weekday: 'long' }).format(target);
  return `${weekday} · ${time}`;
}

export function findUpcoming(
  alarms: Alarm[],
  now: Date,
  timeZone: string,
  snooze: SnoozeState | null,
): Upcoming | null {
  const items: Upcoming[] = [];
  for (const alarm of alarms) {
    const at = nextAlarmInstant(alarm, now, timeZone);
    if (!at) continue;
    items.push({
      at,
      label: alarm.label.trim() || 'Alarm',
      detail: `${describeWhen(at, now, timeZone)} · ${alarmRepeatLabel(alarm.days)}`,
      snoozed: false,
    });
  }
  if (snooze && snooze.until > now.getTime()) {
    const at = new Date(snooze.until);
    items.push({
      at,
      label: snooze.label || 'Alarm',
      detail: `Snoozed · ${describeWhen(at, now, timeZone)}`,
      snoozed: true,
    });
  }
  items.sort((a, b) => a.at.getTime() - b.at.getTime());
  return items[0] ?? null;
}

export function sanitizeAlarm(value: unknown): Alarm | null {
  if (!value || typeof value !== 'object') return null;
  const record = value as Record<string, unknown>;
  if (typeof record.id !== 'string' || !record.id) return null;
  const hour = Number(record.hour);
  const minute = Number(record.minute);
  if (!Number.isInteger(hour) || hour < 0 || hour > 23) return null;
  if (!Number.isInteger(minute) || minute < 0 || minute > 59) return null;
  const days = Array.isArray(record.days)
    ? [...new Set(record.days.map((day) => Number(day)).filter((day) => Number.isInteger(day) && day >= 0 && day <= 6))]
    : [];
  const label = typeof record.label === 'string' ? record.label.trim().slice(0, 80) : '';
  return {
    id: record.id,
    label: label || 'Alarm',
    hour,
    minute,
    enabled: record.enabled !== false,
    days,
  };
}

export function sortAlarms(alarms: Alarm[]): Alarm[] {
  return [...alarms].sort((a, b) => a.hour * 60 + a.minute - (b.hour * 60 + b.minute) || a.label.localeCompare(b.label));
}
