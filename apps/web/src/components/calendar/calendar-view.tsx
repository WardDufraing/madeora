import { getTranslations } from "next-intl/server";
import Link from "next/link";
import type { CSSProperties, ReactNode } from "react";

import { readCalendar } from "@/calendar/data";
import {
  bannerSpan,
  calendarHref,
  calendarViewWindow,
  occurrencePath,
  occurrencesByDate,
  occurrenceTimes,
  type CalendarViewWindow,
} from "@/calendar/format";
import { calendarPageQuerySchema, calendarViews, type CalendarView } from "@/calendar/schema";
import type { Occurrence, VacationBanner } from "@/calendar/shapes";
import { GoogleWarnings } from "@/components/google-calendar/google-warnings";
import { PageHeader } from "@/components/shell/page-header";
import { settingsPath as googleSettingsPath } from "@/google-calendar/schema";
import { cx } from "@/components/ui/cx";
import { ErrorState } from "@/components/ui/states";
import type { DateTimeFormats } from "@/invitations/format";
import { getDateTimeFormats } from "@/invitations/server";
import { itemStates, choreStateKey } from "@/chores/calendar";
import { listChoreSchedule } from "@/chores/data";
import { choresPath } from "@/chores/format";
import { getHomeDirectory } from "@/members/directory";
import { isoDate, weekdayNames } from "@/preferences/regional";
import { getEffectiveTimeZone, getRegionalFormats } from "@/preferences/server";
import { defaultCalendarQuery, inMonth } from "@/tasks/calendar";
import { listTaskCalendar } from "@/tasks/data";
import { defaultTaskQuery, taskQueryString } from "@/tasks/filters";
import { formatTaskDate, tasksPath } from "@/tasks/format";

import { AddOnDayButton, CalendarClient, NewEventButton } from "./calendar-client";
import { CalendarMiniMonth, calendarDayAnchor } from "./calendar-mini-month";
import { CalendarToggles } from "./calendar-toggles";
import { calendarCreateData } from "./event-pages";
import { EventPreview } from "./event-preview";
import { DraggableBlock } from "./draggable-block";
import { TimeGrid, type DragSpec } from "./time-grid";

export interface CalendarViewProps {
  /** `null`: the Personal space. */
  readonly home: { readonly id: string; readonly name: string; readonly timeZone: string } | null;
  readonly searchParams: Readonly<Record<string, string | string[] | undefined>>;
}

/** How many events a month cell lists before "+N more" (the day view shows them all). */
const MONTH_CELL_ENTRIES = 3;

/** Previous / Today / Next: compact so they fit beside the view switch on a phone. */
const navClass = "link-action !min-h-9 !min-w-9 !px-2 text-helper sm:!px-4 sm:text-body";

/** Names of a Home's members by membership id, for "Shared by". */
export type MemberNames = ReadonlyMap<string, string | null>;

/** A task or chore shown over the calendar: a view of its own record, never an event. */
interface OverlayEntry {
  readonly key: string;
  readonly kind: "task" | "chore";
  readonly title: string;
  readonly href: string | null;
  /** State in words (never colour alone): starts, done, overdue, planned, repeats… */
  readonly notes: readonly string[];
}

/**
 * The main calendar (S32; MOD §4.2): a month, week, day or agenda of the context's events, in the
 * context's timezone (the Home's, or the person's own for Personal). The Personal calendar shows the
 * person's own events only; a Home's shows its events and personal events shared with it, never a
 * "busy" block for anything else. Everything is read with the viewer's session, and the address
 * holds the whole view, so it works without JavaScript. Small screens get the agenda list.
 */
