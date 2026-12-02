import { useEffect, useRef, useState } from 'react';
import type { LightDevice, SmartDevice } from '../providers/smarthome';
import { DemoTag, Switch } from './DemoTag';
import { IconBulb, IconPlug } from './Icons';

function LightRow({
  device,
  onPatch,
}: {
  device: LightDevice;
  onPatch: (patch: { on?: boolean; brightness?: number }) => void;
}) {
  const [brightness, setBrightness] = useState(device.brightness);
  const dragging = useRef(false);
  const timer = useRef<number | null>(null);

  useEffect(() => {
    if (!dragging.current) setBrightness(device.brightness);
  }, [device.brightness]);

  useEffect(() => () => {
    if (timer.current) window.clearTimeout(timer.current);
  }, []);

  return (
    <li className={device.on ? 'home-row' : 'home-row is-off'}>
      <div className="home-main">
        <span className="bulb" style={{ opacity: device.on ? 0.45 + brightness / 180 : 0.35 }}>
          <IconBulb />
        </span>
        <div>
          <div className="device-name">{device.name}</div>
          <div className="device-sub">{device.on ? `${brightness}%` : 'Off'}</div>
        </div>
        <Switch
          checked={device.on}
          label={`${device.name} ${device.on ? 'on' : 'off'}`}
          onChange={(on) => {
            if (timer.current) window.clearTimeout(timer.current);
            onPatch(on ? { on: true, brightness: Math.max(brightness, 1) } : { on: false });
          }}
        />
      </div>
      {device.supportsBrightness ? (
        <input
          className="slider"
          type="range"
          min={1}
          max={100}
          value={Math.max(1, brightness)}
          aria-label={`${device.name} brightness`}
          onPointerDown={() => {
            dragging.current = true;
          }}
          onPointerUp={() => {
            dragging.current = false;
          }}
          onChange={(event) => {
            const next = Number(event.target.value);
            setBrightness(next);
            if (timer.current) window.clearTimeout(timer.current);
            timer.current = window.setTimeout(() => onPatch({ brightness: next, on: true }), 180);
          }}
        />
      ) : null}
    </li>
  );
}

export function SmartHomeCard({
  devices,
  loading,
  error,
  demo,
  onLight,
  onPlug,
}: {
  devices: SmartDevice[];
  loading: boolean;
  error: string | null;
  demo: boolean;
  onLight: (id: string, patch: { on?: boolean; brightness?: number }) => void;
  onPlug: (id: string, on: boolean) => void;
}) {
  const lights = devices.filter((device): device is LightDevice => device.kind === 'light');
  const plugs = devices.filter((device) => device.kind === 'plug');
  return (
    <section className="panel panel-home" aria-labelledby="home-heading">
      <header className="panel-head">
        <h2 id="home-heading">Smart home {demo ? <DemoTag /> : null}</h2>
      </header>
      {demo ? (
        <p className="demo-banner">Demo data. These switches stay in this browser until you connect Home Assistant.</p>
      ) : null}
      {loading && devices.length === 0 ? <p className="muted">Loading devices…</p> : null}
      {error ? (
        <p className="error-text" role="alert">
          {error}
        </p>
      ) : null}
      {!loading && !error && devices.length === 0 ? <p className="empty">No lights or switches found.</p> : null}
      <div className="home-columns">
      {lights.length > 0 ? (
        <div>
          <h3 className="group-label">Lights</h3>
          <ul className="home-list">
            {lights.map((device) => (
              <LightRow key={device.id} device={device} onPatch={(patch) => onLight(device.id, patch)} />
            ))}
          </ul>
        </div>
      ) : null}
      {plugs.length > 0 ? (
        <div>
          <h3 className="group-label">Plugs & switches</h3>
          <ul className="home-list">
            {plugs.map((device) => (
              <li key={device.id} className={device.on ? 'home-row' : 'home-row is-off'}>
                <div className="home-main">
                  <span className="bulb">
                    <IconPlug />
                  </span>
                  <div>
                    <div className="device-name">{device.name}</div>
                    <div className="device-sub">{device.on ? 'On' : 'Off'}</div>
                  </div>
                  <Switch
                    checked={device.on}
                    label={`${device.name} ${device.on ? 'on' : 'off'}`}
                    onChange={(on) => onPlug(device.id, on)}
                  />
                </div>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
      </div>
    </section>
  );
}
