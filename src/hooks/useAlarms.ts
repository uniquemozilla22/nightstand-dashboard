import { useEffect, useMemo, useRef, useState } from 'react';
import {
  dueKey,
  findUpcoming,
  isAlarmDue,
  sanitizeAlarm,
  sortAlarms,
  type Alarm,
  type SnoozeState,
  type Upcoming,
} from '../lib/alarms';
import { KEYS, readJson, writeJson } from '../lib/storage';

export type RingingAlarm = { id: string; label: string; hour: number; minute: number };

export type Ringing = {
  via: 'schedule' | 'snooze';
  alarms: RingingAlarm[];
};

function loadAlarms(): Alarm[] {
  const raw = readJson<unknown>(KEYS.alarms, []);
  if (!Array.isArray(raw)) return [];
  return raw.map(sanitizeAlarm).filter((alarm): alarm is Alarm => alarm != null);
}

function loadSnooze(): SnoozeState | null {
  const raw = readJson<unknown>(KEYS.snooze, null);
  if (!raw || typeof raw !== 'object') return null;
  const record = raw as Record<string, unknown>;
  if (typeof record.until !== 'number' || !Number.isFinite(record.until)) return null;
  const alarmIds = Array.isArray(record.alarmIds) ? record.alarmIds.filter((id): id is string => typeof id === 'string') : [];
  return {
    until: record.until,
    label: typeof record.label === 'string' ? record.label : 'Alarm',
    alarmIds,
  };
}

export function useAlarms(now: Date, timeZone: string): {
  alarms: Alarm[];
  ringing: Ringing | null;
  upcoming: Upcoming | null;
  add: (input: { hour: number; minute: number; label: string; days: number[] }) => void;
  toggle: (id: string) => void;
  remove: (id: string) => void;
  dismiss: () => void;
  snooze: (minutes?: number) => void;
} {
  const [alarms, setAlarms] = useState<Alarm[]>(loadAlarms);
  const [snooze, setSnooze] = useState<SnoozeState | null>(loadSnooze);
  const [ringing, setRinging] = useState<Ringing | null>(null);
  const ringingRef = useRef<Ringing | null>(null);
  const alarmsRef = useRef(alarms);
  const snoozeRef = useRef(snooze);
  const triggered = useRef(new Set<string>());
  alarmsRef.current = alarms;
  snoozeRef.current = snooze;

  const persistAlarms = (next: Alarm[]) => {
    alarmsRef.current = next;
    setAlarms(next);
    writeJson(KEYS.alarms, next);
  };

  const persistSnooze = (next: SnoozeState | null) => {
    snoozeRef.current = next;
    setSnooze(next);
    if (next) writeJson(KEYS.snooze, next);
    else localStorage.removeItem(KEYS.snooze);
  };

  useEffect(() => {
    if (ringingRef.current) return;
    const due = alarmsRef.current.filter((alarm) => {
      if (!isAlarmDue(alarm, now, timeZone)) return false;
      return !triggered.current.has(dueKey(alarm, now, timeZone));
    });
    if (due.length > 0) {
      for (const alarm of due) triggered.current.add(dueKey(alarm, now, timeZone));
      const next: Ringing = {
        via: 'schedule',
        alarms: due.map((alarm) => ({ id: alarm.id, label: alarm.label, hour: alarm.hour, minute: alarm.minute })),
      };
      ringingRef.current = next;
      setRinging(next);
      return;
    }
    const pending = snoozeRef.current;
    if (pending && pending.until <= now.getTime()) {
      persistSnooze(null);
      const matched = pending.alarmIds
        .map((id) => alarmsRef.current.find((alarm) => alarm.id === id))
        .filter((alarm): alarm is Alarm => Boolean(alarm));
      const source = matched.length
        ? matched
        : [{ id: 'snooze', label: pending.label, hour: 0, minute: 0, enabled: true, days: [] }];
      const next: Ringing = {
        via: 'snooze',
        alarms: source.map((alarm) => ({ id: alarm.id, label: alarm.label, hour: alarm.hour, minute: alarm.minute })),
      };
      ringingRef.current = next;
      setRinging(next);
    }
  }, [now, timeZone]);

  const dismiss = () => {
    const current = ringingRef.current;
    ringingRef.current = null;
    setRinging(null);
    if (!current) return;
    const ids = new Set(current.alarms.map((alarm) => alarm.id));
    const next = alarmsRef.current.map((alarm) =>
      ids.has(alarm.id) && alarm.days.length === 0 ? { ...alarm, enabled: false } : alarm,
    );
    if (next.some((alarm, index) => alarm !== alarmsRef.current[index])) persistAlarms(next);
  };

  const snoozeMinutes = (minutes = 9) => {
    const current = ringingRef.current;
    if (!current) return;
    const label = current.alarms.map((alarm) => alarm.label).filter(Boolean).join(' · ') || 'Alarm';
    persistSnooze({
      until: Date.now() + minutes * 60_000,
      label,
      alarmIds: current.alarms.map((alarm) => alarm.id).filter((id) => id !== 'snooze'),
    });
    ringingRef.current = null;
    setRinging(null);
  };

  const add = (input: { hour: number; minute: number; label: string; days: number[] }) => {
    const alarm: Alarm = {
      id: crypto.randomUUID(),
      label: input.label.trim().slice(0, 80) || 'Alarm',
      hour: input.hour,
      minute: input.minute,
      enabled: true,
      days: [...new Set(input.days)].filter((day) => day >= 0 && day <= 6).sort((a, b) => a - b),
    };
    persistAlarms([...alarmsRef.current, alarm]);
  };

  const toggle = (id: string) => {
    persistAlarms(alarmsRef.current.map((alarm) => (alarm.id === id ? { ...alarm, enabled: !alarm.enabled } : alarm)));
  };

  const remove = (id: string) => {
    persistAlarms(alarmsRef.current.filter((alarm) => alarm.id !== id));
    if (snoozeRef.current?.alarmIds.includes(id)) {
      const alarmIds = snoozeRef.current.alarmIds.filter((alarmId) => alarmId !== id);
      if (alarmIds.length === 0) persistSnooze(null);
      else persistSnooze({ ...snoozeRef.current, alarmIds });
    }
  };

  const upcoming = useMemo(
    () => findUpcoming(alarms, now, timeZone, ringing ? null : snooze),
    [alarms, now, timeZone, ringing, snooze],
  );

  return {
    alarms: sortAlarms(alarms),
    ringing,
    upcoming,
    add,
    toggle,
    remove,
    dismiss,
    snooze: snoozeMinutes,
  };
}