export async function CalendarView({ home, searchParams }: CalendarViewProps) {
  const homeId = home?.id ?? null;
  const query = calendarPageQuerySchema.parse({
    view: typeof searchParams.view === "string" ? searchParams.view : undefined,
    date: typeof searchParams.date === "string" ? searchParams.date : undefined,
  });
  // UX3b: work periods (personal only) can be hidden from the address, so a view stays shareable.
  const hideWork = searchParams.work === "0";
  const [t, tVacations, tTasks, tChores, formats, regional, directory, personalZone] =
    await Promise.all([
      getTranslations("Calendar"),
      getTranslations("Vacations"),
      getTranslations("TaskCalendar"),
      getTranslations("Chores"),
      getDateTimeFormats(),
      getRegionalFormats(),
      homeId ? getHomeDirectory(homeId) : Promise.resolve(null),
      getEffectiveTimeZone(),
    ]);
  // Today in the context's timezone: the same zone the database shows the calendar in.
  const today = isoDate(new Date(), home ? home.timeZone : personalZone.timeZone);
  const window = calendarViewWindow(query.view, query.date ?? today, regional.effective.weekStart);
  const calendar = await readCalendar(homeId, window.from, window.to);
  if (calendar.status !== "ok" || (directory && directory.status !== "ok")) {
    return <ErrorState title={t("loadFailedTitle")} description={t("loadFailed")} />;
  }
  const value = calendar.value;
  const create = value.canCreate ? await calendarCreateData(home) : null;
  const names: MemberNames = new Map(
    directory?.status === "ok"
      ? directory.members.map((member) => [member.membershipId, member.name])
      : [],
  );
  // The overlays read the same records as Tasks and Chores, with the viewer's session.
  const [tasks, chores] = await Promise.all([
    value.showTasks ? listTaskCalendar(homeId, window, defaultCalendarQuery) : null,
    homeId && value.showChores ? listChoreSchedule(homeId, window.from, window.to) : null,
  ]);
  const overlays = new Map<string, OverlayEntry[]>();
  const addOverlay = (date: string, entry: OverlayEntry) => {
    if (date < window.from || date > window.to) return;
    overlays.set(date, [...(overlays.get(date) ?? []), entry]);
  };
  if (tasks?.status === "ok") {
    tasks.value.entries.forEach((entry, index) => {
      const notes: string[] = [];
      if (entry.kind === "planned") notes.push(tTasks("markerPlanned"));
      else {
        if (entry.role === "start") notes.push(tTasks("markerStarts"));
        if (entry.completed) notes.push(tTasks("markerDone"));
        else if (entry.overdue && entry.role === "due") notes.push(tTasks("markerOverdue"));
      }
      if (entry.recurring) notes.push(tTasks("markerRepeats"));
      addOverlay(entry.date, {
        key: `task:${entry.taskId ?? "planned"}:${entry.date}:${entry.role}:${String(index)}`,
        kind: "task",
        title: entry.title,
        href: entry.taskId ? `${tasksPath(homeId)}/${entry.taskId}` : null,
        notes,
      });
    });
  }
  if (homeId && chores?.status === "ok") {
    chores.value.items.forEach((item, index) => {
      addOverlay(item.date, {
        key: `chore:${item.id ?? item.choreId}:${item.date}:${String(index)}`,
        kind: "chore",
        title: item.title,
        // A date a recurring chore has not reached yet has no occurrence to open.
        href: item.id ? `${choresPath(homeId)}/${item.id}` : null,
        notes: itemStates(item).map((state) => tChores(choreStateKey[state])),
      });
    });
  }
  const undatedHref = `${tasksPath(homeId)}?${taskQueryString({
    ...defaultTaskQuery,
    when: "undated",
    hideFuture: "0",
    sort: "due",
    offset: 0,
  })}`;
  const hasWork = value.occurrences.some((occurrence) => occurrence.workPeriod);
  const shownOccurrences = hideWork
    ? value.occurrences.filter((occurrence) => !occurrence.workPeriod)
    : value.occurrences;
  const byDate = occurrencesByDate(shownOccurrences, window.from, window.to);
  const banners = value.showVacations ? value.vacations : [];
  const dateText = (date: string) => formatTaskDate(date, formats);
  const title = windowTitle(window, formats, t, dateText);
  const href = (view: CalendarView, date?: string) => calendarHref(homeId, view, date, hideWork);
  const viewLabel = {
    month: t("viewMonth"),
    week: t("viewWeek"),
    day: t("viewDay"),
    agenda: t("viewAgenda"),
  } as const satisfies Record<CalendarView, string>;
  const listDays = window.weeks
    .flat()
    .filter(
      (date) =>
        (window.view !== "month" || inMonth(date, window.anchor)) &&
        (byDate.has(date) || overlays.has(date) || bannersOn(banners, date).length > 0),
    );
  const item = (occurrence: Occurrence, date: string, compact: boolean) => (
    <OccurrenceItem
      compact={compact}
      key={`${occurrence.eventId}:${occurrence.on ?? ""}`}
      occurrence={occurrence}
      date={date}
      homeId={homeId}
      timeZone={value.timezone}
      formats={formats}
      names={names}
    />
  );
  const overlayLabel = { task: t("overlayTask"), chore: t("overlayChore") } as const;
  const entriesOn = (date: string, workFirst = true, compact = false): ReactNode[] => [
    // Work periods are the quiet background of the day: first in lists, last in a month cell,
    // so they never push real events into "+N more".
    ...[...(byDate.get(date) ?? [])]
      .sort((a, b) => (Number(b.workPeriod) - Number(a.workPeriod)) * (workFirst ? 1 : -1))
      .map((occurrence) => item(occurrence, date, compact)),
    ...(overlays.get(date) ?? []).map((entry) => (
      <OverlayItem
        key={entry.key}
        entry={entry}
        label={overlayLabel[entry.kind]}
        compact={compact}
      />
    )),
  ];
  const bannerLabel = (banner: VacationBanner) => banner.name ?? tVacations("genericName");
  // The time grid (week and day): an occurrence with a start and end goes in a day's column,
  // everything else (all-day events, vacations, tasks, chores) in its all-day row.
  const isTimed = (occurrence: Occurrence) =>
    !occurrence.allDay && occurrence.startsAt !== null && occurrence.endsAt !== null;
  const timedOn = (date: string) => (byDate.get(date) ?? []).filter(isTimed);
  const allDayOn = (date: string): ReactNode[] => [
    ...bannersOn(banners, date).map((banner) => (
      <li key={`banner:${banner.id}`}>
        <BannerLink homeId={homeId} banner={banner}>
          {t("vacationBanner", { name: bannerLabel(banner) })}
        </BannerLink>
      </li>
    )),
    ...(byDate.get(date) ?? [])
      .filter((occurrence) => !isTimed(occurrence))
      .map((occurrence) => (
        <OccurrenceItem
          compact
          testId="calendar-allday-event"
          key={`${occurrence.eventId}:${occurrence.on ?? ""}`}
          occurrence={occurrence}
          date={date}
          homeId={homeId}
          timeZone={value.timezone}
          formats={formats}
          names={names}
        />
      )),
    ...(overlays.get(date) ?? []).map((entry) => (
      <OverlayItem key={entry.key} entry={entry} label={overlayLabel[entry.kind]} compact />
    )),
  ];
  const gridBlock = (
    occurrence: Occurrence,
    date: string,
    style: CSSProperties,
    drag?: DragSpec,
  ) => (
    <OccurrenceItem
      compact={false}
      block={style}
      {...(drag ? { drag } : {})}
      key={`${occurrence.eventId}:${occurrence.on ?? ""}`}
      occurrence={occurrence}
      date={date}
      homeId={homeId}
      timeZone={value.timezone}
      formats={formats}
      names={names}
    />
  );
  const gridDates = window.view === "day" ? [window.anchor] : (window.weeks[0] ?? []);
  // Only days the list below shows: a day outside the month has no place to jump to, and a day
  // with only a work period is in the list too.
  const miniCounts = new Map(
    listDays.map((date) => [
      date,
      (byDate.get(date)?.length ?? 0) +
        (overlays.get(date)?.length ?? 0) +
        bannersOn(banners, date).length,
    ]),
  );

  return (
    <CalendarClient
      homeId={homeId}
      dateFormat={formats.dateFormat}
      memberNames={Object.fromEntries(names)}
      create={create}
    >
      <PageHeader
        title={t("title")}
        subtitle={
          <>
            <bdi className="font-semibold text-fg">{home ? home.name : t("personalSpace")}</bdi>
            {" · "}
            {t("shownIn", { zone: value.timezone })}
          </>
        }
        actions={
          value.canCreate ? (
            <NewEventButton
              homeId={homeId}
              {...(window.view === "day" ? { date: window.anchor } : {})}
              label={t("newEvent")}
            />
          ) : null
        }
      />

      <div className="flex flex-col gap-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
          <h2 className="text-section-title font-semibold" data-testid="calendar-title">
            {title}
          </h2>
          {/* The view switch and Previous/Today/Next share one row, also on a phone. */}
          <nav
            aria-label={t("navigation")}
            className="flex flex-wrap items-center justify-between gap-2 sm:justify-end"
          >
            <ul className="segmented" aria-label={t("viewChoice")}>
              {calendarViews.map((view) => (
                <li key={view}>
                  <Link
                    href={href(view, window.anchor)}
                    aria-current={window.view === view ? "page" : undefined}
                    className="segment !min-h-9 !px-2 text-helper sm:!px-4 sm:text-body"
                    data-testid={`calendar-view-${view}`}
                  >
                    {viewLabel[view]}
                  </Link>
                </li>
              ))}
            </ul>
            <div className="flex shrink-0 items-center gap-1">
              <Link href={href(window.view, window.previous)} className={navClass}>
                <span aria-hidden className="sm:hidden">
                  ‹
                </span>
                <span className="sr-only sm:not-sr-only">{t("previous")}</span>
              </Link>
              <Link href={href(window.view)} className={navClass}>
                {t("today")}
              </Link>
              <Link href={href(window.view, window.next)} className={navClass}>
                <span aria-hidden className="sm:hidden">
                  ›
                </span>
                <span className="sr-only sm:not-sr-only">{t("next")}</span>
              </Link>
            </div>
          </nav>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <CalendarToggles
            homeId={homeId}
            showTasks={value.showTasks}
            showChores={value.showChores}
            showVacations={value.showVacations}
          />
        </div>

        {homeId === null && (hasWork || hideWork) ? (
          <p className="text-helper text-fg-muted">
            <Link
              href={calendarHref(homeId, window.view, window.anchor, !hideWork)}
              className="link-action"
              data-testid="calendar-toggle-work"
            >
              {hideWork ? t("showWork") : t("hideWork")}
            </Link>
          </p>
        ) : null}
        <GoogleWarnings warnings={value.googleWarnings} names={names} formats={formats} />
        {homeId === null ? (
          <p className="text-helper text-fg-muted">
            <Link href={googleSettingsPath} className="link-action">
              {t("googleSettingsLink")}
            </Link>
          </p>
        ) : null}
        {value.truncated ? (
          <p className="text-body text-warning" role="status">
            {t("truncated")}
          </p>
        ) : null}
        {tasks && tasks.status !== "ok" ? (
          <p className="text-body text-warning" role="status">
            {t("tasksFailed")}
          </p>
        ) : null}
        {chores && chores.status !== "ok" ? (
          <p className="text-body text-warning" role="status">
            {t("choresFailed")}
          </p>
        ) : null}
        {(tasks?.status === "ok" && tasks.value.truncated) ||
        (chores?.status === "ok" && chores.value.truncated) ? (
          <p className="text-body text-warning" role="status">
            {t("overlayTruncated")}
          </p>
        ) : null}
        {tasks?.status === "ok" && tasks.value.undated > 0 ? (
          <p className="text-body text-fg-muted" data-testid="calendar-undated-tasks">
            {t("undatedTasks", { count: tasks.value.undated })}{" "}
            <Link href={undatedHref} className="link-inline">
              {t("undatedTasksLink")}
            </Link>
          </p>
        ) : null}

        {window.view === "month" || window.view === "week" ? (
          <CalendarMiniMonth
            weeks={window.weeks}
            inRange={(date) => window.view !== "month" || inMonth(date, window.anchor)}
            today={value.today}
            counts={miniCounts}
            weekdays={weekdayNames(regional.effective.weekStart, formats.locale, "short")}
            weekdaysLong={weekdayNames(regional.effective.weekStart, formats.locale, "long")}
            label={t("miniLabel", { range: title })}
            countText={(count) => t("miniCount", { count })}
            dateText={dateText}
            todayText={t("todayMarker")}
            dayLabel={(date) => String(Number(date.slice(8)))}
          />
        ) : null}

        {/* The list: the agenda and day views everywhere, and small screens for month and week. */}
        <div
          className={cx(
            window.view === "month" || window.view === "week" || window.view === "day"
              ? "sm:hidden"
              : null,
          )}
          data-testid="calendar-agenda"
        >
          {listDays.length === 0 ? (
            <p className="text-body text-fg-muted">{t("empty")}</p>
          ) : (
            <ol className="flex flex-col gap-3" aria-label={t("listLabel", { range: title })}>
              {listDays.map((date) => (
                <li
                  key={date}
                  id={calendarDayAnchor(date)}
                  className="flex scroll-mt-4 flex-col gap-1 border-b border-line pb-2"
                  data-testid="calendar-list-day"
                  data-date={date}
                >
                  <h3 className="font-semibold text-fg">
                    <Link
                      href={href("day", date)}
                      aria-current={date === value.today ? "date" : undefined}
                      className="underline-offset-2 hover:underline"
                    >
                      {dateText(date)}
                      {date === value.today ? ` · ${t("todayMarker")}` : ""}
                    </Link>
                  </h3>
                  {bannersOn(banners, date).map((banner) => (
                    <BannerLink key={banner.id} homeId={homeId} banner={banner}>
                      {t("vacationBanner", { name: bannerLabel(banner) })}
                    </BannerLink>
                  ))}
                  <ul className="flex flex-col gap-1">{entriesOn(date)}</ul>
                </li>
              ))}
            </ol>
          )}
        </div>

        {window.view === "week" || window.view === "day" ? (
          <TimeGrid
            dates={gridDates}
            today={value.today}
            homeId={homeId}
            hideWork={hideWork}
            canCreate={value.canCreate}
            timeZone={value.timezone}
            formats={formats}
            title={title}
            dateText={dateText}
            occurrences={timedOn}
            allDay={allDayOn}
            block={gridBlock}
            canMove={value.canCreate}
          />
        ) : null}

        {window.view === "month" ? (
          <MonthGrid
            window={window}
            today={value.today}
            entriesOn={entriesOn}
            banners={banners}
            bannerLabel={bannerLabel}
            homeId={homeId}
            title={title}
            formats={formats}
            weekStart={regional.effective.weekStart}
            hideWork={hideWork}
            canCreate={value.canCreate}
          />
        ) : null}
      </div>
    </CalendarClient>
  );
}

