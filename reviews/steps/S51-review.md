# S51 Weather widget - independent review

Scope: /tmp/S51.diff only (read-only review; no code run).

**Verdict: PASS** (no BLOCKER or HIGH; MEDIUM items recommended before merge)

## Checks

- Requirements: widget on personal and home surfaces, now + 3 days, words on failure, credit link: met.
- SSRF: PASS. Both hosts are constants; only validated numbers (config schema, then re-rounded) and a Zod-bounded `q` (2-60 chars) reach the URL via URLSearchParams. Config is `strictObject`, so no URL keys.
- Privacy: PASS. Only a city label and 2-decimal coordinates are stored; no key, cookie, or user id sent upstream. Server-side fetch hides the user's IP from Open-Meteo.
- Caching of personalised data: PASS. Cache keys are coordinates or search text, not user data; the route sets `no-store` and is auth-gated (cookie read makes it dynamic).
- Cross-Home isolation: no new data access; weather config is not household data beyond the chosen city.
- i18n en/nl parity and the message test: fine. Tests cover the route, data parsing, config, codes, and an axe check.

## Findings

### MEDIUM

1. `apps/web/src/app/api/v1/weather/places/route.ts` (whole handler): no per-user rate limit. Any signed-in account (including a child account) can send unlimited distinct `q` values; each is a cache miss that uses the shared Open-Meteo per-IP quota (600/min, 10,000/day). The auth gate stops anonymous abuse, not account-level abuse. One user could exhaust the quota and take the forecasts down for everybody. Remediation: reuse the repo's existing rate-limit helper (see `activity/route-helpers.ts`) with a small per-user limit; also normalise `q` (lowercase, collapse whitespace) so cache keys are shared.
2. `weather-widget-settings.tsx` ~L68-98 (accessibility): search progress, "No place found", the results list, and the effect of choosing a place are not announced. Only the error uses `announce`. Screen-reader users get no feedback after Search or after picking a place, and the chosen-place line at the top is not a live region. Focus also stays on the picked button with no confirmation. Remediation: wrap the status text in `role="status"` / `aria-live="polite"`, announce the "Place: X" change, and mark the current choice (`aria-pressed` or a label).
3. `weather-widget.tsx` / `data.ts`: the forecast is fetched with `await` inside a Server Component with a 4 s timeout. A slow Open-Meteo response delays the whole dashboard for up to 4 s per weather widget (the same place is deduped, but two places add up). Remediation: wrap `WeatherWidget` in `<Suspense>` with a skeleton, or lower the timeout to about 2 s, and document the choice. Confirm the widget list does not render widgets serially.
4. Licence risk, correctly flagged in the register and brief: Open-Meteo's free tier is non-commercial. Madeora has a commercial roadmap. Owner decision is needed before any paying user; keep the brief's "open decision" visible in the PR body. Register row itself is acceptable under the EUR 0 rule.

### LOW

5. `weather-widget-settings.tsx` ~L82: `key` is `lat,lng` after rounding; two results can share the same rounded coordinates, giving duplicate React keys. Remediation: add the index or the name to the key, or de-duplicate in `searchPlaces`.
6. `data.ts` `readForecast`: `isDay` is parsed and returned but never used (dead field). Also `weatherCode` 1 is "partly cloudy" while WMO 1 is "mainly clear"; wording nit. Remediation: drop `isDay` or use it, and consider a "mainly clear" kind.
7. `data.ts`: wind unit is not requested explicitly (`wind_speed_unit=kmh` is Open-Meteo's default, but the UI says "km/h" as a fixed string). Make it explicit so a future API default change cannot mislabel values. Fahrenheit users still see km/h; acceptable but worth noting.
8. `data.ts` `searchPlaces`: failures are collapsed to `[]`, so the settings UI shows "No place found" when the service is down (the error branch is only reachable on a non-200 from our own route). That is a wrong message, not "failing in words" accurately. Remediation: return a discriminated result and let the route answer 502 so the form shows "Searching places failed".
9. `widget-settings.tsx` imports: stray blank line and import order after `WeatherWidgetSettings`; run Prettier/ESLint to confirm CI passes.
10. `docs/provider-cost-register.md`: the whole table is rewrapped by Prettier, so the diff is large and obscures the single new row. Acceptable, but mention it in the PR so reviewers diff the row only.
11. `weather-widget.tsx`: the credit link opens in a new tab without telling the user (add visually hidden "opens in a new tab" text or drop `target`). Widget `ring` preview shape for weather is arbitrary, cosmetic.
12. Tests: no test for the settings form (search, pick, error, unit change) and none for the 401/400 path in the UI; widget-content wiring and Home-dashboard surface are only covered by registry tests. Add a settings component test with axe.

## Remaining risks / gaps

- Shared Vercel egress IP and Open-Meteo quota (see 1 and 4); there is a defined fallback (hide the widget type).
- Next `fetch` data cache behaviour on non-OK responses was not exercised by tests (only mocked fetch); verify in the preview that an upstream error is not cached for 15 minutes.
- Lat/long edited by a client with the dashboard-save API can point at any location; harmless (public data) but the name is user-controlled text shown on a shared Home dashboard (React-escaped; length-bounded).
