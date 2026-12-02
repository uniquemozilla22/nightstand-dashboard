import {
  IconCloud,
  IconFog,
  IconMoonWeather,
  IconPartly,
  IconRain,
  IconSnow,
  IconSun,
  IconThunder,
} from './Icons';
import { weatherIcon, weatherLabel, type WeatherIconName, type WeatherSnapshot } from '../lib/weather';
import type { WeatherState } from '../hooks/useWeather';

function Glyph({ name, size = 42 }: { name: WeatherIconName; size?: number }) {
  if (name === 'clear') return <IconSun size={size} />;
  if (name === 'clear-night') return <IconMoonWeather size={size} />;
  if (name === 'partly') return <IconPartly size={size} />;
  if (name === 'fog') return <IconFog size={size} />;
  if (name === 'rain') return <IconRain size={size} />;
  if (name === 'snow') return <IconSnow size={size} />;
  if (name === 'thunder') return <IconThunder size={size} />;
  return <IconCloud size={size} />;
}

function WeatherBody({ snapshot }: { snapshot: WeatherSnapshot }) {
  const icon = weatherIcon(snapshot.code, snapshot.isDay);
  return (
    <>
      <div className="weather-now">
        <div className="weather-glyph">
          <Glyph name={icon} />
        </div>
        <div>
          <p className="temp">{Math.round(snapshot.temperature)}°</p>
          <p className="condition">{weatherLabel(snapshot.code)}</p>
        </div>
      </div>
      <p className="weather-meta">
        Feels {Math.round(snapshot.apparent)}° · Humidity {Math.round(snapshot.humidity)}% · Wind {Math.round(snapshot.wind)}{' '}
        {snapshot.windUnit}
        {(snapshot.sunrise || snapshot.sunset) && (
          <>
            {' '}
            · {snapshot.sunrise ? `Sunrise ${snapshot.sunrise}` : ''}
            {snapshot.sunrise && snapshot.sunset ? ' · ' : ''}
            {snapshot.sunset ? `Sunset ${snapshot.sunset}` : ''}
          </>
        )}
      </p>
      <p className="place-note">{snapshot.placeNote}</p>
      <ul className="forecast">
        {snapshot.days.map((day) => (
          <li key={day.date} className="forecast-day">
            <span>{day.label}</span>
            <Glyph name={weatherIcon(day.code, true)} size={22} />
            <span>
              {Math.round(day.high)}° <span className="low">{Math.round(day.low)}°</span>
            </span>
            {day.precip != null && day.precip >= 20 ? <span className="precip">{Math.round(day.precip)}%</span> : <span className="precip">&nbsp;</span>}
          </li>
        ))}
      </ul>
    </>
  );
}

export function WeatherCard({ state, onRetry }: { state: WeatherState; onRetry: () => void }) {
  const place = state.snapshot?.place;
  return (
    <section className="panel" aria-labelledby="weather-heading">
      <header className="panel-head">
        <h2 id="weather-heading">Weather</h2>
        {place ? <span className="panel-note">{place}</span> : null}
      </header>
      {state.status === 'loading' && !state.snapshot ? (
        <div className="weather-loading" aria-hidden="true">
          <div className="skeleton skeleton-temp" />
          <div className="skeleton skeleton-line" />
        </div>
      ) : null}
      {state.status === 'loading' && !state.snapshot ? <p className="sr-only">Loading weather</p> : null}
      {state.snapshot ? <WeatherBody snapshot={state.snapshot} /> : null}
      {state.status === 'error' ? (
        <p className="error-text" role="alert">
          {state.error}{' '}
          <button type="button" className="text-btn" onClick={onRetry}>
            Retry
          </button>
        </p>
      ) : null}
    </section>
  );
}
