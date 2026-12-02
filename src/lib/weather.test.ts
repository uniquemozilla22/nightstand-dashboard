import { describe, expect, it } from 'vitest';
import { weatherIcon, weatherLabel } from './weather';

describe('weather codes', () => {
  it('names common WMO codes', () => {
    expect(weatherLabel(0)).toBe('Clear');
    expect(weatherLabel(3)).toBe('Overcast');
    expect(weatherLabel(61)).toBe('Rain');
    expect(weatherLabel(95)).toBe('Thunderstorm');
    expect(weatherIcon(0, false)).toBe('clear-night');
    expect(weatherIcon(2, true)).toBe('partly');
    expect(weatherIcon(73, true)).toBe('snow');
  });
});
