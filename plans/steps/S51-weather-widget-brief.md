# S51 · Weather widget — brief

**Branch:** `feat/weather-widget`. **Requested by:** Ward (2026-12-05): "add spotify and weather etc to make it more a usable daily dashboard".
**Model:** Sonnet is enough: one read-only widget on the existing registry, no auth or RLS logic, fixed outbound hosts.
**Done when:** a Weather widget can be added on the personal and Home dashboards, shows now plus the next days for a chosen place, fails in words, credits Open-Meteo; tests, format, lint, typecheck pass; one independent review; PR open, CI green, not merged.

## Provider (€0 rule)

Open-Meteo: no key or account, free for non-commercial use (10,000 calls a day, 5,000 an hour, 600 a minute per IP), data CC BY 4.0, so the widget links the credit. Register row added. **Open decision for Ward:** the free API is non-commercial only; before charging anyone, a paid plan or another provider is needed. Vercel's shared IPs make the per-IP limits tighter, hence the server-side caching below.

## Scope

- Registry entry `weather` (surfaces personal and home, lifestyle category, no source Home). Config: `place` (name, latitude, longitude, rounded to two decimals; null until chosen) and `unit` (celsius or fahrenheit), strict Zod.
- `weather/data.ts`: server-only calls to two fixed Open-Meteo hosts, Zod-parsed, 4 s timeout, `fetch` cache of 15 min (forecast) and 1 day (places); any failure gives null or empty, never stale made-up numbers.
- `GET /api/v1/weather/places?q=`: signed-in only, name 2–60 characters, `no-store`; the only thing sent on is the name and the page language.
- Widget body (server component): place, temperature and the weather in words, feels-like, wind, high/low, rain chance, three more days, credit link. Settings (client): search a place, pick one, choose the unit.
- i18n en and nl; custom components only (no icon pack; weather is words, not colour).

## Decisions (defaults picked)

- Location is a city picked by name, not the device's location: no browser permission prompt, no precise location stored.
- Config is saved with the dashboard layout (per person on the personal dashboard, shared on a Home dashboard); no database change or migration.
- `snow` is a CSS colour name and the design-token guard rejects it, so the kind is `snowfall`.
- Wall displays and the ambient view (UX8) are not wired to it here.

## Not in scope

Spotify (needs Ward's decision: Premium account, five-user cap, one client ID since March 2026), news, transit, air quality (separate steps).
