import { useEffect, useState } from 'react';
import { startAlarm, stopAlarm, unlockAudio } from '../lib/audio';
import { formatHourMinute } from '../lib/time';
import type { Ringing } from '../hooks/useAlarms';

export function AlarmOverlay({
  ringing,
  onSnooze,
  onDismiss,
}: {
  ringing: Ringing;
  onSnooze: () => void;
  onDismiss: () => void;
}) {
  const [needsUnlock, setNeedsUnlock] = useState(false);
  const primary = ringing.alarms[0];
  const face = primary ? formatHourMinute(primary.hour, primary.minute) : { time: '', period: 'AM' as const };
  const label = ringing.alarms.map((alarm) => alarm.label).filter(Boolean).join(' · ') || 'Alarm';

  useEffect(() => {
    const ok = startAlarm();
    setNeedsUnlock(!ok);
    return () => stopAlarm();
  }, []);

  const enableSound = () => {
    void unlockAudio().then((ok) => {
      if (!ok) return;
      setNeedsUnlock(false);
      startAlarm();
    });
  };

  return (
    <div
      className="overlay"
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="alarm-title"
      onPointerDown={needsUnlock ? enableSound : undefined}
    >
      <div className="overlay-card">
        <p className="overlay-kicker">{ringing.via === 'snooze' ? 'Snoozed alarm' : 'Alarm'}</p>
        <p className="overlay-time" id="alarm-title">
          {face.time}
          <span> {face.period}</span>
        </p>
        <p className="overlay-label">{label}</p>
        {needsUnlock ? <p className="overlay-hint">Tap to play the alarm sound.</p> : null}
        <div className="overlay-actions">
          <button type="button" className="btn" onClick={onSnooze}>
            Snooze 9 min
          </button>
          <button type="button" className="btn btn-ghost" onClick={onDismiss}>
            Dismiss
          </button>
        </div>
      </div>
    </div>
  );
}
