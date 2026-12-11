import type { CSSProperties, ReactNode } from "react";

import { getLocale, getTranslations } from "next-intl/server";

import { cx } from "@/components/ui/cx";
import type { WidgetConfigs } from "@/dashboard/widgets";
import { weatherKind } from "@/weather/codes";
import { readForecast, type Forecast } from "@/weather/data";

import { WeatherIcon } from "./weather-icon";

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
    // One line of weather: picture, temperature and words, then the place and credit, centred in
    // the card. Text wraps rather than being cut off, at any width.
    return (
      <div
        className="flex h-full w-full flex-col justify-center gap-1 text-fg"
        data-testid="weather-widget"
      >
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 pe-8">
          <WeatherIcon
            code={forecast.code}
            isDay={forecast.isDay}
            size="2.5rem"
            className="shrink-0"
          />
          <p
            className="flex flex-wrap items-baseline gap-x-2 [overflow-wrap:normal]"
            data-testid="weather-now"
          >
            <span className="text-title leading-none font-semibold text-accent-fg tabular-nums">
              {degrees(forecast.temperature)}
            </span>{" "}
            <span className="text-body text-fg-muted">{kind(forecast.code)}</span>
          </p>
        </div>
        <p className="text-helper font-medium text-fg-muted">{place.name}</p>
        <p className="text-[0.6875rem] text-fg-muted">{credit}</p>
      </div>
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

  // Today in detail: one accent panel that fills the card, its content centred.
  return (
    <div className="h-full w-full" data-scaled-outer data-testid="weather-widget">
      <div className="flex h-full min-h-0 flex-col justify-center gap-2 rounded-card bg-accent-subtle px-3 py-2 text-fg">
        <p className="pe-8 text-helper font-medium text-fg-muted">{place.name}</p>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
          <WeatherIcon
            code={forecast.code}
            isDay={forecast.isDay}
            size="3rem"
            className="shrink-0"
          />
          <p className="flex flex-col [overflow-wrap:normal]" data-testid="weather-now">
            <span className="text-[2rem] leading-none font-semibold text-accent-fg tabular-nums">
              {degrees(forecast.temperature)}
            </span>{" "}
            <span className="text-body text-fg-muted">{kind(forecast.code)}</span>
          </p>
        </div>
        <p className="text-helper text-fg-muted">{details}</p>
        <p className="text-[0.6875rem] text-fg-muted">{credit}</p>
      </div>
    </div>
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
        <p className="truncate pe-20 text-helper font-medium text-fg-muted">{place}</p>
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
              "flex min-w-0 flex-col items-center justify-center gap-0.5 rounded-card bg-accent-subtle px-1 py-1 text-center",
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
                  "text-body leading-none font-semibold text-accent-fg tabular-nums",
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
