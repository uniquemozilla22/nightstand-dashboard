import type { ReactNode } from 'react';
import { formatClock, formatLongDate, zoneLabel } from '../lib/time';

export function ClockBlock({ now, timeZone, hint }: { now: Date; timeZone: string; hint?: ReactNode }) {
  const clock = formatClock(now, timeZone);
  const [hour, minute] = clock.time.split(':');
  const spoken = `Current time ${clock.time} ${clock.period}, ${formatLongDate(now, timeZone)}`;
  return (
    <div className="clock-block">
      <h1 className="brand">Nightstand</h1>
      <p className="sr-only">{spoken}</p>
      <div className="clock-line" aria-hidden="true">
        <p className="clock-time">
          <span>{hour}</span>
          <span className="colon">:</span>
          <span>{minute}</span>
        </p>
        <span className="period">{clock.period}</span>
      </div>
      <p className="clock-date">{formatLongDate(now, timeZone)}</p>
      <p className="zone-label">{zoneLabel(timeZone)}</p>
      {hint}
    </div>
  );
}
