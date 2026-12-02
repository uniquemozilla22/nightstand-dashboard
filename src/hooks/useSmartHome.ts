import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  createSmartHomeProvider,
  type SmartDevice,
  type SmartHomeProvider,
} from '../providers/smarthome';
import type { SmartHomeMode } from '../lib/settings';

export function useSmartHome(input: { mode: SmartHomeMode; baseUrl: string; token: string }): {
  devices: SmartDevice[];
  loading: boolean;
  error: string | null;
  demo: boolean;
  label: string;
  setLight: (id: string, patch: { on?: boolean; brightness?: number }) => Promise<void>;
  setPlug: (id: string, on: boolean) => Promise<void>;
  refresh: () => void;
} {
  const provider = useMemo<SmartHomeProvider>(
    () => createSmartHomeProvider(input),
    [input.mode, input.baseUrl, input.token],
  );
  const [devices, setDevices] = useState<SmartDevice[]>([]);
  const devicesRef = useRef(devices);
  devicesRef.current = devices;
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [tick, setTick] = useState(0);

  const refresh = useCallback(() => setTick((value) => value + 1), []);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    provider
      .list()
      .then((list) => {
        if (cancelled) return;
        setDevices(list);
        setError(null);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setDevices([]);
        setError(err instanceof Error ? err.message : 'Could not load smart home devices.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [provider, tick]);

  const setLight = useCallback(
    async (id: string, patch: { on?: boolean; brightness?: number }) => {
      const previous = devicesRef.current;
      setDevices(
        previous.map((device) => {
          if (device.id !== id || device.kind !== 'light') return device;
          const brightness = patch.brightness ?? device.brightness;
          const on = patch.on ?? brightness > 0;
          return { ...device, on, brightness };
        }),
      );
      try {
        await provider.setLight(id, patch);
        const list = await provider.list();
        setDevices(list);
        setError(null);
      } catch (err) {
        setDevices(previous);
        setError(err instanceof Error ? err.message : 'Could not update that light.');
      }
    },
    [provider],
  );

  const setPlug = useCallback(
    async (id: string, on: boolean) => {
      const previous = devicesRef.current;
      setDevices(previous.map((device) => (device.id === id && device.kind === 'plug' ? { ...device, on } : device)));
      try {
        await provider.setPlug(id, on);
        const list = await provider.list();
        setDevices(list);
        setError(null);
      } catch (err) {
        setDevices(previous);
        setError(err instanceof Error ? err.message : 'Could not update that plug.');
      }
    },
    [provider],
  );

  return {
    devices,
    loading,
    error,
    demo: provider.demo,
    label: provider.label,
    setLight,
    setPlug,
    refresh,
  };
}
