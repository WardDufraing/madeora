import { getLocale, getTranslations } from "next-intl/server";

import type { WidgetConfigs } from "@/dashboard/widgets";
import { weatherKind } from "@/weather/codes";
import { readForecast } from "@/weather/data";

/**
 * The Weather widget: now and the next days for the chosen place. The forecast comes from
 * Open-Meteo through the server (shared, cached for a quarter of an hour); a failure says so in
 * words and never shows stale or made-up numbers. The wording of the weather is text, so colour
 * never carries it alone. Open-Meteo's data is CC BY 4.0, hence the credit line.
 */
export async function WeatherWidget({ config }: { readonly config: WidgetConfigs["weather"] }) {
  const t = await getTranslations("Dashboard");
  if (config.place === null) {
    return <p className="text-helper text-fg-muted">{t("weatherChoose")}</p>;
  }
  const { place, unit } = config;
  const locale = await getLocale();
  const forecast = await readForecast(place.latitude, place.longitude, unit);
  if (forecast === null) {
    return (
      <p className="text-helper text-fg-muted">{t("weatherUnavailable", { place: place.name })}</p>
    );
  }
  const degrees = (value: number) => t("weatherDegrees", { value: Math.round(value) });
  const weekday = new Intl.DateTimeFormat(locale, { weekday: "short", timeZone: "UTC" });
  const kind = (code: number) => t(`weatherKind.${weatherKind(code)}`);
  const [today, ...next] = forecast.days;
  return (
    <div className="flex flex-col gap-3" data-testid="weather-widget">
      <div>
        <p className="text-helper text-fg-muted">{place.name}</p>
        <p className="text-section-title font-semibold text-fg" data-testid="weather-now">
          {degrees(forecast.temperature)} · {kind(forecast.code)}
        </p>
        <p className="text-helper text-fg-muted">
          {t("weatherDetails", {
            feels: degrees(forecast.apparent),
            wind: Math.round(forecast.windKmh),
          })}
          {today
            ? ` · ${t("weatherHighLow", { high: degrees(today.high), low: degrees(today.low) })}`
            : ""}
          {today?.rainChance != null ? ` · ${t("weatherRain", { percent: today.rainChance })}` : ""}
        </p>
      </div>
      {next.length > 0 ? (
        <ul className="flex flex-col gap-1 text-body">
          {next.slice(0, 3).map((day) => (
            <li key={day.date} className="flex items-baseline justify-between gap-3">
              <span className="min-w-0 truncate">
                {weekday.format(new Date(`${day.date}T12:00:00Z`))} · {kind(day.code)}
              </span>
              <span className="shrink-0 text-fg-muted">
                {degrees(day.high)} / {degrees(day.low)}
              </span>
            </li>
          ))}
        </ul>
      ) : null}
      <p className="text-helper text-fg-muted">
        <a
          href="https://open-meteo.com/"
          target="_blank"
          rel="noopener noreferrer"
          className="underline"
        >
          {t("weatherCredit")}
        </a>
      </p>
    </div>
  );
}
