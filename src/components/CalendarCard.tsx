import { formatTimeShort } from '../lib/time';
import type { CalendarResult } from '../providers/calendar';
import type { FeedState } from '../hooks/useFeed';
import { DemoTag } from './DemoTag';

export function CalendarCard({
  calendar,
  timeZone,
  feed,
}: {
  calendar: CalendarResult & { status: 'loading' | 'ready' };
  timeZone: string;
  feed: FeedState;
}) {
  if (feed.configured) return <ComingUp feed={feed} />;
  return <Tomorrow calendar={calendar} timeZone={timeZone} />;
}

function Tomorrow({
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
      {calendar.demo ? <p className="demo-banner">Demo data. Add an ICS link in settings, or connect the assistant feed.</p> : null}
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

function ComingUp({ feed }: { feed: FeedState }) {
  const next = feed.upcoming[0];
  return (
    <section className="panel" aria-labelledby="calendar-heading">
      <header className="panel-head">
        <h2 id="calendar-heading">
          Coming up {feed.demo ? <DemoTag /> : null}
        </h2>
        <span className="panel-note">{feed.demo ? 'Sample feed' : 'Assistant feed'}</span>
      </header>
      {feed.demo ? <p className="demo-banner">Demo data from the bundled sample feed.</p> : null}
      {feed.status === 'loading' && !feed.feed ? <p className="muted">Loading the feed…</p> : null}
      {feed.error && feed.upcoming.length === 0 ? (
        <p className="error-text" role="alert">
          {feed.error}
        </p>
      ) : null}
      {feed.status === 'ready' && feed.upcoming.length === 0 ? <p className="empty">Nothing coming up.</p> : null}
      {next ? (
        <div className="next-event">
          <p className="event-kicker">
            {next.dayLabel} · {next.timeLabel}
          </p>
          <p className="next-event-title">{next.title}</p>
          <p className="event-countdown">{next.countdown}</p>
          {next.location ? <p className="event-loc">{next.location}</p> : null}
        </div>
      ) : null}
      {feed.upcoming.length > 1 ? (
        <ul className="event-list">
          {feed.upcoming.slice(1, 6).map((event) => (
            <li key={event.id} className="event">
              <div className="event-time">
                {event.dayLabel}
                <span className="device-sub">{event.timeLabel}</span>
              </div>
              <div>
                <div className="event-title">{event.title}</div>
                {event.location ? <div className="event-loc">{event.location}</div> : null}
              </div>
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  );
}
