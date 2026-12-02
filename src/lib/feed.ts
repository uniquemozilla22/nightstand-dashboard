import { formatLead } from './alarms';
import { diffDays, formatTimeShort, formatWeekdayShort, getZonedParts, parseYmd, zonedTimeToUtc } from './time';
import { request } from './http';

export const STALE_AFTER_MS = 45 * 60 * 1000;
export const SAMPLE_FEED_URL = '/sample-feed.json';

export type FeedTask = {
  title: string;
  status: string;
  since?: string;
  at?: string;
};

export type FeedCalendarItem = {
  title: string;
  start: string;
  end?: string;
  allDay: boolean;
  location?: string;
};

export type AssistantFeed = {
  schema: number | null;
  updatedAt: string | null;
  agentName: string;
  now: FeedTask[];
  next: FeedTask[];
  recent: FeedTask[];
  calendar: FeedCalendarItem[];
};

export type UpcomingFeedEvent = {
  id: string;
  title: string;
  start: Date;
  end: Date | null;
  allDay: boolean;
  location?: string;
  dayLabel: string;
  timeLabel: string;
};

const SLUG = /^[A-Za-z0-9_.-]+$/;

function textOf(value: unknown, limit: number): string {
  return typeof value === 'string' ? value.trim().slice(0, limit) : '';
}

function tasksFrom(value: unknown): FeedTask[] {
  if (!Array.isArray(value)) return [];
  const tasks: FeedTask[] = [];
  for (const entry of value) {
    if (!entry || typeof entry !== 'object') continue;
    const record = entry as Record<string, unknown>;
    const title = textOf(record.title, 160);
    if (!title) continue;
    const since = textOf(record.since, 40);
    const at = textOf(record.at, 40);
    tasks.push({
      title,
      status: textOf(record.status, 80),
      since: since || undefined,
      at: at || undefined,
    });
  }
  return tasks;
}

function looksAllDay(value: string, flagged: boolean): boolean {
  return flagged || /^\d{4}-\d{2}-\d{2}$/.test(value.trim());
}

function calendarFrom(value: unknown): FeedCalendarItem[] {
  if (!Array.isArray(value)) return [];
  const items: FeedCalendarItem[] = [];
  for (const entry of value) {
    if (!entry || typeof entry !== 'object') continue;
    const record = entry as Record<string, unknown>;
    const title = textOf(record.title, 160);
    const start = textOf(record.start, 40);
    if (!title || !start) continue;
    const end = textOf(record.end, 40);
    const location = textOf(record.location, 80);
    items.push({
      title,
      start,
      end: end || undefined,
      allDay: looksAllDay(start, record.all_day === true || record.allDay === true),
      location: location || undefined,
    });
  }
  return items;
}

/** Accepts schema 1 and quietly ignores extra fields or missing sections. */
export function parseFeed(value: unknown): AssistantFeed {
  const record = value && typeof value === 'object' ? (value as Record<string, unknown>) : {};
  const agent = record.agent && typeof record.agent === 'object' ? (record.agent as Record<string, unknown>) : {};
  const schema = typeof record.schema === 'number' && Number.isFinite(record.schema) ? record.schema : null;
  const updated = textOf(record.updated_at, 40);
  const name = textOf(agent.name, 40);
  return {
    schema,
    updatedAt: updated || null,
    agentName: name || 'Developer',
    now: tasksFrom(agent.now),
    next: tasksFrom(agent.next),
    recent: tasksFrom(agent.recent),
    calendar: calendarFrom(record.calendar),
  };
}

export function parseFeedJson(text: string): AssistantFeed {
  let value: unknown;
  try {
    value = JSON.parse(text) as unknown;
  } catch {
    throw new Error('The feed is not valid JSON.');
  }
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new Error('The feed should be a JSON object.');
  }
  return parseFeed(value);
}

export function feedAge(updatedAt: string | null, now: Date): { label: string; stale: boolean } {
  if (!updatedAt) return { label: 'updated time unknown', stale: false };
  const at = new Date(updatedAt);
  if (Number.isNaN(at.getTime())) return { label: 'updated time unknown', stale: false };
  const delta = now.getTime() - at.getTime();
  const stale = delta > STALE_AFTER_MS;
  const minutes = Math.max(0, Math.round(delta / 60_000));
  if (minutes < 1) return { label: 'updated just now', stale };
  if (minutes < 60) return { label: `updated ${minutes} min ago`, stale };
  const hours = Math.floor(minutes / 60);
  const remain = minutes % 60;
  const label = remain ? `updated ${hours}h ${remain}m ago` : `updated ${hours}h ago`;
  return { label, stale };
}

type ParsedPoint = { date: Date; allDay: boolean };

export function parseFeedTime(value: string, allDay: boolean, timeZone: string): ParsedPoint | null {
  const trimmed = value.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    const ymd = parseYmd(trimmed);
    if (!ymd) return null;
    return { date: zonedTimeToUtc(ymd.y, ymd.m, ymd.d, 0, 0, timeZone), allDay: true };
  }
  if (/[zZ]$|[+-]\d{2}:\d{2}$/.test(trimmed)) {
    const date = new Date(trimmed);
    if (Number.isNaN(date.getTime())) return null;
    return { date, allDay: false };
  }
  const wall = /^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})/.exec(trimmed);
  if (!wall) {
    const date = new Date(trimmed);
    if (Number.isNaN(date.getTime())) return null;
    return { date, allDay };
  }
  return {
    date: zonedTimeToUtc(Number(wall[1]), Number(wall[2]), Number(wall[3]), Number(wall[4]), Number(wall[5]), timeZone),
    allDay: false,
  };
}

