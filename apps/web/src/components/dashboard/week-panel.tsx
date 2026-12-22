import { getTranslations } from "next-intl/server";
import Link from "next/link";

import { readCalendar } from "@/calendar/data";
import { occurrencePath } from "@/calendar/format";
import { listChoreSchedule } from "@/chores/data";
import { choresPath } from "@/chores/format";
import { ErrorState } from "@/components/ui/states";
import { choreItems, eventItems, taskItems, weekDates, type DayItem } from "@/dashboard/day-items";
import { getDateTimeFormats } from "@/invitations/server";
import { formatTime, isoDate } from "@/preferences/regional";
import { getEffectiveTimeZone, getRegionalFormats } from "@/preferences/server";
import { addDays, defaultCalendarQuery, startOfWeek } from "@/tasks/calendar";
import { listTaskCalendar } from "@/tasks/data";
import { tasksPath } from "@/tasks/format";

import { WeekBoard, type WeekDay } from "./week-board";

const navLink =
  "inline-flex min-h-10 items-center rounded-control border border-border px-3 text-body text-fg hover:bg-accent-subtle";

/**
 * The Week tab: seven days of the context's events, tasks and chores, read with the viewer's own
 * session in the context's timezone (the Home's, or the person's for Personal). `date` is any
 * day of the week to show (`?date=`); anything else shows the current week.
 */
export async function WeekPanel({
  home,
  basePath,
  date,
}: {
  readonly home: { readonly id: string; readonly timeZone: string } | null;
  readonly basePath: string;
  readonly date: string | undefined;
}) {
  const homeId = home?.id ?? null;
  const [t, formats, regional, personalZone] = await Promise.all([
    getTranslations("DashboardWeek"),
    getDateTimeFormats(),
    getRegionalFormats(),
    getEffectiveTimeZone(),
  ]);
  const timeZone = home ? home.timeZone : personalZone.timeZone;
  const today = isoDate(new Date(), timeZone);
  const requested =
    date &&
    /^\d{4}-\d{2}-\d{2}$/.test(date) &&
    isoDate(new Date(`${date}T12:00:00Z`), "UTC") === date
      ? date
      : today;
  const first = startOfWeek(requested, regional.effective.weekStart);
  const last = addDays(first, 6);

  const calendar = await readCalendar(homeId, first, last);
  if (calendar.status !== "ok") {
    return <ErrorState title={t("loadFailedTitle")} description={t("loadFailed")} />;
  }
  const [tasks, chores] = await Promise.all([
    calendar.value.showTasks
      ? listTaskCalendar(homeId, { from: first, to: last }, defaultCalendarQuery)
      : null,
    homeId && calendar.value.showChores ? listChoreSchedule(homeId, first, last) : null,
  ]);
  if (tasks?.status === "not-found" || (tasks && tasks.status !== "ok")) {
    return <ErrorState title={t("loadFailedTitle")} description={t("loadFailed")} />;
  }
  if (chores && chores.status !== "ok") {
    return <ErrorState title={t("loadFailedTitle")} description={t("loadFailed")} />;
  }

  const items: DayItem[] = [
    ...eventItems(calendar.value.occurrences, first, last, timeZone, (occurrence) =>
      occurrencePath(homeId, occurrence),
    ),
    ...(tasks?.status === "ok"
      ? taskItems(tasks.value.entries, (id) => `${tasksPath(homeId)}/${id}`)
      : []),
    ...(homeId && chores?.status === "ok"
      ? choreItems(chores.value.items, chores.value.canManage, choresPath(homeId))
      : []),
  ].filter((item) => item.date >= first && item.date <= last);

  const times: Record<string, string> = {};
  for (const item of items) {
    if (item.startMinutes === null) continue;
    times[item.key] = formatTime(
      new Date(Date.UTC(2000, 0, 1, Math.floor(item.startMinutes / 60), item.startMinutes % 60)),
      "UTC",
      formats.timeFormat,
      formats.locale,
    );
  }

  const short = new Intl.DateTimeFormat(formats.locale, {
    weekday: "short",
    day: "numeric",
    timeZone: "UTC",
  });
  const long = new Intl.DateTimeFormat(formats.locale, {
    weekday: "long",
    day: "numeric",
    month: "long",
    timeZone: "UTC",
  });
  const noon = (day: string) => new Date(`${day}T12:00:00Z`);
  const days: WeekDay[] = weekDates(first).map((day) => ({
    date: day,
    label: short.format(noon(day)),
    longLabel: long.format(noon(day)),
    today: day === today,
  }));
  const range = `${long.format(noon(first))} – ${long.format(noon(last))}`;
  const joiner = basePath.includes("?") ? "&" : "?";
  const href = (week: string | null) =>
    week === null || week === startOfWeek(today, regional.effective.weekStart)
      ? `${basePath}${joiner}view=week`
      : `${basePath}${joiner}view=week&date=${week}`;

  return (
    <section aria-label={t("label")} className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="m-0 text-body font-medium" data-testid="week-range">
          {range}
        </h2>
        <div className="flex flex-wrap gap-2">
          <Link href={href(addDays(first, -7))} className={navLink} data-testid="week-previous">
            {t("previous")}
          </Link>
          <Link href={href(null)} className={navLink} data-testid="week-current">
            {t("thisWeek")}
          </Link>
          <Link href={href(addDays(first, 7))} className={navLink} data-testid="week-next">
            {t("next")}
          </Link>
        </div>
      </div>
      <WeekBoard days={days} items={items} times={times} homeId={homeId} />
    </section>
  );
}
