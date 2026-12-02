/**
 * Lights and plugs go through a SmartHomeProvider.
 * The default is an on-device mock, labeled as demo data.
 * Home Assistant reads `light.*` and `switch.*` from the REST API and toggles them
 * with the service endpoints. The token stays in localStorage; this module never logs it.
 */
import { normalizeHttpUrl, request } from '../lib/http';
import { KEYS, readJson, writeJson } from '../lib/storage';
import type { SmartHomeMode } from '../lib/settings';

export type LightDevice = {
  id: string;
  name: string;
  kind: 'light';
  on: boolean;
  /** 0–100 */
  brightness: number;
  supportsBrightness: boolean;
  demo: boolean;
};

export type PlugDevice = {
  id: string;
  name: string;
  kind: 'plug';
  on: boolean;
  demo: boolean;
};

export type SmartDevice = LightDevice | PlugDevice;

export interface SmartHomeProvider {
  id: 'mock' | 'homeassistant';
  label: string;
  demo: boolean;
  list(): Promise<SmartDevice[]>;
  setLight(id: string, patch: { on?: boolean; brightness?: number }): Promise<void>;
  setPlug(id: string, on: boolean): Promise<void>;
}

const BRIGHTNESS_MODES = new Set(['brightness', 'color_temp', 'hs', 'rgb', 'rgbw', 'rgbww', 'xy', 'white']);

export type HaState = {
  entity_id: string;
  state: string;
  attributes?: Record<string, unknown>;
};

export function mapHaStates(states: HaState[]): SmartDevice[] {
  const devices: SmartDevice[] = [];
  for (const entry of states) {
    if (!entry || typeof entry.entity_id !== 'string') continue;
    if (entry.state === 'unavailable' || entry.state === 'unknown') continue;
    const domain = entry.entity_id.split('.')[0];
    const attributes = entry.attributes ?? {};
    const name = typeof attributes.friendly_name === 'string' && attributes.friendly_name.trim()
      ? attributes.friendly_name.trim()
      : entry.entity_id;
    if (domain === 'light') {
      const rawBrightness = typeof attributes.brightness === 'number' ? attributes.brightness : null;
      const modes = Array.isArray(attributes.supported_color_modes)
        ? attributes.supported_color_modes.map((mode) => String(mode))
        : [];
      const supportsBrightness = rawBrightness != null || modes.some((mode) => BRIGHTNESS_MODES.has(mode));
      const brightness = rawBrightness == null ? (entry.state === 'on' ? 100 : 0) : Math.round((rawBrightness / 255) * 100);
      devices.push({
        id: entry.entity_id,
        name,
        kind: 'light',
        on: entry.state === 'on',
        brightness: Math.max(0, Math.min(100, brightness)),
        supportsBrightness,
        demo: false,
      });
    } else if (domain === 'switch') {
      devices.push({
        id: entry.entity_id,
        name,
        kind: 'plug',
        on: entry.state === 'on',
        demo: false,
      });
    }
  }
  devices.sort((a, b) => a.name.localeCompare(b.name) || a.id.localeCompare(b.id));
  return devices;
}

const MOCK_SEED: SmartDevice[] = [
  { id: 'mock-bedroom', name: 'Bedroom lamp', kind: 'light', on: false, brightness: 28, supportsBrightness: true, demo: true },
  { id: 'mock-sconce', name: 'Bedside sconce', kind: 'light', on: true, brightness: 42, supportsBrightness: true, demo: true },
  { id: 'mock-hall', name: 'Hall light', kind: 'light', on: false, brightness: 80, supportsBrightness: true, demo: true },
  { id: 'mock-charger', name: 'Phone charger', kind: 'plug', on: true, demo: true },
  { id: 'mock-humidifier', name: 'Humidifier', kind: 'plug', on: false, demo: true },
];

function sanitizeDevice(value: unknown): SmartDevice | null {
  if (!value || typeof value !== 'object') return null;
  const record = value as Record<string, unknown>;
  if (typeof record.id !== 'string' || typeof record.name !== 'string') return null;
  if (record.kind === 'light') {
    const brightness = Number(record.brightness);
    return {
      id: record.id,
      name: record.name,
      kind: 'light',
      on: Boolean(record.on),
      brightness: Number.isFinite(brightness) ? Math.max(0, Math.min(100, Math.round(brightness))) : 40,
      supportsBrightness: record.supportsBrightness !== false,
      demo: true,
    };
  }
  if (record.kind === 'plug') {
    return { id: record.id, name: record.name, kind: 'plug', on: Boolean(record.on), demo: true };
  }
  return null;
}

