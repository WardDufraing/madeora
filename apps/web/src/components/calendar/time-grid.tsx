import Link from "next/link";
import { getTranslations } from "next-intl/server";
import type { CSSProperties, ReactNode } from "react";

import { calendarHref } from "@/calendar/format";
import type { Occurrence } from "@/calendar/shapes";
import {
  daySpan,
  gridHours,
  zonedMinutes,
  placeSpans,
  type DaySpan,
  type PlacedSpan,
} from "@/calendar/time-grid";
import { cx } from "@/components/ui/cx";
import type { DateTimeFormats } from "@/invitations/format";
import { formatTime } from "@/preferences/regional";

import { AddOnDayButton } from "./calendar-client";

/** Height of one hour in the grid. */
const HOUR_REM = 3;

export interface TimeGridProps {
  /** One date for the day view, seven for the week view. */
  readonly dates: readonly string[];
  readonly today: string;
  readonly homeId: string | null;
  readonly hideWork: boolean;
  readonly canCreate: boolean;
  readonly timeZone: string;
  readonly formats: DateTimeFormats;
  /** Accessible name of the grid (the range shown). */
  readonly title: string;
  readonly dateText: (date: string) => string;
  /** A day's occurrences that have a time (all-day ones go to `allDay`). */
  readonly occurrences: (date: string) => readonly Occurrence[];
  /** The all-day row of a day: all-day events, vacation bands, tasks and chores. */
  readonly allDay: (date: string) => ReactNode[];
  /** One block, placed by `style` (position and size within the day column). */
  readonly block: (
    occurrence: Occurrence,
    date: string,
    style: CSSProperties,
    drag?: DragSpec,
  ) => ReactNode;
  /** Timed events may be dragged to another time or day (the server still checks each change). */
  readonly canMove?: boolean;
}

/** What a draggable block needs to know about its place in the grid. */
export interface DragSpec {
  readonly startMinute: number;
  readonly duration: number;
  readonly gridMinutes: number;
  readonly origin: number;
}

/** A single-day timed event in the grid's own timezone can be moved; anything else keeps its place. */
function dragSpecOf(
  occurrence: Occurrence,
  timeZone: string,
  gridMinutes: number,
  origin: number,
): DragSpec | undefined {
  if (
    occurrence.allDay ||
    !occurrence.startsAt ||
    !occurrence.endsAt ||
    occurrence.workPeriod ||
    occurrence.source !== "madeora" ||
    occurrence.kind === "shared" ||
    occurrence.from !== occurrence.to ||
    occurrence.timezone !== timeZone
  ) {
    return undefined;
  }
  const startMinute = zonedMinutes(occurrence.startsAt, timeZone);
  const duration = zonedMinutes(occurrence.endsAt, timeZone) - startMinute;
  return duration > 0 ? { startMinute, duration, gridMinutes, origin } : undefined;
}

interface Placed {
  readonly occurrence: Occurrence;
  readonly span: DaySpan;
}

const rem = (minutes: number) => `${String((minutes / 60) * HOUR_REM)}rem`;

/**
 * The week and day views as a time grid (UI/UX review: Agenda): one column per day with an
 * all-day row on top, hours down the side, and each timed event as a block placed by its start and
 * end. Overlapping events share the column's width; a work period is a quiet block behind them.
 * The grid is an overview of the same events the list shows, so assistive technology reads each
 * day as a heading with its events (the hour labels and lines are decoration, every block names
 * its own time). Phones keep the list.
 */
