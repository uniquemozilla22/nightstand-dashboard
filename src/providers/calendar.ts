/**
 * Tomorrow's schedule is loaded through one calendar source.
 * With no URL and no pasted ICS, the built-in sample is used and must stay labeled as demo data.
 * Swap in another source by replacing `loadTomorrowCalendar`.
 */
import { icsEventsTomorrow, type CalendarEvent } from '../lib/ics';
import { normalizeHttpUrl, request } from '../lib/http';
import { addDays, getZonedParts, zonedTimeToUtc } from '../lib/time';

export type { CalendarEvent };

export type CalendarResult = {
  events: CalendarEvent[];
  demo: boolean;
  sourceLabel: string;
  error: string | null;
};

export function sampleTomorrowEvents(now: Date, timeZone: string): CalendarEvent[] {
  const day = addDays(getZonedParts(now, timeZone), 1);
  const at = (hour: number, minute: number) => zonedTimeToUtc(day.y, day.m, day.d, hour, minute, timeZone);
  return [
    {
      id: 'demo-market',
      title: 'Farmers market',
      start: at(0, 0),
      end: null,
      allDay: true,
      location: 'Union Square',
      demo: true,
    },
    {
      id: 'demo-stretch',
      title: 'Morning stretch',
      start: at(7, 30),
      end: at(7, 45),
      allDay: false,
      location: 'Home',
      demo: true,
    },
    {
      id: 'demo-standup',
      title: 'Team standup',
      start: at(9, 0),
      end: at(9, 15),
      allDay: false,
      location: 'Video call',
      demo: true,
    },
    {
      id: 'demo-dinner',
      title: 'Dinner',
      start: at(19, 0),
      end: at(20, 30),
      allDay: false,
      location: 'Home',
      demo: true,
    },
  ];
}

function hostLabel(url: string): { label: string; bundled: boolean } {
  try {
    const parsed = new URL(url);
    const bundled = parsed.pathname.endsWith('/sample.ics');
    return { label: bundled ? 'Bundled sample file' : parsed.host, bundled };
  } catch {
    return { label: 'Calendar', bundled: false };
  }
}

function friendlyCalendarError(error: unknown): string {
  if (error instanceof Error) {
    if (error.message === 'Failed to fetch' || error.message.includes('NetworkError')) {
      return 'The browser blocked this calendar. Public ICS feeds often omit CORS headers. Paste the calendar text instead, or serve the file with Access-Control-Allow-Origin.';
    }
    return error.message;
  }
  return 'Could not read that calendar.';
}

export async function loadTomorrowCalendar(options: {
  now: Date;
  timeZone: string;
  icsUrl: string;
  icsText: string;
}): Promise<CalendarResult> {
  const url = options.icsUrl.trim();
  const pasted = options.icsText.trim();
  if (!url && !pasted) {
    return {
      events: sampleTomorrowEvents(options.now, options.timeZone),
      demo: true,
      sourceLabel: 'Sample schedule',
      error: null,
    };
  }
  try {
    let ics = pasted;
    let sourceLabel = 'Pasted calendar';
    let bundled = false;
    if (url) {
      const safe = normalizeHttpUrl(url);
      const response = await request(safe);
      if (!response.ok) throw new Error(`Calendar responded with ${response.status}.`);
      ics = await response.text();
      const meta = hostLabel(safe);
      sourceLabel = meta.label;
      bundled = meta.bundled;
    }
    if (!ics.trim()) throw new Error('That calendar was empty.');
    const events = icsEventsTomorrow(ics, options.now, options.timeZone).map((event) =>
      bundled ? { ...event, demo: true } : event,
    );
    return {
      events,
      demo: bundled,
      sourceLabel,
      error: null,
    };
  } catch (error) {
    return {
      events: [],
      demo: false,
      sourceLabel: 'Calendar',
      error: friendlyCalendarError(error),
    };
  }
}
