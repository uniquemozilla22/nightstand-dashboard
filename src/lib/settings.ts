import type { ManualDevice, DeviceKind } from '../providers/devices';
import { KEYS, readJson, writeJson } from './storage';
import { isValidTimeZone } from './time';

export type Tint = 'off' | 'amber' | 'red';
export type TempUnit = 'fahrenheit' | 'celsius';
export type SmartHomeMode = 'mock' | 'homeassistant';

export type Settings = {
  timeZone: string;
  tempUnit: TempUnit;
  tint: Tint;
  /** Seconds of inactivity before the screen dims. 0 leaves it bright. */
  dimAfterSec: number;
  icsUrl: string;
  icsText: string;
  smartHomeMode: SmartHomeMode;
  haBaseUrl: string;
  haToken: string;
  showDemoDevices: boolean;
  manualDevices: ManualDevice[];
  feedOwner: string;
  feedRepo: string;
  feedPath: string;
  /** Fine-grained GitHub token. Stays in localStorage and is never committed. */
  feedToken: string;
  /** Load public/sample-feed.json instead of GitHub. Labeled as demo data. */
  feedUseSample: boolean;
};

export const TIME_ZONES = [
  'America/New_York',
  'America/Chicago',
  'America/Denver',
  'America/Phoenix',
  'America/Los_Angeles',
  'America/Anchorage',
  'Pacific/Honolulu',
  'Europe/London',
  'Europe/Paris',
  'Asia/Kolkata',
  'Asia/Tokyo',
  'Australia/Sydney',
  'UTC',
] as const;

export const DIM_OPTIONS = [
  { value: 0, label: 'Never' },
  { value: 45, label: '45 seconds' },
  { value: 90, label: '90 seconds' },
  { value: 180, label: '3 minutes' },
  { value: 300, label: '5 minutes' },
] as const;

export const DEFAULT_SETTINGS: Settings = {
  timeZone: 'America/New_York',
  tempUnit: 'fahrenheit',
  tint: 'off',
  dimAfterSec: 90,
  icsUrl: '',
  icsText: '',
  smartHomeMode: 'mock',
  haBaseUrl: '',
  haToken: '',
  showDemoDevices: true,
  manualDevices: [],
  feedOwner: 'uniquemozilla22',
  feedRepo: 'nightstand-feed',
  feedPath: 'feed.json',
  feedToken: '',
  feedUseSample: false,
};

const KINDS = new Set<DeviceKind>(['phone', 'laptop', 'tablet', 'watch', 'other']);

function sanitizeManual(value: unknown): ManualDevice[] {
  if (!Array.isArray(value)) return [];
  const devices: ManualDevice[] = [];
  for (const item of value) {
    if (!item || typeof item !== 'object') continue;
    const record = item as Record<string, unknown>;
    if (typeof record.id !== 'string' || typeof record.name !== 'string') continue;
    const name = record.name.trim().slice(0, 60);
    if (!name) continue;
    const kind = KINDS.has(record.kind as DeviceKind) ? (record.kind as DeviceKind) : 'other';
    let battery = Number(record.batteryPercent);
    if (!Number.isFinite(battery)) battery = 0;
    battery = Math.max(0, Math.min(100, Math.round(battery)));
    devices.push({
      id: record.id,
      name,
      kind,
      batteryPercent: battery,
      charging: Boolean(record.charging),
      online: record.online !== false,
    });
  }
  return devices.slice(0, 24);
}

export function sanitizeSettings(value: Partial<Settings> | null | undefined): Settings {
  const input = value ?? {};
  const tint: Tint = input.tint === 'amber' || input.tint === 'red' ? input.tint : 'off';
  const tempUnit: TempUnit = input.tempUnit === 'celsius' ? 'celsius' : 'fahrenheit';
  const smartHomeMode: SmartHomeMode = input.smartHomeMode === 'homeassistant' ? 'homeassistant' : 'mock';
  const timeZone = typeof input.timeZone === 'string' && isValidTimeZone(input.timeZone) ? input.timeZone : DEFAULT_SETTINGS.timeZone;
  let dimAfterSec = Number(input.dimAfterSec);
  if (!Number.isFinite(dimAfterSec)) dimAfterSec = DEFAULT_SETTINGS.dimAfterSec;
  dimAfterSec = Math.max(0, Math.min(3600, Math.round(dimAfterSec)));
  const token = typeof input.haToken === 'string' ? input.haToken.replace(/^Bearer\s+/i, '').trim().slice(0, 512) : '';
  const feedToken = typeof input.feedToken === 'string' ? input.feedToken.replace(/^Bearer\s+/i, '').trim().slice(0, 512) : '';
  const icsText = typeof input.icsText === 'string' ? input.icsText.slice(0, 400_000) : '';
  const feedOwner = typeof input.feedOwner === 'string' && input.feedOwner.trim() ? input.feedOwner.trim().slice(0, 80) : DEFAULT_SETTINGS.feedOwner;
  const feedRepo = typeof input.feedRepo === 'string' && input.feedRepo.trim() ? input.feedRepo.trim().slice(0, 120) : DEFAULT_SETTINGS.feedRepo;
  const feedPath = typeof input.feedPath === 'string' && input.feedPath.trim() ? input.feedPath.trim().slice(0, 200) : DEFAULT_SETTINGS.feedPath;
  return {
    timeZone,
    tempUnit,
    tint,
    dimAfterSec,
    icsUrl: typeof input.icsUrl === 'string' ? input.icsUrl.trim().slice(0, 2_000) : '',
    icsText,
    smartHomeMode,
    haBaseUrl: typeof input.haBaseUrl === 'string' ? input.haBaseUrl.trim().slice(0, 2_000) : '',
    haToken: token,
    showDemoDevices: input.showDemoDevices !== false,
    manualDevices: sanitizeManual(input.manualDevices),
    feedOwner,
    feedRepo,
    feedPath,
    feedToken,
    feedUseSample: input.feedUseSample === true,
  };
}

export function loadSettings(): Settings {
  const stored = readJson<Partial<Settings>>(KEYS.settings, {});
  return sanitizeSettings({ ...DEFAULT_SETTINGS, ...stored });
}

export function saveSettings(settings: Settings): void {
  writeJson(KEYS.settings, settings);
}
