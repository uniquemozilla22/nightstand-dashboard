import { describe, expect, it } from 'vitest';
import { icsEventsTomorrow } from './ics';
import { zonedTimeToUtc } from './time';

const zone = 'America/New_York';
const now = zonedTimeToUtc(2026, 12, 1, 21, 0, zone);

const ics = `BEGIN:VCALENDAR
BEGIN:VEVENT
UID:dentist@test
SUMMARY:Dentist\\, downtown
LOCATION:Office
DTSTART;TZID=America/New_York:20261202T150000
DTEND;TZID=America/New_York:20261202T154500
END:VEVENT
BEGIN:VEVENT
UID:today@test
SUMMARY:Already happened
DTSTART;TZID=America/New_York:20261201T090000
DTEND;TZID=America/New_York:20261201T100000
END:VEVENT
BEGIN:VEVENT
UID:daily@test
SUMMARY:Morning stretch
DTSTART;TZID=America/New_York:20260101T073000
DTEND;TZID=America/New_York:20260101T074500
RRULE:FREQ=DAILY
END:VEVENT
BEGIN:VEVENT
UID:counted@test
SUMMARY:One day only
DTSTART;TZID=America/New_York:20261201T080000
RRULE:FREQ=DAILY;COUNT=1
END:VEVENT
BEGIN:VEVENT
UID:folded@test
SUMMARY:Team
  standup
DTSTART;TZID=America/New_York:20261202T090000
DTEND;TZID=America/New_York:20261202T091500
END:VEVENT
BEGIN:VEVENT
UID:market@test
SUMMARY:Market
DTSTART;VALUE=DATE:20261202
DTEND;VALUE=DATE:20261203
END:VEVENT
END:VCALENDAR`;

describe('icsEventsTomorrow', () => {
  it('keeps tomorrow’s timed, all-day, daily, and folded events', () => {
    const titles = icsEventsTomorrow(ics, now, zone).map((event) => event.title);
    expect(titles).toEqual(['Market', 'Morning stretch', 'Team standup', 'Dentist, downtown']);
  });
});