function bannersOn(banners: readonly VacationBanner[], date: string): VacationBanner[] {
  return banners.filter((banner) => banner.startsOn <= date && banner.endsOn >= date);
}

function windowTitle(
  window: CalendarViewWindow,
  formats: DateTimeFormats,
  t: Awaited<ReturnType<typeof getTranslations<"Calendar">>>,
  dateText: (date: string) => string,
): string {
  if (window.view === "month") {
    return new Intl.DateTimeFormat(formats.locale, {
      month: "long",
      year: "numeric",
      timeZone: "UTC",
    }).format(new Date(`${window.anchor}T12:00:00Z`));
  }
  if (window.view === "day") {
    const weekday = new Intl.DateTimeFormat(formats.locale, {
      weekday: "long",
      timeZone: "UTC",
    }).format(new Date(`${window.anchor}T12:00:00Z`));
    return t("dayTitle", { weekday, date: dateText(window.anchor) });
  }
  return t("range", { from: dateText(window.from), to: dateText(window.to) });
}

function BannerLink({
  homeId,
  banner,
  children,
}: {
  readonly homeId: string | null;
  readonly banner: VacationBanner;
  readonly children: string;
}) {
  // Banners are read-only: the vacation's own page shows (and checks) what the viewer may do.
  return homeId ? (
    <Link
      href={`/homes/${homeId}/vacations/${banner.id}`}
      className="block truncate rounded-control bg-warning-subtle px-2 py-0.5 text-helper font-medium text-fg"
      data-testid="calendar-vacation-banner"
    >
      <bdi>{children}</bdi>
    </Link>
  ) : null;
}

