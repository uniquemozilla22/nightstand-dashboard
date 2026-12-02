import { useState, type ReactNode } from 'react';
import { alarmRepeatLabel, formatLead, type Alarm, type Upcoming } from '../lib/alarms';
import { formatClock, formatHourMinute } from '../lib/time';
import { IconTrash } from './Icons';
import { Switch } from './DemoTag';

const DAY_LABELS = [
  { day: 0, short: 'S', name: 'Sunday' },
  { day: 1, short: 'M', name: 'Monday' },
  { day: 2, short: 'T', name: 'Tuesday' },
  { day: 3, short: 'W', name: 'Wednesday' },
  { day: 4, short: 'T', name: 'Thursday' },
  { day: 5, short: 'F', name: 'Friday' },
  { day: 6, short: 'S', name: 'Saturday' },
];

function AlarmForm({
  onCancel,
  onSave,
}: {
  onCancel: () => void;
  onSave: (input: { hour: number; minute: number; label: string; days: number[] }) => void;
}) {
  const [time, setTime] = useState('07:00');
  const [label, setLabel] = useState('');
  const [days, setDays] = useState<number[]>([1, 2, 3, 4, 5]);

  const toggleDay = (day: number) => {
    setDays((current) => (current.includes(day) ? current.filter((item) => item !== day) : [...current, day].sort((a, b) => a - b)));
  };

  return (
    <form
      className="alarm-form"
      onSubmit={(event) => {
        event.preventDefault();
        const [hourText, minuteText] = time.split(':');
        const hour = Number(hourText);
        const minute = Number(minuteText);
        if (!Number.isInteger(hour) || !Number.isInteger(minute)) return;
        onSave({ hour, minute, label, days });
      }}
    >
      <label className="field">
        <span className="field-label">Time</span>
        <input type="time" value={time} onChange={(event) => setTime(event.target.value)} required />
      </label>
      <label className="field">
        <span className="field-label">Label</span>
        <input
          type="text"
          value={label}
          maxLength={80}
          placeholder="Alarm"
          onChange={(event) => setLabel(event.target.value)}
        />
      </label>
      <div className="day-row" role="group" aria-label="Repeat days">
        {DAY_LABELS.map((item) => (
          <button
            key={item.day}
            type="button"
            className="day-chip"
            aria-pressed={days.includes(item.day)}
            aria-label={item.name}
            onClick={() => toggleDay(item.day)}
          >
            {item.short}
          </button>
        ))}
      </div>
      <div className="preset-row">
        <button type="button" className="text-btn" onClick={() => setDays([1, 2, 3, 4, 5])}>
          Weekdays
        </button>
        <button type="button" className="text-btn" onClick={() => setDays([0, 6])}>
          Weekends
        </button>
        <button type="button" className="text-btn" onClick={() => setDays([0, 1, 2, 3, 4, 5, 6])}>
          Every day
        </button>
        <button type="button" className="text-btn" onClick={() => setDays([])}>
          Once
        </button>
      </div>
      <p className="hint">{days.length === 0 ? 'Rings once, the next time this hour comes around.' : alarmRepeatLabel(days)}</p>
      <div className="form-actions">
        <button type="button" className="btn btn-ghost" onClick={onCancel}>
          Cancel
        </button>
        <button type="submit" className="btn">
          Save alarm
        </button>
      </div>
    </form>
  );
}

export function AlarmCard({
  alarms,
  upcoming,
  now,
  timeZone,
  toolbar,
  onAdd,
  onToggle,
  onRemove,
}: {
  alarms: Alarm[];
  upcoming: Upcoming | null;
  now: Date;
  timeZone: string;
  toolbar: ReactNode;
  onAdd: (input: { hour: number; minute: number; label: string; days: number[] }) => void;
  onToggle: (id: string) => void;
  onRemove: (id: string) => void;
}) {
  const [adding, setAdding] = useState(false);
  return (
    <section className="alarm-card" aria-labelledby="next-alarm-heading">
      <div className="alarm-card-top">
        <h2 id="next-alarm-heading">Next alarm</h2>
        <div className="icon-bar">
          <button type="button" className="text-btn" onClick={() => setAdding((open) => !open)}>
            {adding ? 'Close' : 'Add'}
          </button>
          {toolbar}
        </div>
      </div>
      {upcoming ? (
        <NextFace upcoming={upcoming} now={now} timeZone={timeZone} />
      ) : (
        <p className="next-empty">No upcoming alarm</p>
      )}
      {adding ? (
        <AlarmForm
          onCancel={() => setAdding(false)}
          onSave={(input) => {
            onAdd(input);
            setAdding(false);
          }}
        />
      ) : null}
      {alarms.length > 0 ? (
        <ul className="alarm-list">
          {alarms.map((alarm) => {
            const face = formatHourMinute(alarm.hour, alarm.minute);
            return (
              <li key={alarm.id} className={alarm.enabled ? 'alarm-row' : 'alarm-row is-off'}>
                <div className="alarm-row-time">
                  {face.time} <span>{face.period}</span>
                </div>
                <div className="alarm-row-copy">
                  <div>{alarm.label}</div>
                  <div className="device-sub">{alarmRepeatLabel(alarm.days)}</div>
                </div>
                <div className="alarm-actions">
                  <Switch
                    checked={alarm.enabled}
                    label={`${alarm.enabled ? 'Turn off' : 'Turn on'} ${face.time} ${face.period} ${alarm.label}`}
                    onChange={() => onToggle(alarm.id)}
                  />
                  <button type="button" className="icon-btn" aria-label={`Delete ${face.time} ${face.period} ${alarm.label}`} onClick={() => onRemove(alarm.id)}>
                    <IconTrash />
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      ) : null}
    </section>
  );
}

function NextFace({ upcoming, now, timeZone }: { upcoming: Upcoming; now: Date; timeZone: string }) {
  const clock = formatClock(upcoming.at, timeZone);
  return (
    <div className="next-alarm">
      <p className="next-time">
        {clock.time} <span>{clock.period}</span>
      </p>
      <p className="next-label">{upcoming.label}</p>
      <p className="next-detail">
        {upcoming.detail} · {formatLead(upcoming.at, now)}
      </p>
    </div>
  );
}
