import { useEffect, useId, useState } from 'react';
import { previewAlarm } from '../lib/audio';
import { cleanFeedPath, cleanFeedSlug } from '../lib/feed';
import { normalizeHttpUrl } from '../lib/http';
import { DIM_OPTIONS, TIME_ZONES, type Settings, type SmartHomeMode, type TempUnit, type Tint } from '../lib/settings';
import { probeHomeAssistant } from '../providers/smarthome';
import type { DeviceKind, ManualDevice } from '../providers/devices';
import { IconClose } from './Icons';

const KINDS: { id: DeviceKind; label: string }[] = [
  { id: 'phone', label: 'Phone' },
  { id: 'laptop', label: 'Laptop' },
  { id: 'tablet', label: 'Tablet' },
  { id: 'watch', label: 'Watch' },
  { id: 'other', label: 'Other' },
];

export function SettingsDialog({
  settings,
  onUpdate,
  onReset,
  onClose,
}: {
  settings: Settings;
  onUpdate: (patch: Partial<Settings>) => void;
  onReset: () => void;
  onClose: () => void;
}) {
  const titleId = useId();
  const [icsUrl, setIcsUrl] = useState(settings.icsUrl);
  const [icsText, setIcsText] = useState(settings.icsText);
  const [calendarNote, setCalendarNote] = useState<string | null>(null);
  const [haUrl, setHaUrl] = useState(settings.haBaseUrl);
  const [haToken, setHaToken] = useState(settings.haToken);
  const [showToken, setShowToken] = useState(false);
  const [haNote, setHaNote] = useState<string | null>(null);
  const [haOk, setHaOk] = useState(false);
  const [probing, setProbing] = useState(false);
  const [confirmErase, setConfirmErase] = useState(false);
  const [deviceName, setDeviceName] = useState('');
  const [deviceKind, setDeviceKind] = useState<DeviceKind>('phone');
  const [deviceBattery, setDeviceBattery] = useState(80);
  const [deviceCharging, setDeviceCharging] = useState(false);
  const [deviceOnline, setDeviceOnline] = useState(true);
  const [feedOwner, setFeedOwner] = useState(settings.feedOwner);
  const [feedRepo, setFeedRepo] = useState(settings.feedRepo);
  const [feedPath, setFeedPath] = useState(settings.feedPath);
  const [feedToken, setFeedToken] = useState(settings.feedToken);
  const [showFeedToken, setShowFeedToken] = useState(false);
  const [feedNote, setFeedNote] = useState<string | null>(null);
  const [feedOk, setFeedOk] = useState(false);

  useEffect(() => {
    setIcsUrl(settings.icsUrl);
    setIcsText(settings.icsText);
  }, [settings.icsUrl, settings.icsText]);

  useEffect(() => {
    setHaUrl(settings.haBaseUrl);
    setHaToken(settings.haToken);
  }, [settings.haBaseUrl, settings.haToken]);

  useEffect(() => {
    setFeedOwner(settings.feedOwner);
    setFeedRepo(settings.feedRepo);
    setFeedPath(settings.feedPath);
    setFeedToken(settings.feedToken);
  }, [settings.feedOwner, settings.feedRepo, settings.feedPath, settings.feedToken]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const zones = TIME_ZONES.includes(settings.timeZone as (typeof TIME_ZONES)[number])
    ? TIME_ZONES
    : [settings.timeZone, ...TIME_ZONES];

  return (
    <div className="settings-backdrop" onClick={onClose}>
      <div
        className="settings"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        onClick={(event) => event.stopPropagation()}
      >
        <div className="settings-head">
          <h2 id={titleId}>Settings</h2>
          <button type="button" className="icon-btn" aria-label="Close settings" onClick={onClose}>
            <IconClose />
          </button>
        </div>
        <p className="hint">Saved on this device only. Nothing here is committed to the repo.</p>

        <section className="settings-section">
          <h3>Display</h3>
          <label className="field">
            <span className="field-label">Night tint</span>
            <div className="segmented" role="radiogroup" aria-label="Night tint">
              {(
                [
                  ['off', 'Off'],
                  ['amber', 'Amber'],
                  ['red', 'Red'],
                ] as const
              ).map(([value, label]) => (
                <button
                  key={value}
                  type="button"
                  className="seg"
                  role="radio"
                  aria-checked={settings.tint === value}
                  onClick={() => onUpdate({ tint: value satisfies Tint })}
                >
                  {label}
                </button>
              ))}
            </div>
          </label>
          <label className="field">
            <span className="field-label">Auto-dim</span>
            <select
              value={settings.dimAfterSec}
              onChange={(event) => onUpdate({ dimAfterSec: Number(event.target.value) })}
            >
              {DIM_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
              {DIM_OPTIONS.some((option) => option.value === settings.dimAfterSec) ? null : (
                <option value={settings.dimAfterSec}>{settings.dimAfterSec} seconds</option>
              )}
            </select>
          </label>
          <label className="field">
            <span className="field-label">Timezone</span>
            <select value={settings.timeZone} onChange={(event) => onUpdate({ timeZone: event.target.value })}>
              {zones.map((zone) => (
                <option key={zone} value={zone}>
                  {zone.replace(/_/g, ' ')}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            <span className="field-label">Temperature</span>
            <div className="segmented" role="radiogroup" aria-label="Temperature unit">
              {(
                [
                  ['fahrenheit', '°F'],
                  ['celsius', '°C'],
                ] as const
              ).map(([value, label]) => (
                <button
                  key={value}
                  type="button"
                  className="seg"
                  role="radio"
                  aria-checked={settings.tempUnit === value}
                  onClick={() => onUpdate({ tempUnit: value satisfies TempUnit })}
                >
                  {label}
                </button>
              ))}
            </div>
          </label>
          <button type="button" className="btn btn-ghost" onClick={() => void previewAlarm()}>
            Test alarm sound
          </button>
        </section>

        <section className="settings-section">
          <h3>Assistant feed</h3>
          <p className="hint">
            Reads a private feed.json from GitHub every minute. The token stays in this browser and is sent only to api.github.com. Use a fine-grained token whose repository access is only nightstand-feed, with Contents set to Read-only.
          </p>
          <label className="check-row">
            <input
              type="checkbox"
              checked={settings.feedUseSample}
              onChange={(event) => onUpdate({ feedUseSample: event.target.checked })}
            />
            <span>Preview the bundled sample (demo data, no token)</span>
          </label>
          <div className="split">
            <label className="field">
              <span className="field-label">Owner</span>
              <input value={feedOwner} onChange={(event) => setFeedOwner(event.target.value)} autoComplete="off" spellCheck={false} />
            </label>
            <label className="field">
              <span className="field-label">Repository</span>
              <input value={feedRepo} onChange={(event) => setFeedRepo(event.target.value)} autoComplete="off" spellCheck={false} />
            </label>
          </div>
          <label className="field">
            <span className="field-label">Path</span>
            <input value={feedPath} onChange={(event) => setFeedPath(event.target.value)} autoComplete="off" spellCheck={false} />
          </label>
          <label className="field">
            <span className="field-label">Fine-grained token</span>
            <input
              type={showFeedToken ? 'text' : 'password'}
              value={feedToken}
              onChange={(event) => setFeedToken(event.target.value)}
              autoComplete="off"
              spellCheck={false}
            />
          </label>
          <button type="button" className="text-btn" onClick={() => setShowFeedToken((value) => !value)}>
            {showFeedToken ? 'Hide token' : 'Show token'}
          </button>
          {feedNote ? <p className={feedOk ? 'probe ok' : 'probe bad'}>{feedNote}</p> : null}
          <div className="form-actions">
            <button
              type="button"
              className="btn"
              onClick={() => {
                try {
                  const owner = cleanFeedSlug(feedOwner, 'Owner');
                  const repo = cleanFeedSlug(feedRepo, 'Repository');
                  const path = cleanFeedPath(feedPath);
                  const token = feedToken.replace(/^Bearer\s+/i, '').trim();
                  onUpdate({ feedOwner: owner, feedRepo: repo, feedPath: path, feedToken: token });
                  setFeedOwner(owner);
                  setFeedRepo(repo);
                  setFeedPath(path);
                  setFeedToken(token);
                  setFeedOk(true);
                  setFeedNote(token ? 'Saved on this device.' : 'Saved. Add a token to read the private repo.');
                } catch (error) {
                  setFeedOk(false);
                  setFeedNote(error instanceof Error ? error.message : 'Check those fields.');
                }
              }}
            >
              Save feed
            </button>
            {settings.feedToken ? (
              <button
                type="button"
                className="btn btn-ghost"
                onClick={() => {
                  setFeedToken('');
                  onUpdate({ feedToken: '' });
                  setFeedOk(true);
                  setFeedNote('Token removed from this browser.');
                }}
              >
                Remove token
              </button>
            ) : null}
          </div>
        </section>

        <section className="settings-section">
          <h3>Calendar</h3>
          <p className="hint">
            Leave this empty to keep the labeled sample schedule. A URL is used when it is set; otherwise pasted ICS text is used.
            Many public feeds block browsers (CORS) — pasting the file still works.
          </p>
          <label className="field">
            <span className="field-label">ICS URL</span>
            <input
              type="url"
              inputMode="url"
              placeholder="https://example.com/calendar.ics"
              value={icsUrl}
              onChange={(event) => setIcsUrl(event.target.value)}
              autoComplete="off"
            />
          </label>
          <label className="field">
            <span className="field-label">Or paste ICS text</span>
            <textarea
              value={icsText}
              onChange={(event) => setIcsText(event.target.value)}
              placeholder="BEGIN:VCALENDAR"
              spellCheck={false}
            />
          </label>
          {calendarNote ? <p className={calendarNote.startsWith('Saved') ? 'probe ok' : 'probe bad'}>{calendarNote}</p> : null}
          <div className="form-actions">
            <button
              type="button"
              className="btn btn-ghost"
              onClick={() => {
                setIcsUrl('');
                setIcsText('');
                onUpdate({ icsUrl: '', icsText: '' });
                setCalendarNote('Cleared. Showing the sample schedule.');
              }}
            >
              Use sample
            </button>
            <button
              type="button"
              className="btn"
              onClick={() => {
                try {
                  const url = icsUrl.trim() ? normalizeHttpUrl(icsUrl) : '';
                  onUpdate({ icsUrl: url, icsText });
                  setIcsUrl(url);
                  setCalendarNote('Saved on this device.');
                } catch (error) {
                  setCalendarNote(error instanceof Error ? error.message : 'Check that URL.');
                }
              }}
            >
              Save calendar
            </button>
          </div>
        </section>

        <section className="settings-section">
          <h3>Devices</h3>
          <label className="check-row">
            <input
              type="checkbox"
              checked={settings.showDemoDevices}
              onChange={(event) => onUpdate({ showDemoDevices: event.target.checked })}
            />
            <span>Show demo devices</span>
          </label>
          <p className="hint">Manual devices are numbers you type in. This dashboard cannot read another gadget’s battery on its own.</p>
          {settings.manualDevices.length > 0 ? (
            <ul className="manual-list">
              {settings.manualDevices.map((device) => (
                <li key={device.id}>
                  <span>
                    {device.name} · {device.batteryPercent}%{device.charging ? ' · charging' : ''} · {device.online ? 'online' : 'offline'}
                  </span>
                  <button
                    type="button"
                    className="text-btn"
                    onClick={() =>
                      onUpdate({ manualDevices: settings.manualDevices.filter((item) => item.id !== device.id) })
                    }
                  >
                    Remove
                  </button>
                </li>
              ))}
            </ul>
          ) : null}
          <form
            className="stack"
            onSubmit={(event) => {
              event.preventDefault();
              const name = deviceName.trim();
              if (!name) return;
              const device: ManualDevice = {
                id: crypto.randomUUID(),
                name,
                kind: deviceKind,
                batteryPercent: Math.max(0, Math.min(100, Math.round(deviceBattery))),
                charging: deviceCharging,
                online: deviceOnline,
              };
              onUpdate({ manualDevices: [...settings.manualDevices, device] });
              setDeviceName('');
            }}
          >
            <label className="field">
              <span className="field-label">Name</span>
              <input value={deviceName} onChange={(event) => setDeviceName(event.target.value)} placeholder="Bedside tablet" />
            </label>
            <div className="split">
              <label className="field">
                <span className="field-label">Kind</span>
                <select value={deviceKind} onChange={(event) => setDeviceKind(event.target.value as DeviceKind)}>
                  {KINDS.map((kind) => (
                    <option key={kind.id} value={kind.id}>
                      {kind.label}
                    </option>
                  ))}
                </select>
              </label>
              <label className="field">
                <span className="field-label">Battery %</span>
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={deviceBattery}
                  onChange={(event) => setDeviceBattery(Number(event.target.value))}
                />
              </label>
            </div>
            <label className="check-row">
              <input type="checkbox" checked={deviceCharging} onChange={(event) => setDeviceCharging(event.target.checked)} />
              <span>Charging</span>
            </label>
            <label className="check-row">
              <input type="checkbox" checked={deviceOnline} onChange={(event) => setDeviceOnline(event.target.checked)} />
              <span>Online</span>
            </label>
            <button type="submit" className="btn btn-ghost">
              Add device
            </button>
          </form>
        </section>

        <section className="settings-section">
          <h3>Smart home</h3>
          <div className="segmented" role="radiogroup" aria-label="Smart home provider">
            {(
              [
                ['mock', 'Demo home'],
                ['homeassistant', 'Home Assistant'],
              ] as const
            ).map(([value, label]) => (
              <button
                key={value}
                type="button"
                className="seg"
                role="radio"
                aria-checked={settings.smartHomeMode === value}
                onClick={() => onUpdate({ smartHomeMode: value satisfies SmartHomeMode })}
              >
                {label}
              </button>
            ))}
          </div>
          <p className="hint">
            Home Assistant is called from this browser. Put the base URL and a long-lived token here. The token stays in localStorage and is sent only to that URL.
          </p>
          <label className="field">
            <span className="field-label">Base URL</span>
            <input
              type="url"
              inputMode="url"
              placeholder="http://homeassistant.local:8123"
              value={haUrl}
              onChange={(event) => setHaUrl(event.target.value)}
              autoComplete="off"
            />
          </label>
          <label className="field">
            <span className="field-label">Long-lived token</span>
            <input
              type={showToken ? 'text' : 'password'}
              value={haToken}
              onChange={(event) => setHaToken(event.target.value)}
              autoComplete="off"
              spellCheck={false}
            />
          </label>
          <button type="button" className="text-btn" onClick={() => setShowToken((value) => !value)}>
            {showToken ? 'Hide token' : 'Show token'}
          </button>
          {haNote ? <p className={haOk ? 'probe ok' : 'probe bad'}>{haNote}</p> : null}
          <div className="form-actions">
            <button
              type="button"
              className="btn btn-ghost"
              disabled={probing}
              onClick={() => {
                setProbing(true);
                setHaOk(false);
                setHaNote('Connecting…');
                void probeHomeAssistant(haUrl, haToken)
                  .then((result) => {
                    setHaOk(true);
                    setHaNote(`Connected · ${result.lights} lights · ${result.switches} switches`);
                  })
                  .catch((error: unknown) => {
                    setHaOk(false);
                    setHaNote(error instanceof Error ? error.message : 'Could not connect.');
                  })
                  .finally(() => setProbing(false));
              }}
            >
              Test connection
            </button>
            <button
              type="button"
              className="btn"
              onClick={() => {
                try {
                  const url = haUrl.trim() ? normalizeHttpUrl(haUrl, { stripSearch: true }) : '';
                  const token = haToken.replace(/^Bearer\s+/i, '').trim();
                  onUpdate({ haBaseUrl: url, haToken: token, smartHomeMode: 'homeassistant' });
                  setHaUrl(url);
                  setHaToken(token);
                  setHaOk(true);
                  setHaNote('Saved on this device.');
                } catch (error) {
                  setHaOk(false);
                  setHaNote(error instanceof Error ? error.message : 'Check that URL.');
                }
              }}
            >
              Save connection
            </button>
          </div>
          {settings.haToken ? (
            <button
              type="button"
              className="text-btn"
              onClick={() => {
                setHaToken('');
                onUpdate({ haToken: '' });
                setHaOk(false);
                setHaNote('Token removed from this browser.');
              }}
            >
              Remove token
            </button>
          ) : null}
        </section>

        <section className="settings-section">
          <h3>This browser</h3>
          <p className="hint">Erasing removes alarms, the calendar link, manual devices, the Home Assistant token, the GitHub feed token, and demo-home toggles.</p>
          {confirmErase ? (
            <div className="form-actions">
              <button type="button" className="btn btn-ghost" onClick={() => setConfirmErase(false)}>
                Cancel
              </button>
              <button type="button" className="btn btn-danger" onClick={onReset}>
                Confirm erase
              </button>
            </div>
          ) : (
            <button type="button" className="btn btn-danger" onClick={() => setConfirmErase(true)}>
              Erase data on this device
            </button>
          )}
        </section>
      </div>
    </div>
  );
}