async function OccurrenceItem({
  occurrence,
  date,
  homeId,
  timeZone,
  formats,
  names,
  compact,
  block,
  drag,
  testId = "calendar-event",
}: {
  readonly compact: boolean;
  /** A draggable time-grid block: where it sits, so it can be moved. */
  readonly drag?: DragSpec;
  /** A time-grid block: placed in its day column by this style. */
  readonly block?: CSSProperties;
  readonly testId?: string;
  readonly occurrence: Occurrence;
  readonly date: string;
  readonly homeId: string | null;
  readonly timeZone: string;
  readonly formats: DateTimeFormats;
  readonly names: MemberNames;
}) {
  const t = await getTranslations("Calendar");
  const times = occurrenceTimes(occurrence, date, timeZone, formats);
  const when = !times
    ? t("allDay")
    : times.start && times.end
      ? t("timeRange", { start: times.start, end: times.end })
      : times.start
        ? t("timeFrom", { start: times.start })
        : times.end
          ? t("timeUntil", { end: times.end })
          : t("allDayContinues");
  const notes: string[] = [];
  if (occurrence.source === "google") {
    notes.push(t("fromGoogle", { calendar: occurrence.calendar ?? "" }));
    if (occurrence.googleState) notes.push(t(`googleState_${occurrence.googleState}`));
  }
  if (occurrence.kind === "shared") {
    const name = occurrence.sharedBy ? names.get(occurrence.sharedBy) : null;
    notes.push(name ? t("sharedBy", { name }) : t("sharedByFormer"));
  }
  if (occurrence.recurring) notes.push(t("repeats"));
  if (!occurrence.allDay && occurrence.timezone !== timeZone) {
    notes.push(t("ownZone", { zone: occurrence.timezone }));
  }
  const preview = {
    href: occurrencePath(homeId, occurrence),
    eventId: occurrence.eventId,
    on: occurrence.on,
    source: occurrence.source,
    title: occurrence.title,
    when,
    dateLabel:
      occurrence.from === occurrence.to
        ? formatTaskDate(occurrence.from, formats)
        : t("range", {
            from: formatTaskDate(occurrence.from, formats),
            to: formatTaskDate(occurrence.to, formats),
          }),
    location: occurrence.location,
    notes,
    workPeriod: occurrence.workPeriod,
  } as const;
  // A work period is a quiet block behind the day (decision 43): tinted, labelled "Work" with its
  // times, and marked by a dashed edge as well as tone, so it never relies on colour alone.
  if (occurrence.workPeriod) {
    return (
      <li
        className={cx(
          "rounded-control border-s-4 border-dashed border-accent-edge bg-page text-body",
          block && "absolute z-0 overflow-hidden opacity-90",
        )}
        style={block}
        data-testid="calendar-work-period"
        data-kind={occurrence.kind}
      >
        <EventPreview
          {...preview}
          className="flex flex-wrap items-center gap-x-2 gap-y-1 rounded-control px-2 py-0.5 text-fg"
        >
          <span className="font-semibold">{t("workLabel")}</span>
          <span className="text-fg-muted">{when}</span>
        </EventPreview>
      </li>
    );
  }
  if (block) {
    // Time-grid block: a stripe in the accent edge (never a full fill), the title, then the time
    // when it is tall enough. The link fills the block so the whole block is the target.
    const label = occurrence.title || t("untitledGoogle");
    const body = (
      <EventPreview
        {...preview}
        title={label}
        className="flex h-full flex-col overflow-hidden rounded-control border-s-[3px] border-accent-edge bg-accent-subtle px-1.5 py-0.5 text-fg ring-1 ring-surface hover:underline"
      >
        <bdi className="truncate font-medium">{label}</bdi>
        <span className="truncate text-fg-muted">{when}</span>
      </EventPreview>
    );
    if (drag) {
      return (
        <DraggableBlock
          style={block}
          data-kind={occurrence.kind}
          data-source={occurrence.source}
          info={{
            eventId: occurrence.eventId,
            title: label,
            on: occurrence.on,
            date,
            startMinute: drag.startMinute,
            duration: drag.duration,
            gridMinutes: drag.gridMinutes,
            origin: drag.origin,
            formats,
          }}
        >
          {body}
        </DraggableBlock>
      );
    }
    return (
      <li
        className="absolute z-10 min-w-0 p-px text-helper"
        style={block}
        data-testid="calendar-timed-event"
        data-kind={occurrence.kind}
        data-source={occurrence.source}
      >
        {body}
      </li>
    );
  }
  if (compact) {
    // Month cell: one line (time if any, then the title), ellipsis when long; the preview shows the rest. An all-day event shows no "All day" text.
    const label = occurrence.title || t("untitledGoogle");
    const short = times?.start ?? "";
    return (
      <li
        className="min-w-0 text-helper"
        data-testid={testId}
        data-kind={occurrence.kind}
        data-source={occurrence.source}
      >
        <EventPreview
          {...preview}
          title={label}
          className="block truncate rounded-control border-s-[3px] border-accent-edge bg-accent-subtle px-1.5 py-px text-fg hover:underline"
        >
          {short ? <span className="text-fg-muted">{short} </span> : null}
          <bdi>{label}</bdi>
        </EventPreview>
      </li>
    );
  }
  return (
    <li
      className="text-body"
      data-testid="calendar-event"
      data-kind={occurrence.kind}
      data-source={occurrence.source}
    >
      <EventPreview
        {...preview}
        className="flex flex-col rounded-control border-s-[3px] border-accent-edge bg-accent-subtle px-2 py-0.5 text-fg hover:underline"
      >
        <span>
          <span>{when}</span> <bdi>{occurrence.title || t("untitledGoogle")}</bdi>
        </span>
        {notes.length > 0 ? <span className="text-helper">{notes.join(" · ")}</span> : null}
      </EventPreview>
    </li>
  );
}

