import { describe, expect, it } from 'vitest';
import { eventCountdown, explainGitHubStatus, feedAge, githubFeedUrl, parseFeedJson, upcomingFeedEvents } from './feed';
import { zonedTimeToUtc } from './time';

const zone = 'America/New_York';
const now = zonedTimeToUtc(2026, 12, 2, 14, 10, zone);

const feedJson = `{
  "schema": 1,
  "updated_at": "2026-12-02T13:52:00-05:00",
  "agent": {
    "name": "Developer",
    "now": [{ "title": "Board", "status": "Building", "since": "2026-12-02T13:20:00-05:00", "extra": true }],
    "next": [{ "title": "Review" }],
    "recent": [{ "title": "", "status": "skip" }, { "title": "Weather", "status": "Done", "at": "2026-12-02T11:15:00-05:00" }]
  },
  "calendar": [
    { "title": "Past", "start": "2026-12-02T09:00:00-05:00", "end": "2026-12-02T10:00:00-05:00" },
    { "title": "Focus block", "start": "2026-12-02T16:00:00-05:00", "end": "2026-12-02T17:30:00-05:00", "location": "Home" },
    { "title": "Standup", "start": "2026-12-03T09:00:00-05:00", "end": "2026-12-03T09:15:00-05:00" },
    { "title": "Market", "start": "2026-12-05", "end": "2026-12-05", "all_day": true }
  ],
  "future_field": { "ok": true }
}`;

describe('assistant feed', () => {
  it('tolerates missing fields and unknown properties', () => {
    const feed = parseFeedJson(feedJson);
    expect(feed.agentName).toBe('Developer');
    expect(feed.now[0]?.status).toBe('Building');
    expect(feed.next[0]?.status).toBe('');
    expect(feed.recent.map((item) => item.title)).toEqual(['Weather']);
  });

  it('keeps remaining events and counts down to the next one', () => {
    const events = upcomingFeedEvents(parseFeedJson(feedJson), now, zone);
    expect(events.map((event) => event.title)).toEqual(['Focus block', 'Standup', 'Market']);
    expect(eventCountdown(events[0], now)).toBe('in 1h 50m');
    expect(events[0].dayLabel).toBe('Today');
    expect(events[2].timeLabel).toBe('All day');
  });

  it('flags data older than 45 minutes', () => {
    expect(feedAge('2026-12-02T13:52:00-05:00', now)).toEqual({ label: 'updated 18 min ago', stale: false });
    const staleNow = new Date(now.getTime() + 40 * 60_000);
    expect(feedAge('2026-12-02T13:52:00-05:00', staleNow).stale).toBe(true);
    expect(feedAge(null, now).label).toBe('updated time unknown');
  });

  it('builds the GitHub contents URL and explains auth errors', () => {
    expect(githubFeedUrl('uniquemozilla22', 'nightstand-feed', 'feed.json')).toBe(
      'https://api.github.com/repos/uniquemozilla22/nightstand-feed/contents/feed.json',
    );
    expect(explainGitHubStatus(401)).toMatch(/rejected the token/);
    expect(explainGitHubStatus(404)).toMatch(/could not find/i);
  });
});
