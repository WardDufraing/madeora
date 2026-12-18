import { WarningIcon } from "@madeora/icons";
import { useTranslations } from "next-intl";
import { getLocale, getTranslations } from "next-intl/server";
import Link from "next/link";

import { readUpcoming } from "@/calendar/data";
import {
  calendarHref,
  calendarPath,
  clockTime,
  newEventPath,
  occurrencePath,
} from "@/calendar/format";
import { WidgetEmpty } from "@/components/dashboard/widget-empty";
import { WidgetLayout, WidgetPinned, WidgetScroll } from "@/components/dashboard/widget-layout";
import { WidgetStat } from "@/components/dashboard/widget-stat";
import { ErrorState } from "@/components/ui/states";
import type { WidgetConfigs } from "@/dashboard/widgets";
import type { DateTimeFormats } from "@/invitations/format";
import { getHomeDirectory } from "@/members/directory";
import { settingsPath } from "@/google-calendar/schema";
import type { GoogleWarning } from "@/google-calendar/shapes";
import { isoDate } from "@/preferences/regional";

/**
 * The Upcoming events widget (S32; PS L427): the next occurrences of its context within the chosen
 * days. Personal: the viewer's own events; a Home (its own dashboard or bound on the personal one):
 * Home events and personal events shared with it. Read with the viewer's session, so nobody's
 * unshared event, nor any sign of it, ever appears.
 */