function OverlayItem({
  entry,
  label,
  compact,
}: {
  readonly entry: OverlayEntry;
  readonly label: string;
  readonly compact: boolean;
}) {
  if (compact) {
    const line = (
      <>
        <span className="font-medium text-fg-muted">{label}</span> <bdi>{entry.title}</bdi>
      </>
    );
    return (
      <li
        className="min-w-0 border-s-2 border-dashed border-line ps-1 text-helper"
        data-testid="calendar-overlay"
        data-kind={entry.kind}
      >
        {entry.href ? (
          <Link
            href={entry.href}
            className="block truncate rounded-control text-fg underline-offset-2 hover:underline"
          >
            {line}
          </Link>
        ) : (
          <span className="block truncate text-fg">{line}</span>
        )}
      </li>
    );
  }
  const body = (
    <>
      <span>
        <span className="font-medium text-fg-muted">{label}</span> <bdi>{entry.title}</bdi>
      </span>
      {entry.notes.length > 0 ? (
        <span className="text-helper text-fg-muted">{entry.notes.join(" · ")}</span>
      ) : null}
    </>
  );
  return (
    <li
      className="border-s-2 border-dashed border-line ps-1 text-body"
      data-testid="calendar-overlay"
      data-kind={entry.kind}
    >
      {entry.href ? (
        <Link
          href={entry.href}
          className="flex flex-col rounded-control text-fg underline-offset-2 hover:underline"
        >
          {body}
        </Link>
      ) : (
        <span className="flex flex-col text-fg">{body}</span>
      )}
    </li>
  );
}

