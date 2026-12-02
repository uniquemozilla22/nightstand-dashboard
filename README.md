# Nightstand

A dark, full-screen bedside dashboard for a tablet, an old phone, or a browser left open next to the bed. It shows a large clock, live weather, alarms, what the assistant Developer is doing, the next calendar events, device battery and reachability, and lights and smart plugs.

The clock defaults to **America/New_York**. Weather, alarms, and “tomorrow” all follow the timezone you pick in settings.

![Nightstand, normal](docs/nightstand-normal.png)

![Nightstand, amber night mode](docs/nightstand-night.png)

## Run it

```bash
npm install
npm run dev
```

Open the URL Vite prints. On a phone or tablet on the same Wi-Fi, use the network address (the dev server listens on all interfaces). For a kiosk-style install, use the browser’s “Add to Home Screen” / fullscreen mode. A minimal web app manifest is included.

```bash
npm test          # schedule, calendar, and Home Assistant mapping checks
npm run build     # typecheck and production build
npm run preview   # serve the production build
```

No API key is required for the weather.

## What you see

| Panel | Out of the box |
| --- | --- |
| Clock | Live time and date in the selected timezone (Eastern Time by default). |
| Weather | Live conditions and a short forecast from [Open-Meteo](https://open-meteo.com/). The browser’s location is used when you allow it; otherwise it falls back to New York City and says so. |
| Alarms | Empty until you add one. Stored in `localStorage`. They ring only while this page is open. |
| Developer | Quiet until you connect the assistant feed. A bundled sample can stand in, labeled **Demo**. |
| Coming up | With the feed connected, the next events from `feed.json`, with a countdown. Otherwise tomorrow’s calendar: a **sample schedule labeled Demo data**, until you add an ICS link. |
| Devices | This browser’s online/offline state and, in Chromium, its battery. Other rows are **demo data** until you add your own. |
| Smart home | A **demo home** (lamp, sconce, hall light, charger, humidifier). Toggles stay in this browser. |

Anything that is not real is marked **Demo**.

Night tint (Off, Amber, Red) is in Settings. The screen also dims after 90 seconds without a tap or keypress — change or disable that in Settings. The moon button dims immediately. Tap anywhere to wake. The page asks for a screen wake lock so a tablet can stay on.

## Alarms

Tap **Add**, set a time, and choose days (or **Once**). One-time alarms turn themselves off after you dismiss them. Repeating alarms stay armed.

While the page is open and in the foreground, a due alarm opens a full-screen prompt with **Snooze 9 min** and **Dismiss**, and plays a chime through the Web Audio API. Browsers block sound until you have tapped the page once; the hint at the bottom is that tap. Mobile browsers usually suspend audio in the background, so leave Nightstand visible on the bedside device.

Alarms survive reloads. Snooze does too.

## Assistant feed

Settings → Assistant feed polls a private `feed.json` every 60 seconds and shows what Developer is doing, plus the next calendar events. The file’s `updated_at` is shown as “updated X min ago”. If that timestamp is more than 45 minutes old, the panel is marked **Stale**.

The token is stored only in `localStorage` and is sent only to `api.github.com`. It is never written into this repository.

Create a fine-grained personal access token:

1. GitHub → **Settings** → **Developer settings** → **Personal access tokens** → **Fine-grained tokens** → **Generate new token**.
2. **Repository access**: Only select repositories → `uniquemozilla22/nightstand-feed`.
3. **Permissions**: Repository permissions → **Contents: Read-only**. Leave every other permission at No access.
4. In Nightstand, set owner `uniquemozilla22`, repository `nightstand-feed`, path `feed.json`, paste the token, and choose **Save feed**.

The browser calls:

```http
GET https://api.github.com/repos/uniquemozilla22/nightstand-feed/contents/feed.json
Accept: application/vnd.github.raw+json
Authorization: Bearer <token>
```

A 401 or 403 means the token was rejected. A 404 means the file or repository isn’t visible to that token. If GitHub can’t be reached, the last good copy stays on screen and the error is shown.

Turn on **Preview the bundled sample** to load `/sample-feed.json` with no token. That data is labeled **Demo**. While a feed is connected, the calendar panel uses `feed.calendar` (today’s remaining events, then later days) instead of the ICS schedule. With no feed, the ICS or sample schedule is unchanged.

`feed.json` is schema 1. Extra fields are ignored, and missing lists are treated as empty. Times are America/New_York. All-day events use `YYYY-MM-DD`.

```json
{
  "schema": 1,
  "updated_at": "2026-12-02T13:52:00-05:00",
  "agent": {
    "name": "Developer",
    "now": [{ "title": "Nightstand activity board", "status": "Building", "since": "2026-12-02T13:20:00-05:00" }],
    "next": [{ "title": "Check the 4:00 focus block", "status": "Queued" }],
    "recent": [{ "title": "Open-Meteo weather", "status": "Done", "at": "2026-12-02T11:15:00-05:00" }]
  },
  "calendar": [
    { "title": "Focus block", "start": "2026-12-02T16:00:00-05:00", "end": "2026-12-02T17:30:00-05:00", "all_day": false, "location": "Home" }
  ]
}
```

## Calendar

Settings → Calendar.

- Leave both fields empty to keep the labeled sample.
- **ICS URL** is used when it is set. Try the bundled file at `http://localhost:5173/sample.ics` (same origin, so the browser can read it). It is a recurring sample and is labeled as demo data.
- If a public feed fails, paste the `.ics` text into the second box. Google Calendar and many other hosts omit `Access-Control-Allow-Origin`, so the browser blocks a direct fetch. Pasting, or hosting the file yourself with that header, both work.

Supported recurrence: daily, weekly (including `BYDAY`), monthly (same day of month), and yearly, plus `INTERVAL`, `COUNT`, `UNTIL`, and `EXDATE`. Unusual rules such as “the first Monday” are not expanded.

## Devices

This device uses `navigator.onLine` and the Battery Status API (`navigator.getBattery`). Chromium-based browsers report battery level and charging. Firefox and Safari do not; the row still shows online or offline and says the battery API is unavailable.

A demo phone, laptop, and tablet are clearly labeled. You can also add a watch or anything else by hand. Turn them off with **Show demo devices**, or add devices you care about. A device you add is a reading you typed in — Nightstand cannot see another gadget’s battery unless you enter it or plug in another adapter.

To add a source, implement `DeviceAdapter` (`start(emit)` returns an unsubscribe function) and include it from `createDeviceAdapters` in `src/providers/devices.ts`.

## Smart home

The default provider is a mock home. Switches are saved in this browser and labeled **Demo**.

### Home Assistant

The dashboard talks to Home Assistant’s REST API directly from the browser. The long-lived token is stored only in `localStorage` and is sent only to the base URL you enter. It is never written into this repository. Don’t commit tokens, and don’t put a token in the URL.

1. In Home Assistant, open your profile → **Security** → **Long-lived access tokens** → **Create token**.
2. In Nightstand, open **Settings → Smart home → Home Assistant**.
3. Base URL, for example `http://homeassistant.local:8123`.
4. Paste the token and choose **Save connection**. **Test connection** checks it without you having to guess.

The bedside device must be able to reach that URL (usually the same LAN). Home Assistant must allow this page’s origin, or the browser will block the call:

```yaml
# configuration.yaml
http:
  cors_allowed_origins:
    - http://localhost:5173
    - http://192.168.1.50:5173
```

Use the exact origin you open, including the port, then restart Home Assistant.

Calls used:

- `GET /api/states` — reads `light.*` and `switch.*` (unavailable entities are hidden)
- `POST /api/services/light/turn_on` and `turn_off` — on/off and brightness (0–255)
- `POST /api/services/switch/turn_on` and `turn_off`

A long-lived token can control your home. Treat it like a password. **Erase data on this device** in Settings removes it, along with alarms, the calendar link, and manual devices.

To add another backend, implement `SmartHomeProvider` (`list`, `setLight`, `setPlug`) and return it from `createSmartHomeProvider` in `src/providers/smarthome.ts`.

## Where data goes

Nothing is uploaded by the app itself. The browser contacts:

- Open-Meteo for the forecast
- BigDataCloud for a city name when geolocation succeeds (if that lookup fails, weather still loads and the place reads “Your location”)
- a calendar URL, only if you set one
- `api.github.com`, only if you save a feed token (the sample preview stays on this origin)
- your Home Assistant URL, only if you connect it

Settings, alarms, manual devices, and the demo-home state stay in `localStorage` under keys prefixed with `nightstand.`.

## Project layout

- `src/lib` — time zones, alarms, the assistant feed, ICS parsing, weather, sound
- `src/providers` — calendar, device, and smart-home adapters
- `src/components` — the nightstand panels and settings
