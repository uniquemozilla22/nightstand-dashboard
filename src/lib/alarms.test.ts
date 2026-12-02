import { describe, expect, it } from 'vitest';
import { alarmRepeatLabel, findUpcoming, isAlarmDue, nextAlarmInstant, type Alarm } from './alarms';
import { zonedTimeToUtc } from './time';

const zone = 'America/New_York';

function alarm(partial: Partial<Alarm> & Pick<Alarm, 'hour' | 'minute'>): Alarm {
  return {
    id: partial.id ?? 'a',
    label: partial.label ?? 'Wake',
    hour: partial.hour,
    minute: partial.minute,
    enabled: partial.enabled ?? true,
    days: partial.days ?? [],
  };
}

describe('alarms', () => {
  const now = zonedTimeToUtc(2026, 12, 1, 22, 0, zone);

  it('finds the next daily alarm on the following morning', () => {
    const next = nextAlarmInstant(alarm({ hour: 7, minute: 0, days: [0, 1, 2, 3, 4, 5, 6] }), now, zone);
    expect(next?.toISOString()).toBe('2026-12-02T12:00:00.000Z');
  });

  it('skips disabled alarms and labels weekdays', () => {
    expect(alarmRepeatLabel([1, 2, 3, 4, 5])).toBe('Weekdays');
    expect(alarmRepeatLabel([])).toBe('Once');
    const upcoming = findUpcoming(
      [
        alarm({ id: 'off', hour: 6, minute: 0, enabled: false, days: [1, 2, 3, 4, 5] }),
        alarm({ id: 'on', hour: 7, minute: 30, days: [1, 2, 3, 4, 5], label: 'Standup' }),
      ],
      now,
      zone,
      null,
    );
    expect(upcoming?.label).toBe('Standup');
    expect(upcoming?.at.toISOString()).toBe('2026-12-02T12:30:00.000Z');
  });

  it('is due only inside the alarm minute', () => {
    const item = alarm({ hour: 7, minute: 0, days: [] });
    const at = zonedTimeToUtc(2026, 12, 2, 7, 0, zone);
    expect(isAlarmDue(item, new Date(at.getTime() + 10_000), zone)).toBe(true);
    expect(isAlarmDue(item, new Date(at.getTime() + 120_000), zone)).toBe(false);
    expect(isAlarmDue(item, new Date(at.getTime() - 5_000), zone)).toBe(false);
  });

  it('prefers a sooner snooze', () => {
    const upcoming = findUpcoming([alarm({ hour: 9, minute: 0, days: [0, 1, 2, 3, 4, 5, 6] })], now, zone, {
      until: now.getTime() + 5 * 60_000,
      label: 'Wake',
      alarmIds: ['a'],
    });
    expect(upcoming?.snoozed).toBe(true);
  });
});
