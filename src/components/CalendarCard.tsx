import { formatTimeShort } from '../lib/time';
import type { CalendarResult } from '../providers/calendar';
import { DemoTag } from './DemoTag';

export function CalendarCard({
  calendar,
  timeZone,
}: {
  calendar: CalendarResult & { status: 'loading' | 'ready' };
  timeZone: string;
}) {
  return (
    <section className="panel" aria-labelledby="calendar-heading">
      <header className="panel-head">
        <h2 id="calendar-heading">
          Tomorrow {calendar.demo ? <DemoTag /> : null}
        </h2>
        <span className="panel-note">{calendar.sourceLabel}</span>
      </header>
      {calendar.demo ? (
        <p className="demo-banner">Demo data. Add an ICS link in settings to use your calendar.</p>
      ) : null}
      {calendar.status === 'loading' ? <p className="muted">Loading tomorrow…</p> : null}
      {calendar.error ? (
        <p className="error-text" role="alert">
          {calendar.error}
        </p>
      ) : null}
      {!calendar.error && calendar.status === 'ready' && calendar.events.length === 0 ? (
        <p className="empty">Nothing scheduled tomorrow.</p>
      ) : null}
      {calendar.events.length > 0 ? (
        <ul className="event-list">
          {calendar.events.slice(0, 12).map((event) => (
            <li key={event.id} className="event">
              <div className="event-time">{event.allDay ? 'All day' : formatTimeShort(event.start, timeZone)}</div>
              <div>
                <div className="event-title">{event.title}</div>
                {event.location ? <div className="event-loc">{event.location}</div> : null}
              </div>
            </li>
          ))}
        </ul>
      ) : null}
      {calendar.events.length > 12 ? <p className="muted">+ {calendar.events.length - 12} more</p> : null}
    </section>
  );
}