function readMock(): SmartDevice[] {
  const saved = readJson<unknown>(KEYS.mockHome, null);
  if (!Array.isArray(saved) || saved.length === 0) {
    writeJson(KEYS.mockHome, MOCK_SEED);
    return MOCK_SEED.map((device) => ({ ...device }));
  }
  const devices = saved.map(sanitizeDevice).filter((device): device is SmartDevice => device != null);
  if (devices.length === 0) {
    writeJson(KEYS.mockHome, MOCK_SEED);
    return MOCK_SEED.map((device) => ({ ...device }));
  }
  return devices;
}

function writeMock(devices: SmartDevice[]): void {
  writeJson(KEYS.mockHome, devices);
}

function mockProvider(): SmartHomeProvider {
  return {
    id: 'mock',
    label: 'Demo home',
    demo: true,
    async list() {
      return readMock();
    },
    async setLight(id, patch) {
      const next = readMock().map((device) => {
        if (device.id !== id || device.kind !== 'light') return device;
        const brightness = patch.brightness ?? device.brightness;
        const on = patch.on ?? brightness > 0;
        return { ...device, on, brightness: on ? Math.max(brightness, 1) : brightness };
      });
      writeMock(next);
    },
    async setPlug(id, on) {
      const next = readMock().map((device) => (device.id === id && device.kind === 'plug' ? { ...device, on } : device));
      writeMock(next);
    },
  };
}

async function haRequest(baseUrl: string, token: string, path: string, body?: unknown): Promise<unknown> {
  let root = '';
  try {
    root = normalizeHttpUrl(baseUrl, { stripSearch: true });
  } catch (error) {
    throw error instanceof Error ? error : new Error('Check the Home Assistant URL.');
  }
  if (!root) throw new Error('Add a Home Assistant URL in settings.');
  if (!token.trim()) throw new Error('Add a long-lived access token in settings.');
  let response: Response;
  try {
    response = await request(`${root}${path}`, {
      method: body === undefined ? 'GET' : 'POST',
      headers: {
        Authorization: `Bearer ${token.trim()}`,
        'Content-Type': 'application/json',
      },
      body: body === undefined ? undefined : JSON.stringify(body),
      timeoutMs: 12_000,
    });
  } catch (error) {
    if (error instanceof Error && error.message === 'The request timed out.') throw error;
    throw new Error(
      'Could not reach Home Assistant. Check the URL, and allow this page’s origin under http.cors_allowed_origins.',
    );
  }
  if (response.status === 401 || response.status === 403) {
    throw new Error('Home Assistant rejected the token.');
  }
  if (!response.ok) throw new Error(`Home Assistant responded with ${response.status}.`);
  if (response.status === 204) return null;
  const text = await response.text();
  if (!text) return null;
  try {
    return JSON.parse(text) as unknown;
  } catch {
    throw new Error('Home Assistant returned a response that was not JSON.');
  }
}

export async function probeHomeAssistant(baseUrl: string, token: string): Promise<{ lights: number; switches: number }> {
  const devices = await listHomeAssistant(baseUrl, token);
  return {
    lights: devices.filter((device) => device.kind === 'light').length,
    switches: devices.filter((device) => device.kind === 'plug').length,
  };
}

async function listHomeAssistant(baseUrl: string, token: string): Promise<SmartDevice[]> {
  const payload = await haRequest(baseUrl, token, '/api/states');
  if (!Array.isArray(payload)) throw new Error('Home Assistant returned an unexpected state list.');
  return mapHaStates(payload as HaState[]);
}

function homeAssistantProvider(baseUrl: string, token: string): SmartHomeProvider {
  return {
    id: 'homeassistant',
    label: 'Home Assistant',
    demo: false,
    list: () => listHomeAssistant(baseUrl, token),
    async setLight(id, patch) {
      const off = patch.on === false || patch.brightness === 0;
      if (off) {
        await haRequest(baseUrl, token, '/api/services/light/turn_off', { entity_id: id });
        return;
      }
      const body: Record<string, unknown> = { entity_id: id };
      if (patch.brightness != null) {
        const pct = Math.max(1, Math.min(100, Math.round(patch.brightness)));
        body.brightness = Math.max(1, Math.round((pct / 100) * 255));
      }
      await haRequest(baseUrl, token, '/api/services/light/turn_on', body);
    },
    async setPlug(id, on) {
      const service = on ? 'turn_on' : 'turn_off';
      await haRequest(baseUrl, token, `/api/services/switch/${service}`, { entity_id: id });
    },
  };
}

export function createSmartHomeProvider(input: {
  mode: SmartHomeMode;
  baseUrl: string;
  token: string;
}): SmartHomeProvider {
  if (input.mode === 'homeassistant') return homeAssistantProvider(input.baseUrl, input.token);
  return mockProvider();
}
