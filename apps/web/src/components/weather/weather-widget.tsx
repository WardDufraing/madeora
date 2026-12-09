import { getLocale, getTranslations } from "next-intl/server";

import { cx } from "@/components/ui/cx";
import type { WidgetConfigs } from "@/dashboard/widgets";
import { weatherKind } from "@/weather/codes";
import { readForecast } from "@/weather/data";

import { WeatherIcon, weatherTints } from "./weather-icon";

/** Days after today the week layout lists. */
const WEEK_DAYS = 6;

/**
 * The Weather widget: now and the next days for the chosen place, in the layout chosen in its
 * settings (compact: one line; today: today in detail; week: today and the days after). The
 * forecast comes from Open-Meteo through the server (shared, cached for a quarter of an hour); a
 * failure says so in words and never shows stale or made-up numbers. The condition is always
 * written out next to its picture and tint, so neither carries it alone. Open-Meteo's data is
 * CC BY 4.0, hence the small credit line. The card has no title row, so the menu sits at the end of
 * the first line, which keeps that space free.
 */
export async function WeatherWidget({ config }: { readonly config: WidgetConfigs["weather"] }) {
  const t = await getTranslations("Dashboard");
  if (config.place === null) {
    return <p className="pe-8 text-helper text-fg-muted">{t("weatherChoose")}</p>;
  }
  const { place, unit, layout } = config;
  const locale = await getLocale();
  const forecast = await readForecast(place.latitude, place.longitude, unit);
  if (forecast === null) {
    return (
      <p className="pe-8 text-helper text-fg-muted">
        {t("weatherUnavailable", { place: place.name })}
      </p>
    );
  }
  const degrees = (value: number) => t("weatherDegrees", { value: Math.round(value) });
  const weekday = new Intl.DateTimeFormat(locale, { weekday: "short", timeZone: "UTC" });
  const kind = (code: number) => t(`weatherKind.${weatherKind(code)}`);
  const [today, ...next] = forecast.days;
  const credit = (
    <a
      href="https://open-meteo.com/"
      target="_blank"
      rel="noopener noreferrer"
      className="underline"
    >
      {t("weatherCredit")}
    </a>
  );

  if (layout === "compact") {
    return (
      <div className="flex min-w-0 flex-col gap-0.5 pe-8" data-testid="weather-widget">
        <div className="flex min-w-0 items-center gap-2">
          <WeatherIcon code={forecast.code} isDay={forecast.isDay} size={28} className="shrink-0" />
          <p
            className="min-w-0 truncate text-section-title font-semibold text-fg"
            data-testid="weather-now"
          >
            <span>{degrees(forecast.temperature)}</span>{" "}
            <span className="text-body font-normal text-fg-muted">{kind(forecast.code)}</span>
          </p>
        </div>
        <p className="truncate text-helper text-fg-muted">
          {place.name} · {credit}
        </p>
      </div>
    );
  }

  const week = layout === "week";
  return (
    <div className="flex flex-col gap-3" data-testid="weather-widget">
      <div
        className={cx(
          "flex flex-col gap-2 rounded-card bg-gradient-to-br to-transparent p-3",
          weatherTints[weatherKind(forecast.code)].panel,
        )}
      >
        <p className="truncate pe-8 text-helper font-medium text-fg-muted">{place.name}</p>
        <div className="flex items-center gap-3">
          <WeatherIcon
            code={forecast.code}
            isDay={forecast.isDay}
            size={week ? 48 : 64}
            className="shrink-0"
          />
          <p className="flex min-w-0 flex-col" data-testid="weather-now">
            <span className="text-4xl leading-none font-semibold text-fg">
              {degrees(forecast.temperature)}
            </span>
            <span className="text-body text-fg-muted">{kind(forecast.code)}</span>
          </p>
        </div>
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
      {week && next.length > 0 ? (
        <ul className="flex flex-col divide-y divide-line text-body">
          {next.slice(0, WEEK_DAYS).map((day) => (
            <li key={day.date} className="flex items-center gap-3 py-1.5">
              <span className="w-10 shrink-0 text-fg-muted">
                {weekday.format(new Date(`${day.date}T12:00:00Z`))}
              </span>
              <WeatherIcon code={day.code} size={22} className="shrink-0" />
              <span className="min-w-0 flex-1 truncate">{kind(day.code)}</span>
              <span className="shrink-0 tabular-nums">
                {degrees(day.high)} <span className="text-fg-muted">/ {degrees(day.low)}</span>
              </span>
            </li>
          ))}
        </ul>
      ) : null}
      <p className="text-helper text-fg-muted">{credit}</p>
    </div>
  );
}
