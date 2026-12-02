import { Component, useEffect, useState, type ReactNode } from 'react';
import { SettingsProvider, useSettings } from './context/SettingsContext';
import { unlockAudio } from './lib/audio';
import { useAlarms } from './hooks/useAlarms';
import { useCalendar } from './hooks/useCalendar';
import { useFeed } from './hooks/useFeed';
import { useDevices } from './hooks/useDevices';
import { useIdleDim } from './hooks/useIdleDim';
import { useNow } from './hooks/useNow';
import { useSmartHome } from './hooks/useSmartHome';
import { useWakeLock } from './hooks/useWakeLock';
import { useWeather } from './hooks/useWeather';
import { AlarmCard } from './components/AlarmCard';
import { AlarmOverlay } from './components/AlarmOverlay';
import { CalendarCard } from './components/CalendarCard';
import { ClockBlock } from './components/ClockBlock';
import { DeveloperCard } from './components/DeveloperCard';
import { DevicesCard } from './components/DevicesCard';
import { IconMoon, IconSettings } from './components/Icons';
import { SettingsDialog } from './components/SettingsDialog';
import { SmartHomeCard } from './components/SmartHomeCard';
import { WeatherCard } from './components/WeatherCard';

class PanelBoundary extends Component<{ children: ReactNode }, { error: string | null }> {
  state = { error: null as string | null };

  static getDerivedStateFromError(error: Error) {
    return { error: error.message || 'This panel hit a problem.' };
  }

  render() {
    if (this.state.error) {
      return (
        <section className="panel">
          <p className="error-text">{this.state.error}</p>
        </section>
      );
    }
    return this.props.children;
  }
}

function Dashboard() {
  const { settings, update, reset } = useSettings();
  const now = useNow();
  const weather = useWeather(settings.timeZone, settings.tempUnit);
  const alarms = useAlarms(now, settings.timeZone);
  const calendar = useCalendar(now, settings.timeZone, settings.icsUrl, settings.icsText);
  const feed = useFeed(settings, now, settings.timeZone);
  const devices = useDevices(settings.showDemoDevices, settings.manualDevices);
  const home = useSmartHome({
    mode: settings.smartHomeMode,
    baseUrl: settings.haBaseUrl,
    token: settings.haToken,
  });
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [soundReady, setSoundReady] = useState(false);
  const { dimmed, dimNow, wake } = useIdleDim(settings.dimAfterSec, Boolean(alarms.ringing) || settingsOpen);
  useWakeLock();

  useEffect(() => {
    const onPointer = () => {
      void unlockAudio().then((ok) => {
        if (ok) setSoundReady(true);
      });
    };
    window.addEventListener('pointerdown', onPointer);
    return () => window.removeEventListener('pointerdown', onPointer);
  }, []);

  return (
    <div className={dimmed ? 'app is-dim' : 'app'}>
      <header className="header">
        <ClockBlock
          now={now}
          timeZone={settings.timeZone}
          hint={
            !soundReady && !alarms.ringing ? (
              <p className="sound-hint">Tap anywhere so alarms can play sound.</p>
            ) : null
          }
        />
        <AlarmCard
          alarms={alarms.alarms}
          upcoming={alarms.upcoming}
          now={now}
          timeZone={settings.timeZone}
          onAdd={alarms.add}
          onToggle={alarms.toggle}
          onRemove={alarms.remove}
          toolbar={
            <>
              <button
                type="button"
                className="icon-btn"
                data-dim-toggle
                aria-pressed={dimmed}
                aria-label={dimmed ? 'Wake the screen' : 'Dim the screen'}
                onClick={() => (dimmed ? wake() : dimNow())}
              >
                <IconMoon />
              </button>
              <button type="button" className="icon-btn" aria-label="Open settings" onClick={() => setSettingsOpen(true)}>
                <IconSettings />
              </button>
            </>
          }
        />
      </header>
      <main className="board">
        <PanelBoundary>
          <DeveloperCard feed={feed} timeZone={settings.timeZone} />
        </PanelBoundary>
        <PanelBoundary>
          <CalendarCard calendar={calendar} timeZone={settings.timeZone} feed={feed} />
        </PanelBoundary>
        <PanelBoundary>
          <WeatherCard state={weather} onRetry={weather.retry} />
        </PanelBoundary>
        <PanelBoundary>
          <DevicesCard devices={devices} />
        </PanelBoundary>
        <PanelBoundary>
          <SmartHomeCard
            devices={home.devices}
            loading={home.loading}
            error={home.error}
            demo={home.demo}
            onLight={(id, patch) => void home.setLight(id, patch)}
            onPlug={(id, on) => void home.setPlug(id, on)}
          />
        </PanelBoundary>
      </main>
      {dimmed ? <p className="wake-hint">Tap to wake</p> : null}
      {alarms.ringing ? (
        <AlarmOverlay ringing={alarms.ringing} onSnooze={() => alarms.snooze(9)} onDismiss={alarms.dismiss} />
      ) : null}
      {settingsOpen ? (
        <SettingsDialog settings={settings} onUpdate={update} onReset={reset} onClose={() => setSettingsOpen(false)} />
      ) : null}
    </div>
  );
}

export function App() {
  return (
    <SettingsProvider>
      <Dashboard />
    </SettingsProvider>
  );
}
