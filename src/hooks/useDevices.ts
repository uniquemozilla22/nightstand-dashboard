import { useEffect, useState } from 'react';
import { createDeviceAdapters, type DeviceStatus, type ManualDevice } from '../providers/devices';

export function useDevices(showDemo: boolean, manual: ManualDevice[]): DeviceStatus[] {
  const manualKey = JSON.stringify(manual);
  const [devices, setDevices] = useState<DeviceStatus[]>([]);

  useEffect(() => {
    const parsed = JSON.parse(manualKey) as ManualDevice[];
    const adapters = createDeviceAdapters({ showDemo, manual: parsed });
    const buckets = new Map<string, DeviceStatus[]>();
    const publish = () => {
      setDevices(adapters.flatMap((adapter) => buckets.get(adapter.id) ?? []));
    };
    const stops = adapters.map((adapter) =>
      adapter.start((list) => {
        buckets.set(adapter.id, list);
        publish();
      }),
    );
    return () => stops.forEach((stop) => stop());
  }, [showDemo, manualKey]);

  return devices;
}
