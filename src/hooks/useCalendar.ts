import { useEffect, useMemo, useState } from 'react';
import { loadTomorrowCalendar, sampleTomorrowEvents, type CalendarResult } from '../providers/calendar';
import { getZonedParts, ymdKey } from '../lib/time';

export function useCalendar(now: Date, timeZone: string, icsUrl: string, icsText: string): CalendarResult & { status: 'loading' | 'ready' } {
  const dayKey = ymdKey(getZonedParts(now, timeZone));
  const configured = Boolean(icsUrl.trim() || icsText.trim());
  const [state, setState] = useState<CalendarResult & { status: 'loading' | 'ready' }>({
    status: 'ready',
    events: [],
    demo: false,
    sourceLabel: 'Calendar',
    error: null,
  });

  useEffect(() => {
    if (!configured) return;
    let cancelled = false;
    setState({ status: 'loading', events: [], demo: false, sourceLabel: 'Calendar', error: null });
    void loadTomorrowCalendar({ now: new Date(), timeZone, icsUrl, icsText }).then((result) => {
      if (!cancelled) setState({ ...result, status: 'ready' });
    });
    return () => {
      cancelled = true;
    };
  }, [configured, icsUrl, icsText, timeZone, dayKey]);

  const sample = useMemo(() => sampleTomorrowEvents(new Date(), timeZone), [dayKey, timeZone]);

  if (!configured) {
    return {
      status: 'ready',
      events: sample,
      demo: true,
      sourceLabel: 'Sample schedule',
      error: null,
    };
  }
  return state;
}
