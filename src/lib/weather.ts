import { diffDays, getZonedParts, parseYmd, zonedTimeToUtc, formatWeekdayShort } from './time';
import { request } from './http';

export type TempUnit = 'fahrenheit' | 'celsius';

export type ForecastDay = {
  date: string;
  label: string;
  code: number;
  high: number;
  low: number;
  precip: number | null;
};

export type WeatherSnapshot = {
  temperature: number;
  apparent: number;
  humidity: number;
  wind: number;
  windUnit: string;
  code: number;
  isDay: boolean;
  place: string;
  placeNote: string;
  usedFallback: boolean;
  sunrise: string | null;
  sunset: string | null;
  days: ForecastDay[];
  fetchedAt: number;
};

export const NYC = {
  latitude: 40.7128,
  longitude: -74.006,
  place: 'New York City',
};

export type WeatherIconName = 'clear' | 'clear-night' | 'partly' | 'cloud' | 'fog' | 'rain' | 'snow' | 'thunder';

export function weatherLabel(code: number): string {
  if (code === 0) return 'Clear';
  if (code === 1) return 'Mostly clear';
  if (code === 2) return 'Partly cloudy';
  if (code === 3) return 'Overcast';
  if (code === 45 || code === 48) return 'Fog';
  if (code >= 51 && code <= 57) return 'Drizzle';
  if (code >= 61 && code <= 67) return 'Rain';
  if (code >= 71 && code <= 77) return 'Snow';
  if (code >= 80 && code <= 82) return 'Showers';
  if (code === 85 || code === 86) return 'Snow showers';
  if (code >= 95) return 'Thunderstorm';
  return 'Weather';
}

export function weatherIcon(code: number, isDay: boolean): WeatherIconName {
  if (code === 0 || code === 1) return isDay ? 'clear' : 'clear-night';
  if (code === 2) return isDay ? 'partly' : 'cloud';
  if (code === 3) return 'cloud';
  if (code === 45 || code === 48) return 'fog';
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return 'snow';
  if (code >= 95) return 'thunder';
  if (code >= 51) return 'rain';
  return 'cloud';
}

export function formatWallTime(iso: string | null | undefined): string | null {
  if (!iso) return null;
  const match = /T(\d{2}):(\d{2})/.exec(iso);
  if (!match) return null;
  let hour = Number(match[1]);
  const minute = match[2];
  const period = hour >= 12 ? 'PM' : 'AM';
  hour %= 12;
  if (hour === 0) hour = 12;
  return `${hour}:${minute} ${period}`;
}

type Coords = {
  latitude: number;
  longitude: number;
  place: string;
  placeNote: string;
  usedFallback: boolean;
};

function readPosition(): Promise<GeolocationPosition> {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) {
      reject(new Error('Geolocation is not available in this browser.'));
      return;
    }
    navigator.geolocation.getCurrentPosition(resolve, reject, {
      enableHighAccuracy: false,
      timeout: 8_000,
      maximumAge: 30 * 60 * 1000,
    });
  });
}

async function reversePlace(latitude: number, longitude: number): Promise<string | null> {
  try {
    const url = `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${latitude}&longitude=${longitude}&localityLanguage=en`;
    const response = await request(url, { timeoutMs: 4_000 });
    if (!response.ok) return null;
    const data = (await response.json()) as { city?: string; locality?: string; principalSubdivision?: string };
    return data.city || data.locality || data.principalSubdivision || null;
  } catch {
    return null;
  }
}

export async function locate(): Promise<Coords> {
  try {
    const position = await readPosition();
    const latitude = position.coords.latitude;
    const longitude = position.coords.longitude;
    const place = (await reversePlace(latitude, longitude)) ?? 'Your location';
    return {
      latitude,
      longitude,
      place,
      placeNote: 'Using your location',
      usedFallback: false,
    };
  } catch {
    return {
      latitude: NYC.latitude,
      longitude: NYC.longitude,
      place: NYC.place,
      placeNote: 'Location unavailable · showing New York City',
      usedFallback: true,
    };
  }
}

type ForecastResponse = {
  current?: {
    temperature_2m?: number;
    apparent_temperature?: number;
    relative_humidity_2m?: number;
    weather_code?: number;
    wind_speed_10m?: number;
    is_day?: number;
  };
  daily?: {
    time?: string[];
    weather_code?: number[];
    temperature_2m_max?: number[];
    temperature_2m_min?: number[];
    precipitation_probability_max?: number[];
    sunrise?: string[];
    sunset?: string[];
  };
};

export async function fetchForecast(
  latitude: number,
  longitude: number,
  timeZone: string,
  unit: TempUnit,
): Promise<Omit<WeatherSnapshot, 'place' | 'placeNote' | 'usedFallback'>> {
  const params = new URLSearchParams({
    latitude: String(latitude),
    longitude: String(longitude),
    current: 'temperature_2m,relative_humidity_2m,apparent_temperature,weather_code,wind_speed_10m,is_day',
    daily: 'weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,sunrise,sunset',
    temperature_unit: unit === 'celsius' ? 'celsius' : 'fahrenheit',
    wind_speed_unit: unit === 'celsius' ? 'kmh' : 'mph',
    timezone: timeZone,
    forecast_days: '4',
  });
  const response = await request(`https://api.open-meteo.com/v1/forecast?${params}`);
  if (!response.ok) throw new Error(`Weather service responded with ${response.status}.`);
  const data = (await response.json()) as ForecastResponse;
  const current = data.current;
  if (!current || typeof current.temperature_2m !== 'number' || typeof current.weather_code !== 'number') {
    throw new Error('Weather service returned an unexpected forecast.');
  }
  const today = getZonedParts(new Date(), timeZone);
  const times = data.daily?.time ?? [];
  const days: ForecastDay[] = times.map((date, index) => {
    const ymd = parseYmd(date);
    let label = date;
    if (ymd) {
      const delta = diffDays(today, ymd);
      if (delta === 0) label = 'Today';
      else if (delta === 1) label = 'Tomorrow';
      else label = formatWeekdayShort(zonedTimeToUtc(ymd.y, ymd.m, ymd.d, 12, 0, timeZone), timeZone);
    }
    return {
      date,
      label,
      code: data.daily?.weather_code?.[index] ?? 0,
      high: data.daily?.temperature_2m_max?.[index] ?? current.temperature_2m!,
      low: data.daily?.temperature_2m_min?.[index] ?? current.temperature_2m!,
      precip: data.daily?.precipitation_probability_max?.[index] ?? null,
    };
  });
  return {
    temperature: current.temperature_2m,
    apparent: current.apparent_temperature ?? current.temperature_2m,
    humidity: current.relative_humidity_2m ?? 0,
    wind: current.wind_speed_10m ?? 0,
    windUnit: unit === 'celsius' ? 'km/h' : 'mph',
    code: current.weather_code,
    isDay: current.is_day !== 0,
    sunrise: formatWallTime(data.daily?.sunrise?.[0]),
    sunset: formatWallTime(data.daily?.sunset?.[0]),
    days,
    fetchedAt: Date.now(),
  };
}

export async function loadWeather(timeZone: string, unit: TempUnit): Promise<WeatherSnapshot> {
  const place = await locate();
  const forecast = await fetchForecast(place.latitude, place.longitude, timeZone, unit);
  return { ...forecast, place: place.place, placeNote: place.placeNote, usedFallback: place.usedFallback };
}
