import { describe, expect, it } from 'vitest';
import { mapHaStates } from './smarthome';

describe('mapHaStates', () => {
  it('maps lights and switches and hides everything else', () => {
    const devices = mapHaStates([
      {
        entity_id: 'light.bed',
        state: 'on',
        attributes: { friendly_name: 'Bed', brightness: 128, supported_color_modes: ['brightness'] },
      },
      { entity_id: 'switch.plug', state: 'off', attributes: { friendly_name: 'Plug' } },
      { entity_id: 'light.gone', state: 'unavailable', attributes: { friendly_name: 'Gone' } },
      { entity_id: 'sensor.temp', state: '70', attributes: {} },
      {
        entity_id: 'light.onoff',
        state: 'off',
        attributes: { friendly_name: 'Switch only', supported_color_modes: ['onoff'] },
      },
    ]);
    expect(devices.map((device) => device.name)).toEqual(['Bed', 'Plug', 'Switch only']);
    const bed = devices[0];
    expect(bed.kind).toBe('light');
    if (bed.kind === 'light') {
      expect(bed.brightness).toBe(50);
      expect(bed.supportsBrightness).toBe(true);
    }
    const simple = devices[2];
    if (simple.kind === 'light') expect(simple.supportsBrightness).toBe(false);
  });
});
