import { useEffect, useState } from 'react';
import {
  eventCountdown,
  feedAge,
  fetchAssistantFeed,
  upcomingFeedEvents,
  type AssistantFeed,
  type UpcomingFeedEvent,
} from '../lib/feed';
import type { Settings } from '../lib/settings';

const POLL_MS = 60_000;

export type FeedState = {
  configured: boolean;
  status: 'idle' | 'loading' | 'ready' | 'error';
  demo: boolean;
  feed: AssistantFeed | null;
  error: string | null;
  ageLabel: string | null;
  stale: boolean;
  upcoming: Array<UpcomingFeedEvent & { countdown: string }>;
};

export function feedIsConfigured(settings: Pick<Settings, 'feedUseSample' | 'feedToken' | 'feedOwner' | 'feedRepo' | 'feedPath'>): boolean {
  if (settings.feedUseSample) return true;
  return Boolean(settings.feedToken.trim() && settings.feedOwner.trim() && settings.feedRepo.trim() && settings.feedPath.trim());
}

export function useFeed(
  settings: Pick<Settings, 'feedUseSample' | 'feedToken' | 'feedOwner' | 'feedRepo' | 'feedPath'>,
  now: Date,
  timeZone: string,
): FeedState {
  const configured = feedIsConfigured(settings);
  const [feed, setFeed] = useState<AssistantFeed | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState<FeedState['status']>(configured ? 'loading' : 'idle');
  const demo = settings.feedUseSample;

  useEffect(() => {
    if (!configured) {
      setFeed(null);
      setError(null);
      setStatus('idle');
      return;
    }
    let cancelled = false;
    setFeed(null);
    setError(null);
    setStatus('loading');
    const load = () => {
      void fetchAssistantFeed({
        useSample: settings.feedUseSample,
        owner: settings.feedOwner,
        repo: settings.feedRepo,
        path: settings.feedPath,
        token: settings.feedToken,
      })
        .then((next) => {
          if (cancelled) return;
          setFeed(next);
          setError(null);
          setStatus('ready');
        })
        .catch((err: unknown) => {
          if (cancelled) return;
          setError(err instanceof Error ? err.message : 'Could not load the assistant feed.');
          setStatus('error');
        });
    };
    setStatus((current) => (current === 'ready' ? current : 'loading'));
    load();
    const timer = window.setInterval(load, POLL_MS);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [configured, demo, settings.feedOwner, settings.feedRepo, settings.feedPath, settings.feedToken, settings.feedUseSample]);

  if (!configured) {
    return { configured: false, status: 'idle', demo: false, feed: null, error: null, ageLabel: null, stale: false, upcoming: [] };
  }
  const age = feed ? feedAge(feed.updatedAt, now) : { label: null, stale: false };
  const upcoming = feed
    ? upcomingFeedEvents(feed, now, timeZone).map((event, index) => ({
        ...event,
        countdown: index === 0 ? eventCountdown(event, now) : '',
      }))
    : [];
  return {
    configured: true,
    status: feed ? 'ready' : status,
    demo,
    feed,
    error,
    ageLabel: age.label,
    stale: age.stale,
    upcoming,
  };
}
