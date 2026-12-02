import { describe, expect, it } from 'vitest';
import { formatHourMinute, getZonedParts, zonedTimeToUtc } from './time';

describe('zonedTimeToUtc', () => {
  it('converts New York standard time to UTC', () => {
    const date = zonedTimeToUtc(2026, 12, 2, 12, 0, 'America/New_York');
    expect(date.toISOString()).toBe('2026-12-02T17:00:00.000Z');
    const parts = getZonedParts(date, 'America/New_York');
    expect(parts).toMatchObject({ y: 2026, m: 12, d: 2, hour: 12, minute: 0 });
  });

  it('converts New York daylight time to UTC', () => {
    const date = zonedTimeToUtc(2026, 7, 1, 12, 0, 'America/New_York');
    expect(date.toISOString()).toBe('2026-07-01T16:00:00.000Z');
  });
});

describe('formatHourMinute', () => {
  it('formats midnight and noon', () => {
    expect(formatHourMinute(0, 5)).toEqual({ time: '12:05', period: 'AM' });
    expect(formatHourMinute(12, 0)).toEqual({ time: '12:00', period: 'PM' });
    expect(formatHourMinute(21, 7)).toEqual({ time: '9:07', period: 'PM' });
  });
});
