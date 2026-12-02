import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { clearNightstandStorage } from '../lib/storage';
import { loadSettings, saveSettings, sanitizeSettings, type Settings } from '../lib/settings';

type SettingsApi = {
  settings: Settings;
  update: (patch: Partial<Settings>) => void;
  reset: () => void;
};

const SettingsContext = createContext<SettingsApi | null>(null);

export function SettingsProvider({ children }: { children: ReactNode }) {
  const [settings, setSettings] = useState<Settings>(() => loadSettings());

  useEffect(() => {
    document.documentElement.dataset.tint = settings.tint === 'off' ? '' : settings.tint;
    const color = settings.tint === 'red' ? '#120909' : settings.tint === 'amber' ? '#110e0a' : '#0c0d11';
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', color);
  }, [settings.tint]);

  const api = useMemo<SettingsApi>(() => {
    return {
      settings,
      update(patch) {
        setSettings((current) => {
          const next = sanitizeSettings({ ...current, ...patch });
          saveSettings(next);
          return next;
        });
      },
      reset() {
        clearNightstandStorage();
        window.location.reload();
      },
    };
  }, [settings]);

  return <SettingsContext.Provider value={api}>{children}</SettingsContext.Provider>;
}

export function useSettings(): SettingsApi {
  const value = useContext(SettingsContext);
  if (!value) throw new Error('useSettings must be used within SettingsProvider');
  return value;
}
