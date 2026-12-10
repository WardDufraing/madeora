import { getLocale, getTranslations } from "next-intl/server";

import { ScaledBox } from "@/components/dashboard/scaled-box";
import { cx } from "@/components/ui/cx";
import type { WidgetConfigs } from "@/dashboard/widgets";
import { weatherKind } from "@/weather/codes";
import { readForecast } from "@/weather/data";

import { WeatherIcon, weatherTints } from "./weather-icon";

/** Days after today the week layout lists. */
const WEEK_DAYS = 6;

/**
 * Width / height of each layout. The widget keeps this ratio at every size (text and pictures scale
 * with it), so it never needs a scrollbar.
 */
const weatherRatios = { compact: 1.8, today: 1.1, week: 1.2 } as const;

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
      <ScaledBox ratio={weatherRatios.compact} testId="weather-widget">
        <div className="flex h-full flex-col justify-center gap-[2cqw] pe-[max(2rem,9cqw)]">
          <div className="flex min-w-0 items-center gap-[3cqw]">
            <WeatherIcon
              code={forecast.code}
              isDay={forecast.isDay}
              size="14cqw"
              className="shrink-0"
            />
            <p
              className="min-w-0 truncate text-[max(0.6875rem,7cqw)] leading-tight font-semibold text-fg"
              data-testid="weather-now"
            >
              <span>{degrees(forecast.temperature)}</span>{" "}
              <span className="text-[max(0.6875rem,4.5cqw)] font-normal text-fg-muted">
                {kind(forecast.code)}
              </span>
            </p>
          </div>
          <p className="truncate text-[max(0.6875rem,3.6cqw)] text-fg-muted">
            {place.name} · {credit}
          </p>
        </div>
      </ScaledBox>
    );
  }

  const week = layout === "week";
  return (
    <ScaledBox ratio={week ? weatherRatios.week : weatherRatios.today} testId="weather-widget">
      <div className="flex h-full flex-col gap-[2.5cqw]">
        <div
          className={cx(
            "flex min-h-0 flex-1 flex-col justify-center gap-[1.5cqw] rounded-card bg-gradient-to-br to-transparent p-[3cqw]",
            weatherTints[weatherKind(forecast.code)].panel,
          )}
        >
          <p className="truncate pe-[max(2rem,9cqw)] text-[max(0.6875rem,3.6cqw)] font-medium text-fg-muted">
            {place.name}
          </p>
          <div className="flex items-center gap-[3cqw]">
            <WeatherIcon
              code={forecast.code}
              isDay={forecast.isDay}
              size={week ? "14cqw" : "22cqw"}
              className="shrink-0"
            />
            <p className="flex min-w-0 flex-col" data-testid="weather-now">
              <span
                className={cx(
                  "leading-none font-semibold text-fg",
                  week ? "text-[10cqw]" : "text-[14cqw]",
                )}
              >
                {degrees(forecast.temperature)}
              </span>
              <span
                className={cx(
                  "truncate text-fg-muted",
                  week ? "text-[max(0.6875rem,4.2cqw)]" : "text-[max(0.6875rem,5.5cqw)]",
                )}
              >
                {kind(forecast.code)}
              </span>
            </p>
          </div>
          <p
            className={cx(
              "line-clamp-2 text-fg-muted",
              week ? "text-[max(0.6875rem,3.4cqw)]" : "text-[max(0.6875rem,4.2cqw)]",
            )}
          >
            {t("weatherDetails", {
              feels: degrees(forecast.apparent),
              wind: Math.round(forecast.windKmh),
            })}
            {today
              ? ` · ${t("weatherHighLow", { high: degrees(today.high), low: degrees(today.low) })}`
              : ""}
            {today?.rainChance != null
              ? ` · ${t("weatherRain", { percent: today.rainChance })}`
              : ""}
          </p>
        </div>
        {week && next.length > 0 ? (
          // All the coming days side by side, one icon each.
          <ul
            className="grid shrink-0 gap-[1cqw] text-center"
            style={{
              gridTemplateColumns: `repeat(${String(Math.min(next.length, WEEK_DAYS))}, 1fr)`,
            }}
            data-testid="weather-days"
          >
            {next.slice(0, WEEK_DAYS).map((day) => (
              <li key={day.date} className="flex min-w-0 flex-col items-center gap-[0.5cqw]">
                <span className="text-[max(0.6875rem,3.6cqw)] text-fg-muted">
                  {weekday.format(new Date(`${day.date}T12:00:00Z`))}
                </span>
                <WeatherIcon code={day.code} size="9cqw" className="shrink-0" />
                <span className="sr-only">{kind(day.code)}</span>
                <span className="text-[max(0.6875rem,3.8cqw)] font-medium tabular-nums">
                  {degrees(day.high)}
                </span>
                <span className="text-[max(0.6875rem,3.4cqw)] text-fg-muted tabular-nums">
                  {degrees(day.low)}
                </span>
              </li>
            ))}
          </ul>
        ) : null}
        <p className="shrink-0 text-[max(0.625rem,3cqw)] text-fg-muted">{credit}</p>
      </div>
    </ScaledBox>
  );
}
