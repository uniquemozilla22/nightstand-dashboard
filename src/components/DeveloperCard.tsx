import { formatTimeShort } from '../lib/time';
import type { FeedState } from '../hooks/useFeed';
import { DemoTag } from './DemoTag';

function whenLabel(value: string | undefined, timeZone: string): string | null {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return formatTimeShort(date, timeZone);
}

export function DeveloperCard({ feed, timeZone }: { feed: FeedState; timeZone: string }) {
  const name = feed.feed?.agentName || 'Developer';
  return (
    <section className="panel agent-panel" aria-labelledby="agent-heading">
      <header className="panel-head">
        <h2 id="agent-heading">
          {name} {feed.demo ? <DemoTag /> : null}
        </h2>
        {feed.ageLabel ? (
          <span className="panel-note">
            {feed.ageLabel}
            {feed.stale ? <span className="stale-tag">Stale</span> : null}
          </span>
        ) : null}
      </header>
      {!feed.configured ? (
        <p className="empty">Connect the assistant feed in settings to see what Developer is doing.</p>
      ) : null}
      {feed.configured && feed.status === 'loading' && !feed.feed ? <p className="muted">Loading the feed…</p> : null}
      {feed.error ? (
        <p className="error-text" role="alert">
          {feed.error}
        </p>
      ) : null}
      {feed.feed ? (
        <div className="agent-columns">
          <div>
            <h3 className="group-label">Now</h3>
            {feed.feed.now.length === 0 ? <p className="muted">Nothing running</p> : null}
            <ul className="agent-list">
              {feed.feed.now.map((item, index) => (
                <li key={`now-${index}-${item.title}`} className="agent-item">
                  <span className="pulse-dot" aria-hidden="true" />
                  <div>
                    <div className="event-title">{item.title}</div>
                    <div className="device-sub">
                      {item.status || 'Running'}
                      {whenLabel(item.since, timeZone) ? ` · since ${whenLabel(item.since, timeZone)}` : ''}
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          </div>
          <div>
            <h3 className="group-label">Up next</h3>
            {feed.feed.next.length === 0 ? <p className="muted">Nothing queued</p> : null}
            <ul className="agent-list">
              {feed.feed.next.slice(0, 3).map((item, index) => (
                <li key={`next-${index}-${item.title}`} className="agent-item">
                  <div>
                    <div className="event-title">{item.title}</div>
                    {item.status ? <div className="device-sub">{item.status}</div> : null}
                  </div>
                </li>
              ))}
            </ul>
          </div>
          <div>
            <h3 className="group-label">Recent</h3>
            {feed.feed.recent.length === 0 ? <p className="muted">Nothing recent</p> : null}
            <ul className="agent-list">
              {feed.feed.recent.slice(0, 3).map((item, index) => (
                <li key={`recent-${index}-${item.title}`} className="agent-item">
                  <div>
                    <div className="event-title">{item.title}</div>
                    <div className="device-sub">
                      {item.status}
                      {whenLabel(item.at, timeZone) ? ` · ${whenLabel(item.at, timeZone)}` : ''}
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </div>
      ) : null}
    </section>
  );
}
