import type { CSSProperties, ReactNode } from "react";

import { getLocale, getTranslations } from "next-intl/server";

import { ScaledBox } from "@/components/dashboard/scaled-box";
import { cx } from "@/components/ui/cx";
import type { WidgetConfigs } from "@/dashboard/widgets";
import { weatherKind } from "@/weather/codes";
import { readForecast, type Forecast } from "@/weather/data";

import { WeatherIcon, weatherTints } from "./weather-icon";

/** Days after today the week layout lists. */
const WEEK_DAYS = 6;

/**
 * Width / height of the compact and today layouts. They keep this ratio at every size (text and pictures scale
 * with it), so it never needs a scrollbar.
 */
const weatherRatios = { compact: 1.8, today: 1.1 } as const;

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
  const [today] = forecast.days;
  const details = [
    t("weatherDetails", {
      feels: degrees(forecast.apparent),
      wind: Math.round(forecast.windKmh),
    }),
    today ? t("weatherHighLow", { high: degrees(today.high), low: degrees(today.low) }) : null,
    today?.rainChance != null ? t("weatherRain", { percent: today.rainChance }) : null,
  ]
    .filter((part) => part !== null)
    .join(" · ");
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

  if (layout === "week") {
    return (
      <WeekLayout
        place={place.name}
        forecast={forecast}
        degrees={degrees}
        kind={kind}
        weekday={weekday}
        highLow={(high, low) => t("weatherHighLow", { high: degrees(high), low: degrees(low) })}
        todayLabel={t("weatherToday")}
        details={details}
        credit={credit}
      />
    );
  }

  return (
    <ScaledBox ratio={weatherRatios.today} testId="weather-widget">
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
              size="22cqw"
              className="shrink-0"
            />
            <p className="flex min-w-0 flex-col" data-testid="weather-now">
              <span className="text-[14cqw] leading-none font-semibold text-fg">
                {degrees(forecast.temperature)}
              </span>
              <span className="truncate text-[max(0.6875rem,5.5cqw)] text-fg-muted">
                {kind(forecast.code)}
              </span>
            </p>
          </div>
          <p className="line-clamp-2 text-[max(0.6875rem,4.2cqw)] text-fg-muted">{details}</p>
        </div>
        <p className="shrink-0 text-[max(0.625rem,3cqw)] text-fg-muted">{credit}</p>
      </div>
    </ScaledBox>
  );
}

/**
 * The week layout, drawn from the raw forecast numbers (no embedded widget). Short and wide: every
 * day, today first, side by side in one row. Tall: today becomes a large block on top and the other
 * days sit in a row below it. Only CSS (container height) switches between the two; whichever copy
 * of a text is hidden is display:none, so assistive technology reads each thing once.
 */
function WeekLayout({
  place,
  forecast,
  degrees,
  kind,
  weekday,
  highLow,
  todayLabel,
  details,
  credit,
}: {
  readonly place: string;
  readonly forecast: Forecast;
  readonly degrees: (value: number) => string;
  readonly kind: (code: number) => string;
  readonly weekday: Intl.DateTimeFormat;
  readonly highLow: (high: number, low: number) => string;
  readonly todayLabel: string;
  readonly details: string;
  readonly credit: ReactNode;
}) {
  const [today, ...next] = forecast.days;
  const others = next.slice(0, WEEK_DAYS);
  const columns = others.length + 1;
  return (
    <div
      className="h-full w-full [container:weather/size]"
      data-scaled-outer
      data-testid="weather-widget"
    >
      <div
        className={cx("flex h-full min-h-0 flex-col gap-1.5 text-fg", "pt-1", "weather-tall:gap-3")}
        data-scaled-inner
      >
        <p className="truncate pe-8 text-helper font-medium text-fg-muted">{place}</p>
        <ul
          className={cx(
            "grid min-h-0 flex-1 gap-1.5 overflow-hidden [grid-template-columns:repeat(var(--weather-columns),minmax(0,1fr))]",
            "weather-tall:grid-rows-[minmax(0,1fr)_auto] weather-tall:gap-3 weather-tall:[grid-template-columns:repeat(var(--weather-others),minmax(0,1fr))]",
          )}
          style={
            {
              "--weather-columns": String(columns),
              "--weather-others": String(Math.max(others.length, 1)),
            } as CSSProperties
          }
          data-testid="weather-days"
        >
          <li
            className={cx(
              "flex min-w-0 flex-col items-center justify-center gap-0.5 rounded-card bg-gradient-to-br to-transparent px-1 py-1 text-center",
              weatherTints[weatherKind(forecast.code)].panel,
              "weather-tall:col-span-full weather-tall:flex-row weather-tall:justify-start weather-tall:gap-4 weather-tall:overflow-hidden weather-tall:px-4 weather-tall:text-start",
            )}
            data-testid="weather-today"
          >
            <WeatherIcon
              code={forecast.code}
              isDay={forecast.isDay}
              size="2rem"
              className={cx("shrink-0", "weather-tall:hidden")}
            />
            <WeatherIcon
              code={forecast.code}
              isDay={forecast.isDay}
              size="3.75rem"
              className={cx("hidden shrink-0", "weather-tall:block")}
            />
            <span className="text-helper font-medium text-fg-muted">{todayLabel}</span>
            <p
              className={cx("flex shrink-0 flex-col items-center", "weather-tall:items-start")}
              data-testid="weather-now"
            >
              <span
                className={cx(
                  "text-body leading-none font-semibold tabular-nums",
                  "weather-tall:text-[2.75rem]",
                )}
              >
                {degrees(forecast.temperature)}
              </span>
              <span className={cx("hidden text-body text-fg-muted", "weather-tall:inline")}>
                {kind(forecast.code)}
              </span>
            </p>
            <span className={cx("sr-only", "weather-tall:hidden")}>{kind(forecast.code)}</span>
            <p
              className={cx(
                "hidden min-w-0 flex-1 text-helper text-fg-muted",
                "weather-tall:line-clamp-3 weather-tall:block",
              )}
            >
              {details}
            </p>
            {today ? (
              <span
                className={cx(
                  "flex items-center gap-1 text-helper tabular-nums",
                  "weather-tall:hidden",
                )}
              >
                <span className="font-medium">{degrees(today.high)}</span>
                <span className="text-fg-muted">{degrees(today.low)}</span>
              </span>
            ) : null}
          </li>
          {others.map((day) => (
            <li
              key={day.date}
              className="flex min-w-0 flex-col items-center justify-center gap-0.5 rounded-card px-1 py-1 text-center"
            >
              <span className="text-helper text-fg-muted">
                {weekday.format(new Date(`${day.date}T12:00:00Z`))}
              </span>
              <WeatherIcon code={day.code} size="2rem" className="shrink-0" />
              <span className="sr-only">{kind(day.code)}</span>
              <span className="sr-only">{highLow(day.high, day.low)}</span>
              <span aria-hidden="true" className="text-helper font-medium tabular-nums">
                {degrees(day.high)}
              </span>
              <span aria-hidden="true" className="text-helper text-fg-muted tabular-nums">
                {degrees(day.low)}
              </span>
            </li>
          ))}
        </ul>
        <p className="shrink-0 text-[0.625rem] text-fg-muted">{credit}</p>
      </div>
    </div>
  );
}
