import { useCallback, useEffect, useState } from 'react';
import { loadWeather, type WeatherSnapshot } from '../lib/weather';
import type { TempUnit } from '../lib/settings';

export type WeatherState =
  | { status: 'loading'; snapshot: WeatherSnapshot | null; error: null }
  | { status: 'ready'; snapshot: WeatherSnapshot; error: null }
  | { status: 'error'; snapshot: WeatherSnapshot | null; error: string };

export function useWeather(timeZone: string, unit: TempUnit): WeatherState & { retry: () => void } {
  const [state, setState] = useState<WeatherState>({ status: 'loading', snapshot: null, error: null });
  const [attempt, setAttempt] = useState(0);

  const retry = useCallback(() => setAttempt((value) => value + 1), []);

  useEffect(() => {
    let cancelled = false;
    setState((current) => ({ status: 'loading', snapshot: current.snapshot, error: null }));
    loadWeather(timeZone, unit)
      .then((snapshot) => {
        if (!cancelled) setState({ status: 'ready', snapshot, error: null });
      })
      .catch((error: unknown) => {
        if (cancelled) return;
        const message = error instanceof Error ? error.message : 'Could not load the weather.';
        setState((current) => ({ status: 'error', snapshot: current.snapshot, error: message }));
      });
    const refresh = window.setInterval(() => setAttempt((value) => value + 1), 10 * 60 * 1000);
    return () => {
      cancelled = true;
      window.clearInterval(refresh);
    };
  }, [timeZone, unit, attempt]);

  return { ...state, retry };
}