export async function UpcomingEventsWidget({
  home,
  config,
  formats,
}: {
  readonly home: { readonly id: string; readonly name: string } | null;
  readonly config: WidgetConfigs["upcoming-events"];
  readonly formats: DateTimeFormats;
}) {
  const homeId = home?.id ?? null;
  const t = await getTranslations("Calendar");
  const [upcoming, directory] = await Promise.all([
    readUpcoming(homeId, config.days, config.count),
    homeId ? getHomeDirectory(homeId) : Promise.resolve(null),
  ]);
  if (upcoming.status !== "ok") {
    return <ErrorState title={t("widgetFailedTitle")} description={t("widgetFailed")} />;
  }
  const value = upcoming.value;
  const names = new Map(
    directory?.status === "ok"
      ? directory.members.map((member) => [member.membershipId, member.name])
      : [],
  );
  const add = value.canCreate ? (
    <Link
      href={newEventPath(homeId)}
      className="text-body link-action"
      data-testid="upcoming-add-event"
    >
      {t("addEvent")}
    </Link>
  ) : null;
  if (value.occurrences.length === 0) {
    // A Google calendar that is not up to date is named even here: "nothing ahead" may not be true.
    return (
      <WidgetLayout>
        <WidgetPinned>
          <SyncHint warnings={value.googleWarnings} />
        </WidgetPinned>
        <WidgetEmpty
          // A stale Google calendar warning must stay visible, so then it never hides.
          mode={
            value.googleWarnings.length > 0 && config.emptyState === "hide"
              ? "compact"
              : config.emptyState
          }
          title={t("widgetEmptyTitle")}
          description={t("widgetEmpty", { days: config.days })}
          action={add}
        />
      </WidgetLayout>
    );
  }
  const locale = await getLocale();
  const compact = config.layout === "compact";
  const today = isoDate(new Date(), value.timezone);
  const tomorrow = isoDate(new Date(new Date(`${today}T12:00:00Z`).getTime() + 86_400_000), "UTC");
  const dayLabel = (day: string) =>
    day === today
      ? t("upcomingToday")
      : day === tomorrow
        ? t("upcomingTomorrow")
        : new Intl.DateTimeFormat(locale, {
            weekday: "long",
            day: "numeric",
            month: "long",
            timeZone: "UTC",
          }).format(new Date(`${day}T12:00:00Z`));
  const todayCount = value.occurrences.filter(
    (occurrence) => occurrence.from <= today && occurrence.to >= today,
  ).length;
  const groups: { day: string; items: typeof value.occurrences }[] = [];
  for (const occurrence of value.occurrences) {
    const last = groups[groups.length - 1];
    if (last && last.day === occurrence.from) last.items = [...last.items, occurrence];
    else groups.push({ day: occurrence.from, items: [occurrence] });
  }
  const row = (occurrence: (typeof value.occurrences)[number]) => {
    const time =
      occurrence.allDay || !occurrence.startsAt
        ? t("upcomingAllDayShort")
        : clockTime(occurrence.startsAt, value.timezone, formats);
    const sharedName = occurrence.sharedBy ? names.get(occurrence.sharedBy) : null;
    // One quiet second line, only for what is unusual: where it is, who shared it, a pending change.
    const detail = [
      occurrence.location,
      occurrence.googleState ? t(`googleState_${occurrence.googleState}`) : null,
      occurrence.kind === "shared"
        ? sharedName
          ? t("sharedBy", { name: sharedName })
          : t("sharedByFormer")
        : null,
    ]
      .filter((part): part is string => Boolean(part))
      .join(" · ");
    return (
      <li key={`${occurrence.eventId}:${occurrence.on ?? ""}`}>
        <Link
          href={occurrencePath(homeId, occurrence)}
          className="flex items-start gap-3 rounded-control py-1.5 hover:bg-accent-subtle"
        >
          <span className="w-14 shrink-0 pt-0.5 text-helper text-fg-muted tabular-nums">
            {compact ? (
              <>
                <span className="sr-only">{dayLabel(occurrence.from)}, </span>
                {occurrence.from === today || occurrence.from === tomorrow
                  ? time
                  : new Intl.DateTimeFormat(locale, { weekday: "short", timeZone: "UTC" }).format(
                      new Date(`${occurrence.from}T12:00:00Z`),
                    )}
              </>
            ) : (
              time
            )}
          </span>
          <span
            aria-hidden="true"
            className={`mt-2 size-2 shrink-0 rounded-full ${occurrence.source === "google" ? "bg-info" : "bg-accent"}`}
          />
          <span className="flex min-w-0 flex-col">
            <bdi className="text-body font-medium text-fg">
              {occurrence.title || t("untitledGoogle")}
            </bdi>
            {!compact && detail ? (
              <span className="text-helper text-fg-muted">{detail}</span>
            ) : null}
            {occurrence.source === "google" ? (
              <span className="sr-only">
                {t("fromGoogle", { calendar: occurrence.calendar ?? "" })}
              </span>
            ) : null}
          </span>
        </Link>
      </li>
    );
  };
  return (
    <WidgetLayout className="gap-4">
      <WidgetPinned className="flex flex-col gap-2">
        {todayCount > 0 ? (
          <WidgetStat
            value={value.more ? `${String(todayCount)}+` : todayCount}
            label={t("upcomingStatToday", { count: todayCount })}
            href={calendarPath(homeId)}
            data-testid="upcoming-stat"
          />
        ) : null}
        <SyncHint warnings={value.googleWarnings} />
      </WidgetPinned>
      <WidgetScroll>
        {compact ? (
          <ul className="flex flex-col" data-testid="upcoming-events">
            {value.occurrences.map(row)}
          </ul>
        ) : (
          <div className="flex flex-col gap-4" data-testid="upcoming-events">
            {groups.map((group) => (
              <section key={group.day} className="flex flex-col gap-1">
                <h3 className="text-helper font-semibold tracking-wide text-fg-muted uppercase">
                  {dayLabel(group.day)}
                </h3>
                <ul className="flex flex-col">{group.items.map(row)}</ul>
              </section>
            ))}
          </div>
        )}
      </WidgetScroll>
      <WidgetPinned className="flex flex-wrap gap-x-6 gap-y-2">
        {value.more ? (
          <Link href={calendarHref(homeId, "agenda")} className="text-body widget-link">
            {t("widgetMore")}
          </Link>
        ) : null}
        {add}
      </WidgetPinned>
    </WidgetLayout>
  );
}

/**
 * A calendar that is not up to date is never shown as synced, but it is one quiet line here, not a
 * warning box: the details (which calendar, since when, why) are in the calendar and its settings.
 */
function SyncHint({ warnings }: { readonly warnings: readonly GoogleWarning[] }) {
  const t = useTranslations("Calendar");
  // Syncing is normal and says nothing; only a calendar that is behind or broken is worth a line.
  if (!warnings.some((warning) => warning.state !== "syncing")) return null;
  const own = warnings.some((warning) => warning.own && warning.state !== "syncing");
  return (
    <p
      className="flex items-start gap-2 text-helper text-warning"
      role="status"
      data-testid="google-warnings"
    >
      {/* As tall as one line of text, so the icon sits on the first line however the text wraps. */}
      <span className="flex h-lh shrink-0 items-center">
        <WarningIcon size="sm" />
      </span>
      <span>
        {t("upcomingSyncHint")}
        {own ? (
          <>
            {" "}
            <Link href={settingsPath} className="link-action">
              {t("upcomingSyncSettings")}
            </Link>
          </>
        ) : null}
      </span>
    </p>
  );
}
