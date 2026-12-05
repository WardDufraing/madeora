/** What the weather looks like, grouped from Open-Meteo's WMO weather codes. */
export const weatherKinds = [
  "clear",
  "partlyCloudy",
  "cloudy",
  "fog",
  "drizzle",
  "rain",
  "snowfall",
  "showers",
  "thunderstorm",
  "unknown",
] as const;
export type WeatherKind = (typeof weatherKinds)[number];

/** WMO weather interpretation codes (WW), as the forecast API returns them. */
export function weatherKind(code: number): WeatherKind {
  if (code === 0) return "clear";
  if (code === 1 || code === 2) return "partlyCloudy";
  if (code === 3) return "cloudy";
  if (code === 45 || code === 48) return "fog";
  if (code >= 51 && code <= 57) return "drizzle";
  if ((code >= 61 && code <= 67) || code === 80 || code === 81) return "rain";
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return "snowfall";
  if (code === 82) return "showers";
  if (code >= 95 && code <= 99) return "thunderstorm";
  return "unknown";
}
