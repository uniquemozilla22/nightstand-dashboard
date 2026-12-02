/**
 * Device readings come from pluggable adapters.
 * Add another source by implementing `DeviceAdapter` and including it in `createDeviceAdapters`.
 * `start` should emit whenever a reading changes and return an unsubscribe function.
 */

export type DeviceKind = 'phone' | 'laptop' | 'tablet' | 'watch' | 'other';
export type DeviceOrigin = 'this-device' | 'demo' | 'manual';

export type DeviceStatus = {
  id: string;
  name: string;
  kind: DeviceKind;
  batteryPercent: number | null;
  charging: boolean | null;
  online: boolean;
  origin: DeviceOrigin;
  detail?: string;
};

export type ManualDevice = {
  id: string;
  name: string;
  kind: DeviceKind;
  batteryPercent: number;
  charging: boolean;
  online: boolean;
};

export interface DeviceAdapter {
  id: string;
  start(emit: (devices: DeviceStatus[]) => void): () => void;
}

type BatteryManagerLike = EventTarget & {
  charging: boolean;
  level: number;
};

function inferKind(): DeviceKind {
  const ua = navigator.userAgent;
  const touchMac = navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1;
  if (/iPad|Tablet|PlayBook/i.test(ua) || touchMac) return 'tablet';
  if (/Mobi|iPhone|Android/i.test(ua)) return 'phone';
  return 'laptop';
}

function thisDeviceName(kind: DeviceKind): string {
  if (kind === 'phone') return 'This phone';
  if (kind === 'tablet') return 'This tablet';
  return 'This computer';
}

export function thisDeviceAdapter(): DeviceAdapter {
  return {
    id: 'this-device',
    start(emit) {
      let battery: BatteryManagerLike | null = null;
      let stopped = false;
      const publish = () => {
        if (stopped) return;
        const kind = inferKind();
        emit([
          {
            id: 'this-device',
            name: thisDeviceName(kind),
            kind,
            batteryPercent: battery ? Math.round(battery.level * 100) : null,
            charging: battery ? battery.charging : null,
            online: navigator.onLine,
            origin: 'this-device',
            detail: battery ? undefined : 'No battery reading in this browser',
          },
        ]);
      };
      const onNetwork = () => publish();
      window.addEventListener('online', onNetwork);
      window.addEventListener('offline', onNetwork);
      const detachBattery: Array<() => void> = [];
      const getter = (navigator as Navigator & { getBattery?: () => Promise<BatteryManagerLike> }).getBattery;
      if (typeof getter === 'function') {
        getter()
          .then((manager) => {
            if (stopped) return;
            battery = manager;
            const onChange = () => publish();
            manager.addEventListener('levelchange', onChange);
            manager.addEventListener('chargingchange', onChange);
            detachBattery.push(() => {
              manager.removeEventListener('levelchange', onChange);
              manager.removeEventListener('chargingchange', onChange);
            });
            publish();
          })
          .catch(() => publish());
      }
      publish();
      return () => {
        stopped = true;
        window.removeEventListener('online', onNetwork);
        window.removeEventListener('offline', onNetwork);
        detachBattery.forEach((fn) => fn());
      };
    },
  };
}

const DEMO_DEVICES: DeviceStatus[] = [
  {
    id: 'demo-phone',
    name: "Yogesh's phone",
    kind: 'phone',
    batteryPercent: 64,
    charging: false,
    online: true,
    origin: 'demo',
  },
  {
    id: 'demo-laptop',
    name: 'Kitchen laptop',
    kind: 'laptop',
    batteryPercent: 37,
    charging: true,
    online: true,
    origin: 'demo',
  },
  {
    id: 'demo-tablet',
    name: 'Reading tablet',
    kind: 'tablet',
    batteryPercent: 81,
    charging: false,
    online: false,
    origin: 'demo',
  },
];

export function demoDeviceAdapter(): DeviceAdapter {
  return {
    id: 'demo',
    start(emit) {
      emit(DEMO_DEVICES);
      return () => {};
    },
  };
}

export function manualDeviceAdapter(devices: ManualDevice[]): DeviceAdapter {
  const mapped: DeviceStatus[] = devices.map((device) => ({
    id: device.id,
    name: device.name,
    kind: device.kind,
    batteryPercent: device.batteryPercent,
    charging: device.charging,
    online: device.online,
    origin: 'manual',
  }));
  return {
    id: 'manual',
    start(emit) {
      emit(mapped);
      return () => {};
    },
  };
}

export function createDeviceAdapters(options: { showDemo: boolean; manual: ManualDevice[] }): DeviceAdapter[] {
  const adapters: DeviceAdapter[] = [thisDeviceAdapter()];
  if (options.manual.length > 0) adapters.push(manualDeviceAdapter(options.manual));
  if (options.showDemo) adapters.push(demoDeviceAdapter());
  return adapters;
}
