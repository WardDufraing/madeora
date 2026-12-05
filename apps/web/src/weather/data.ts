import "server-only";

import { z } from "zod";

/**
 * Weather from Open-Meteo (https://open-meteo.com, free for non-commercial use, data CC BY 4.0;
 * see docs/provider-cost-register.md). Only fixed Open-Meteo hosts are called, with numbers the
 * server validated itself, so a widget setting can never choose where the server connects. No
 * account, key or personal data is sent: just rounded coordinates.
 */
const FORECAST_URL = "https://api.open-meteo.com/v1/forecast";
const GEOCODING_URL = "https://geocoding-api.open-meteo.com/v1/search";

// Short: the forecast is fetched while the dashboard renders, so a slow service must not hold it.
const TIMEOUT_MS = 2500;
// The forecast changes slowly and Open-Meteo's free limits are per IP (shared on Vercel): one
// answer per place is shared by everyone for a quarter of an hour.
const FORECAST_REVALIDATE_SECONDS = 900;
const PLACE_REVALIDATE_SECONDS = 86_400;

export interface Place {
  readonly name: string;
  readonly latitude: number;
  readonly longitude: number;
}

export interface Forecast {
  readonly temperature: number;
  readonly apparent: number;
  readonly code: number;
  readonly isDay: boolean;
  readonly windKmh: number;
  readonly days: readonly {
    readonly date: string;
    readonly code: number;
    readonly high: number;
    readonly low: number;
    readonly rainChance: number | null;
  }[];
}

const forecastSchema = z.object({
  current: z.object({
    temperature_2m: z.number(),
    apparent_temperature: z.number(),
    weather_code: z.number(),
    is_day: z.number(),
    wind_speed_10m: z.number(),
  }),
  daily: z.object({
    time: z.array(z.iso.date()),
    weather_code: z.array(z.number()),
    temperature_2m_max: z.array(z.number()),
    temperature_2m_min: z.array(z.number()),
    precipitation_probability_max: z.array(z.number().nullable()),
  }),
});

/** Coordinates to two decimals (about a kilometre): the place of a city, never of a house. */
export function roundCoordinate(value: number): number {
  return Math.round(value * 100) / 100;
}

/** The forecast for a place in Celsius, or `null` when the service does not answer properly. */
export async function readForecast(
  latitude: number,
  longitude: number,
  unit: "celsius" | "fahrenheit",
): Promise<Forecast | null> {
  const query = new URLSearchParams({
    latitude: String(roundCoordinate(latitude)),
    longitude: String(roundCoordinate(longitude)),
    current: "temperature_2m,apparent_temperature,weather_code,is_day,wind_speed_10m",
    daily: "weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max",
    forecast_days: "4",
    timezone: "auto",
    temperature_unit: unit,
    wind_speed_unit: "kmh",
  });
  try {
    const response = await fetch(`${FORECAST_URL}?${query.toString()}`, {
      next: { revalidate: FORECAST_REVALIDATE_SECONDS },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!response.ok) return null;
    const parsed = forecastSchema.safeParse(await response.json());
    if (!parsed.success) return null;
    const { current, daily } = parsed.data;
    const days = daily.time.flatMap((date, index) => {
      const code = daily.weather_code[index];
      const high = daily.temperature_2m_max[index];
      const low = daily.temperature_2m_min[index];
      if (code === undefined || high === undefined || low === undefined) return [];
      return [
        { date, code, high, low, rainChance: daily.precipitation_probability_max[index] ?? null },
      ];
    });
    return {
      temperature: current.temperature_2m,
      apparent: current.apparent_temperature,
      code: current.weather_code,
      isDay: current.is_day === 1,
      windKmh: current.wind_speed_10m,
      days,
    };
  } catch {
    return null;
  }
}

const placesSchema = z.object({
  results: z
    .array(
      z.object({
        name: z.string(),
        latitude: z.number(),
        longitude: z.number(),
        admin1: z.string().optional(),
        country: z.string().optional(),
      }),
    )
    .optional(),
});

/** Places matching a name, for choosing a widget's location; empty when the service is down. */
export async function searchPlaces(name: string, language: string): Promise<readonly Place[]> {
  const query = new URLSearchParams({ name, count: "5", language, format: "json" });
  try {
    const response = await fetch(`${GEOCODING_URL}?${query.toString()}`, {
      next: { revalidate: PLACE_REVALIDATE_SECONDS },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!response.ok) return [];
    const parsed = placesSchema.safeParse(await response.json());
    if (!parsed.success) return [];
    return (parsed.data.results ?? []).map((place) => ({
      name: [place.name, place.admin1, place.country].filter(Boolean).join(", ").slice(0, 80),
      latitude: roundCoordinate(place.latitude),
      longitude: roundCoordinate(place.longitude),
    }));
  } catch {
    return [];
  }
}