async function MonthGrid({
  window,
  today,
  entriesOn,
  banners,
  bannerLabel,
  homeId,
  title,
  formats,
  weekStart,
  hideWork,
  canCreate,
}: {
  readonly hideWork: boolean;
  readonly canCreate: boolean;
  readonly window: CalendarViewWindow;
  readonly today: string;
  /** A day's events, then its tasks and chores. */
  readonly entriesOn: (date: string, workFirst?: boolean, compact?: boolean) => ReactNode[];
  readonly banners: readonly VacationBanner[];
  readonly bannerLabel: (banner: VacationBanner) => string;
  readonly homeId: string | null;
  readonly title: string;
  readonly formats: DateTimeFormats;
  readonly weekStart: Parameters<typeof weekdayNames>[0];
}) {
  const weekdays = weekdayNames(weekStart, formats.locale, "short");
  const weekdaysLong = weekdayNames(weekStart, formats.locale, "long");
  const t = await getTranslations("Calendar");
  const dateText = (date: string) => formatTaskDate(date, formats);
  const href = (date: string) => calendarHref(homeId, "day", date, hideWork);
  const isWeekend = (date: string) => {
    const day = new Date(`${date}T12:00:00Z`).getUTCDay();
    return day === 0 || day === 6;
  };
  return (
    <div className="hidden overflow-x-auto sm:block">
      <table
        className="w-full min-w-[42rem] table-fixed border-separate border-spacing-1"
        data-testid="calendar-grid"
      >
        <caption className="sr-only">{title}</caption>
        <thead>
          <tr>
            {weekdays.map((day, index) => (
              <th
                key={day}
                scope="col"
                className="px-2 pb-2 text-start text-helper font-medium text-fg-muted"
              >
                <abbr title={weekdaysLong[index]} className="no-underline">
                  {day}
                </abbr>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {window.weeks.map((week) => {
            const weekBanners = banners.flatMap((banner) => {
              const span = bannerSpan(week, banner.startsOn, banner.endsOn);
              return span ? [{ banner, ...span }] : [];
            });
            return [
              // Each vacation is its own all-day row over its dates: overlapping ones never merge.
              ...weekBanners.map(({ banner, start, span }) => (
                <tr key={`${week[0] ?? ""}:${banner.id}`} data-testid="calendar-banner-row">
                  {start > 0 ? <td colSpan={start} /> : null}
                  <td colSpan={span} className="px-1 py-0.5">
                    <BannerLink homeId={homeId} banner={banner}>
                      {bannerLabel(banner)}
                    </BannerLink>
                  </td>
                  {start + span < week.length ? <td colSpan={week.length - start - span} /> : null}
                </tr>
              )),
              <tr key={week[0]}>
                {week.map((date) => {
                  const entries = entriesOn(date, window.view !== "month", window.view === "month");
                  const shown =
                    window.view === "month" ? entries.slice(0, MONTH_CELL_ENTRIES) : entries;
                  const outside = window.view === "month" && !inMonth(date, window.anchor);
                  return (
                    <td
                      key={date}
                      // Soft cells: each day is its own rounded tile, weekends and days outside the
                      // month sit back on the page tone, and today carries an accent edge as well as
                      // the filled number, so it never relies on colour alone.
                      className={cx(
                        "group rounded-card border p-1.5 align-top",
                        window.view === "month" ? "h-36" : "h-48",
                        date === today
                          ? "border-accent-edge bg-surface ring-1 ring-accent-edge"
                          : cx(
                              "border-line",
                              isWeekend(date) || outside ? "bg-page" : "bg-surface",
                            ),
                        date === today
                          ? "forced-colors:border-[Highlight]"
                          : "forced-colors:border-[CanvasText]",
                      )}
                      data-testid="calendar-day"
                      data-date={date}
                    >
                      <div className="flex items-center justify-between">
                        <Link
                          href={href(date)}
                          aria-current={date === today ? "date" : undefined}
                          aria-label={dateText(date)}
                          className={cx(
                            "inline-flex min-h-8 min-w-8 items-center justify-center rounded-full px-1 text-body font-medium",
                            date === today
                              ? "bg-accent text-on-accent"
                              : "text-fg hover:bg-accent-subtle",
                            outside && date !== today && "text-fg-muted",
                          )}
                        >
                          {Number(date.slice(8, 10))}
                        </Link>
                        {canCreate ? (
                          <AddOnDayButton
                            homeId={homeId}
                            date={date}
                            label={t("addOnDay", { date: dateText(date) })}
                          />
                        ) : null}
                      </div>
                      {shown.length > 0 ? (
                        <ul className="mt-1 flex max-h-24 flex-col gap-0.5 overflow-hidden text-helper">
                          {shown}
                          {entries.length > shown.length ? (
                            <li>
                              <Link href={href(date)} className="text-fg-muted underline">
                                <MoreText count={entries.length - shown.length} />
                              </Link>
                            </li>
                          ) : null}
                        </ul>
                      ) : null}
                    </td>
                  );
                })}
              </tr>,
            ];
          })}
        </tbody>
      </table>
    </div>
  );
}

async function MoreText({ count }: { readonly count: number }) {
  const t = await getTranslations("Calendar");
  return <>{t("more", { count })}</>;
}
