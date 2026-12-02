import type { DeviceStatus } from '../providers/devices';
import { DemoTag } from './DemoTag';
import { IconDevice } from './Icons';

function fillClass(percent: number | null): string {
  if (percent == null) return 'battery-fill';
  if (percent <= 15) return 'battery-fill low-bat';
  if (percent <= 40) return 'battery-fill mid-bat';
  return 'battery-fill';
}

export function DevicesCard({ devices }: { devices: DeviceStatus[] }) {
  const hasDemo = devices.some((device) => device.origin === 'demo');
  return (
    <section className="panel" aria-labelledby="devices-heading">
      <header className="panel-head">
        <h2 id="devices-heading">Devices {hasDemo ? <DemoTag /> : null}</h2>
      </header>
      {hasDemo ? (
        <p className="demo-banner">Demo data below. This browser’s status is live. Add others in settings.</p>
      ) : null}
      <ul className="device-list">
        {devices.map((device) => (
          <li key={device.id} className={device.online ? 'device' : 'device offline'}>
            <IconDevice kind={device.kind} />
            <div className="device-copy">
              <div className="device-name">
                <span>{device.name}</span>
                {device.origin === 'demo' ? <DemoTag /> : null}
                {device.origin === 'manual' ? <span className="origin-tag">Manual</span> : null}
              </div>
              <div className="device-sub">
                {device.online ? 'Online' : 'Offline'}
                {device.charging ? ' · Charging' : ''}
                {device.detail ? ` · ${device.detail}` : ''}
              </div>
              {device.batteryPercent != null ? (
                <div className="battery-track" aria-hidden="true">
                  <div className={fillClass(device.batteryPercent)} style={{ width: `${device.batteryPercent}%` }} />
                </div>
              ) : null}
            </div>
            <div className="device-pct">{device.batteryPercent != null ? `${device.batteryPercent}%` : '—'}</div>
          </li>
        ))}
      </ul>
    </section>
  );
}