function dayLabel(date: Date, now: Date, timeZone: string): string {
  const today = getZonedParts(now, timeZone);
  const then = getZonedParts(date, timeZone);
  const days = diffDays(today, then);
  if (days === 0) return 'Today';
  if (days === 1) return 'Tomorrow';
  if (days > 1 && days < 7) return formatWeekdayShort(date, timeZone);
  return new Intl.DateTimeFormat('en-US', { timeZone, month: 'short', day: 'numeric' }).format(date);
}

/** Today's still-current events first, then later days. The first item is the next one. */
export function upcomingFeedEvents(feed: AssistantFeed, now: Date, timeZone: string): UpcomingFeedEvent[] {
  const today = getZonedParts(now, timeZone);
  const events: UpcomingFeedEvent[] = [];
  feed.calendar.forEach((item, index) => {
    const start = parseFeedTime(item.start, item.allDay, timeZone);
    if (!start) return;
    const end = item.end ? parseFeedTime(item.end, item.allDay, timeZone) : null;
    if (start.allDay) {
      const startDay = getZonedParts(start.date, timeZone);
      const endDay = end ? getZonedParts(end.date, timeZone) : startDay;
      if (diffDays(endDay, today) > 0) return;
      events.push({
        id: `${item.title}-${index}`,
        title: item.title,
        start: start.date,
        end: end?.date ?? null,
        allDay: true,
        location: item.location,
        dayLabel: dayLabel(start.date, now, timeZone),
        timeLabel: 'All day',
      });
      return;
    }
    const finish = end && !end.allDay ? end.date : null;
    if (finish && finish.getTime() <= now.getTime()) return;
    if (!finish && start.date.getTime() < now.getTime() - 60_000) return;
    events.push({
      id: `${item.title}-${index}`,
      title: item.title,
      start: start.date,
      end: finish,
      allDay: false,
      location: item.location,
      dayLabel: dayLabel(start.date, now, timeZone),
      timeLabel: formatTimeShort(start.date, timeZone),
    });
  });
  events.sort((a, b) => a.start.getTime() - b.start.getTime());
  return events;
}

export function eventCountdown(event: UpcomingFeedEvent, now: Date): string {
  if (event.allDay) {
    return event.dayLabel === 'Today' ? 'today' : event.dayLabel.toLowerCase();
  }
  if (event.start.getTime() <= now.getTime()) return 'now';
  return formatLead(event.start, now);
}

export function cleanFeedSlug(value: string, label: string): string {
  const trimmed = value.trim();
  if (!SLUG.test(trimmed)) {
    throw new Error(`${label} can only use letters, numbers, dots, dashes, and underscores.`);
  }
  return trimmed;
}

export function cleanFeedPath(value: string): string {
  const trimmed = value.trim().replace(/^\/+/, '');
  if (!trimmed || trimmed.split('/').some((part) => !part || part === '.' || part === '..' || !/^[A-Za-z0-9_.-]+$/.test(part))) {
    throw new Error('Use a path like feed.json.');
  }
  return trimmed;
}

export function githubFeedUrl(owner: string, repo: string, path: string): string {
  const safeOwner = cleanFeedSlug(owner, 'Owner');
  const safeRepo = cleanFeedSlug(repo, 'Repository');
  const safePath = cleanFeedPath(path);
  const encoded = safePath.split('/').map((part) => encodeURIComponent(part)).join('/');
  return `https://api.github.com/repos/${encodeURIComponent(safeOwner)}/${encodeURIComponent(safeRepo)}/contents/${encoded}`;
}

export function explainGitHubStatus(status: number): string {
  if (status === 401 || status === 403) return 'GitHub rejected the token. It needs Contents: Read-only on this repository.';
  if (status === 404) return 'GitHub could not find that file. Check the owner, repository, and path, and that the token can see the repo.';
  return `GitHub responded with ${status}.`;
}

function textFromBody(body: string): string {
  const trimmed = body.trim();
  if (!trimmed.startsWith('{')) return body;
  try {
    const parsed = JSON.parse(trimmed) as { encoding?: string; content?: string };
    if (parsed.encoding === 'base64' && typeof parsed.content === 'string') {
      const binary = atob(parsed.content.replace(/\s/g, ''));
      const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
      return new TextDecoder().decode(bytes);
    }
  } catch {
    return body;
  }
  return body;
}

export async function fetchAssistantFeed(options: {
  useSample: boolean;
  owner: string;
  repo: string;
  path: string;
  token: string;
}): Promise<AssistantFeed> {
  if (options.useSample) {
    let response: Response;
    try {
      response = await request(SAMPLE_FEED_URL);
    } catch (error) {
      if (error instanceof Error && error.message === 'The request timed out.') throw error;
      throw new Error('Could not load the sample feed.');
    }
    if (!response.ok) throw new Error(`The sample feed responded with ${response.status}.`);
    return parseFeedJson(await response.text());
  }
  const token = options.token.replace(/^Bearer\s+/i, '').trim();
  if (!token) throw new Error('Add a fine-grained read-only token in settings.');
  const url = githubFeedUrl(options.owner, options.repo, options.path);
  let response: Response;
  try {
    response = await request(url, {
      headers: {
        Accept: 'application/vnd.github.raw+json',
        Authorization: `Bearer ${token}`,
        'X-GitHub-Api-Version': '2022-11-28',
      },
    });
  } catch (error) {
    if (error instanceof Error && error.message === 'The request timed out.') throw error;
    throw new Error('Could not reach GitHub.');
  }
  if (!response.ok) throw new Error(explainGitHubStatus(response.status));
  return parseFeedJson(textFromBody(await response.text()));
}