export async function TimeGrid(props: TimeGridProps) {
  const t = await getTranslations("Calendar");
  const { dates, today, homeId, hideWork, canCreate, timeZone, formats } = props;

  const columns = dates.map((date) => {
    const all = props.occurrences(date).flatMap((occurrence): Placed[] => {
      const span = daySpan(occurrence, date, timeZone);
      return span ? [{ occurrence, span }] : [];
    });
    const work = all.filter((entry) => entry.occurrence.workPeriod);
    // Chronological, so the reading and focus order match what is drawn.
    const events = all
      .filter((entry) => !entry.occurrence.workPeriod)
      .sort((a, b) => a.span.start - b.span.start || b.span.end - a.span.end);
    const placed: PlacedSpan[] = placeSpans(events.map((entry) => entry.span));
    return { date, work, events, placed };
  });
  const { startHour, endHour } = gridHours(
    columns.flatMap((c) => c.work.concat(c.events)).map((c) => c.span),
  );
  const hours = Array.from({ length: endHour - startHour }, (_, index) => startHour + index);
  const origin = startHour * 60;
  const gridMinutes = (endHour - startHour) * 60;
  const height = `${String((endHour - startHour) * HOUR_REM)}rem`;
  const template = {
    gridTemplateColumns: `3.5rem repeat(${String(dates.length)}, minmax(0, 1fr))`,
  } satisfies CSSProperties;
  const weekday = (date: string) =>
    new Intl.DateTimeFormat(formats.locale, { weekday: "short", timeZone: "UTC" }).format(
      new Date(`${date}T12:00:00Z`),
    );
  const hourLabel = (hour: number) =>
    formatTime(
      new Date(Date.UTC(2000, 0, 1, hour % 24)),
      "UTC",
      formats.timeFormat,
      formats.locale,
    );
  const accentBorder = (date: string) =>
    date === today
      ? "border-accent-edge bg-surface ring-1 ring-accent-edge forced-colors:border-[Highlight]"
      : "border-line bg-surface forced-colors:border-[CanvasText]";

  return (
    <div
      className="hidden overflow-x-auto sm:block"
      role="region"
      aria-label={t("gridLabel", { range: props.title })}
      data-testid="calendar-time-grid"
    >
      <div className={cx("min-w-[42rem]", dates.length === 1 && "min-w-0")}>
        {/* Day headings. */}
        <div className="grid gap-1" style={template}>
          <div aria-hidden />
          {columns.map(({ date }) => (
            <div key={date} className="flex items-center justify-between px-1 pb-1">
              <h3 className="m-0 text-body font-medium">
                <Link
                  href={calendarHref(homeId, "day", date, hideWork)}
                  aria-current={date === today ? "date" : undefined}
                  className={cx(
                    "inline-flex min-h-8 items-center gap-1.5 rounded-control px-2 text-body font-medium",
                    date === today ? "bg-accent text-on-accent" : "text-fg hover:bg-accent-subtle",
                  )}
                  data-testid="calendar-grid-day"
                  data-date={date}
                >
                  <span className="sr-only">{props.dateText(date)}</span>
                  <span aria-hidden className="text-helper">
                    {weekday(date)}
                  </span>
                  <span aria-hidden>{Number(date.slice(8, 10))}</span>
                </Link>
              </h3>
              {canCreate ? (
                <AddOnDayButton
                  homeId={homeId}
                  date={date}
                  label={t("addOnDay", { date: props.dateText(date) })}
                />
              ) : null}
            </div>
          ))}
        </div>

        {/* All-day row. */}
        <div className="grid gap-1" style={template}>
          <div className="pe-2 pt-1 text-end text-helper text-fg-muted">{t("allDay")}</div>
          {columns.map(({ date }) => {
            const entries = props.allDay(date);
            return (
              <div
                key={date}
                className={cx("min-h-9 rounded-card border p-1", accentBorder(date))}
                data-testid="calendar-allday-row"
                data-date={date}
              >
                {entries.length > 0 ? (
                  <ul
                    className="flex flex-col gap-0.5"
                    aria-label={`${props.dateText(date)}, ${t("allDay")}`}
                  >
                    {entries}
                  </ul>
                ) : null}
              </div>
            );
          })}
        </div>

        {/* Hours and blocks. */}
        <div className="mt-1 grid gap-1" style={template}>
          <div className="relative" style={{ height }} aria-hidden>
            {hours.map((hour) => (
              <span
                key={hour}
                className={cx(
                  "absolute end-2 text-helper text-fg-muted",
                  hour !== startHour && "-translate-y-1/2",
                )}
                style={{ top: rem((hour - startHour) * 60) }}
              >
                {hourLabel(hour)}
              </span>
            ))}
          </div>
          {columns.map(({ date, work, events, placed }) => (
            <div
              key={date}
              className={cx("relative overflow-hidden rounded-card border", accentBorder(date))}
              style={{ height }}
              data-testid="calendar-grid-column"
              data-date={date}
            >
              {hours.slice(1).map((hour) => (
                <div
                  key={hour}
                  aria-hidden
                  className="absolute inset-x-0 border-t border-line"
                  style={{ top: rem((hour - startHour) * 60) }}
                />
              ))}
              <ul className="absolute inset-0 m-0 list-none p-0" aria-label={props.dateText(date)}>
                {work.flatMap(({ occurrence, span }) => {
                  // Clipped to the shown hours: a night shift never stretches the grid.
                  const start = Math.max(span.start, origin);
                  const end = Math.min(span.end, endHour * 60);
                  return end > start
                    ? [
                        props.block(occurrence, date, {
                          top: rem(start - origin),
                          height: rem(end - start),
                          insetInlineStart: 0,
                          width: "100%",
                        }),
                      ]
                    : [];
                })}
                {events.map(({ occurrence, span }, index) => {
                  const slot = placed[index] ?? { column: 0, columns: 1 };
                  return props.block(
                    occurrence,
                    date,
                    {
                      top: rem(span.start - origin),
                      height: rem(span.end - span.start),
                      insetInlineStart: `${String((slot.column / slot.columns) * 100)}%`,
                      width: `${String(100 / slot.columns)}%`,
                    },
                    props.canMove
                      ? dragSpecOf(occurrence, timeZone, gridMinutes, origin)
                      : undefined,
                  );
                })}
              </ul>
            </div>
          ))}
        </div>
        {props.canMove ? (
          <p className="mt-2 text-helper text-fg-muted" data-testid="calendar-drag-hint">
            {t("dragHint")}
          </p>
        ) : null}
      </div>
    </div>
  );
}
