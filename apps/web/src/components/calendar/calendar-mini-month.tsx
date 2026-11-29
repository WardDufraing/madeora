import Link from "next/link";

import { cx } from "@/components/ui/cx";

export interface MiniMonthProps {
  /** The weeks of the window, each a row of ISO dates. */
  readonly weeks: readonly (readonly string[])[];
  /** Whether a date belongs to the month being shown (others are dimmed). */
  readonly inRange: (date: string) => boolean;
  readonly today: string;
  /** How many items a date holds; only dates the list below also shows (they get a link). */
  readonly counts: ReadonlyMap<string, number>;
  readonly weekdays: readonly string[];
  readonly weekdaysLong: readonly string[];
  readonly label: string;
  /** Spoken part of a day's link: "3 items". Translated by the caller. */
  readonly countText: (count: number) => string;
  /** A day in full for assistive technology ("29/11/2026"). */
  readonly dateText: (date: string) => string;
  /** Spoken on today's cell ("today"). */
  readonly todayText: string;
  /** The day's number as spoken and shown ("29"). */
  readonly dayLabel: (date: string) => string;
}

/** The anchor the list below the grid gives each day it lists. */
export function calendarDayAnchor(date: string): string {
  return `calendar-day-${date}`;
}

/**
 * A compact month for phones (calendar redesign): a day shows its number and up to three dots, a
 * day with something in it jumps to that day in the list below, and today carries a ring. It is
 * plain links, so it works without JavaScript; the wide grid takes over from the `sm` breakpoint.
 */
export function CalendarMiniMonth({
  weeks,
  inRange,
  today,
  counts,
  weekdays,
  weekdaysLong,
  label,
  countText,
  dateText,
  todayText,
  dayLabel,
}: MiniMonthProps) {
  return (
    <table className="w-full table-fixed border-separate border-spacing-0 sm:hidden">
      <caption className="sr-only">{label}</caption>
      <thead>
        <tr>
          {weekdays.map((day, index) => (
            <th
              key={day}
              scope="col"
              className="pb-1 text-center text-helper font-medium text-fg-muted"
            >
              <abbr title={weekdaysLong[index]} className="no-underline">
                {day}
              </abbr>
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {weeks.map((week) => (
          <tr key={week[0]}>
            {week.map((date) => {
              const count = counts.get(date) ?? 0;
              const isToday = date === today;
              const body = (
                <>
                  <span aria-hidden="true" className="text-body leading-none">
                    {dayLabel(date)}
                  </span>
                  <span aria-hidden="true" className="flex h-1.5 items-center gap-0.5">
                    {Array.from({ length: Math.min(count, 3) }, (_, index) => (
                      <span key={index} className="size-1.5 rounded-full bg-accent" />
                    ))}
                  </span>
                  {count > 0 || isToday ? (
                    <span className="sr-only">
                      {dateText(date)}
                      {isToday ? `, ${todayText}` : ""}
                      {count > 0 ? `, ${countText(count)}` : ""}
                    </span>
                  ) : null}
                </>
              );
              const box = cx(
                "mx-auto flex h-11 w-full flex-col items-center justify-center gap-1 rounded-control",
                inRange(date) ? "text-fg" : "text-fg-muted",
                isToday
                  ? "border-2 border-accent-edge font-semibold"
                  : "border-2 border-transparent",
              );
              return (
                <td key={date} className="p-px text-center">
                  {count > 0 ? (
                    <Link
                      href={`#${calendarDayAnchor(date)}`}
                      aria-current={isToday ? "date" : undefined}
                      className={cx(box, "bg-accent-subtle hover:bg-accent-subtle")}
                      data-testid="calendar-mini-day"
                      data-date={date}
                    >
                      {body}
                    </Link>
                  ) : (
                    <span
                      aria-current={isToday ? "date" : undefined}
                      className={box}
                      data-testid="calendar-mini-day"
                      data-date={date}
                    >
                      {body}
                    </span>
                  )}
                </td>
              );
            })}
          </tr>
        ))}
      </tbody>
    </table>
  );
}
