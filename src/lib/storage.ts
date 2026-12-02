export const KEYS = {
  settings: 'nightstand.settings.v1',
  alarms: 'nightstand.alarms.v1',
  snooze: 'nightstand.snooze.v1',
  mockHome: 'nightstand.mockHome.v1',
} as const;

export function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function writeJson(key: string, value: unknown): void {
  localStorage.setItem(key, JSON.stringify(value));
}

export function clearNightstandStorage(): void {
  const keys: string[] = [];
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i);
    if (key && key.startsWith('nightstand.')) keys.push(key);
  }
  for (const key of keys) localStorage.removeItem(key);
}
