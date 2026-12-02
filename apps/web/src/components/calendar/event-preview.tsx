"use client";

import { useQuery } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { useState, type ReactNode } from "react";

import { calendarKeys, editEventPath } from "@/calendar/format";
import { eventEndpoint } from "@/calendar/api";
import { eventDetailSchema, type EventDetail } from "@/calendar/shapes";
import { Dialog } from "@/components/ui/dialog";
import { cx } from "@/components/ui/cx";

import { useCalendarClient } from "./calendar-client";
import { RepeatSummary } from "./repeat-summary";

export interface EventPreviewProps {
  /** The event's own page: where the link goes without JavaScript, and "Open full page". */
  readonly href: string;
  readonly eventId: string;
  /** A recurring event's occurrence date. */
  readonly on: string | null;
  readonly source: "madeora" | "google";
  readonly title: string;
  /** The time in words (translated and formatted by the server). */
  readonly when: string;
  /** The date (or range) in words, so the preview says which day it is. */
  readonly dateLabel: string;
  readonly location: string | null;
  /** Context in words: shared by, repeats, from Google… */
  readonly notes: readonly string[];
  readonly workPeriod: boolean;
  /** What the trigger shows. */
  readonly children: ReactNode;
  readonly className?: string;
  /** Inline layout of the trigger (a time-grid block places itself by its start and end). */
  readonly style?: React.CSSProperties;
}

function plainClick(event: {
  metaKey: boolean;
  ctrlKey: boolean;
  shiftKey: boolean;
  altKey: boolean;
}) {
  return !(event.metaKey || event.ctrlKey || event.shiftKey || event.altKey);
}

/**
 * An event in the calendar that opens the event sheet: a side sheet on a wide screen and a bottom
 * sheet on a phone (the Dialog's `side` size does both). It shows what the list already knows at
 * once and reads the event itself (the person's own session, the same read as its page) for the
 * description, repeat, participants and the actions the person may use. Without JavaScript, or
 * with a modified click, the trigger is an ordinary link to the page. The calendar underneath
 * keeps its view, date, filters and scroll position, and focus returns to the event on close.
 */
export function EventPreview(props: EventPreviewProps) {
  const t = useTranslations("Calendar");
  const [open, setOpen] = useState(false);
  const close = () => {
    setOpen(false);
  };
  const title = props.title || t("untitledGoogle");
  const whenLine = `${props.dateLabel} · ${props.when}`;

  return (
    <>
      <Link
        href={props.href}
        aria-haspopup="dialog"
        aria-expanded={open}
        className={props.className}
        style={props.style}
        onClick={(event) => {
          if (!plainClick(event)) return;
          event.preventDefault();
          setOpen(true);
        }}
      >
        {props.children}
      </Link>
      {open ? (
        <Dialog
          open
          onClose={close}
          title={title}
          description={whenLine}
          closeLabel={t("closeDialog")}
          size="side"
        >
          <PreviewBody {...props} onNavigate={close} />
        </Dialog>
      ) : null}
    </>
  );
}

function PreviewBody({
  href,
  eventId,
  on,
  source,
  location,
  notes,
  workPeriod,
  onNavigate,
}: EventPreviewProps & { readonly onNavigate: () => void }) {
  const t = useTranslations("Calendar");
  const client = useCalendarClient();
  const [expanded, setExpanded] = useState(true);
  const readable = source === "madeora";
  const homeId = client?.homeId ?? null;
  const detail = useQuery({
    queryKey: [...calendarKeys.all, "event", eventId, on, homeId],
    enabled: readable,
    retry: false,
    queryFn: async (): Promise<EventDetail> => {
      const params = new URLSearchParams();
      if (homeId) params.set("homeId", homeId);
      if (on) params.set("on", on);
      const query = params.toString();
      const response = await fetch(`${eventEndpoint(eventId)}${query ? `?${query}` : ""}`, {
        headers: { accept: "application/json" },
      });
      if (!response.ok) throw new Error("event");
      const body: unknown = await response.json();
      const parsed = eventDetailSchema.safeParse(
        typeof body === "object" && body !== null && "event" in body ? body.event : null,
      );
      if (!parsed.success) throw new Error("event");
      return parsed.data;
    },
  });
  const event = detail.data;
  const shown = event ? (event.occurrence ?? event.series) : null;
  const names = client?.memberNames ?? {};

  return (
    <div className="flex flex-col gap-2" data-testid="event-peek">
      {workPeriod ? (
        <p className="text-helper font-medium text-fg-muted">{t("workLabel")}</p>
      ) : null}
      {location ? (
        <p className="text-body">
          <span className="text-fg-muted">{t("fieldLocation")}: </span>
          <bdi>{location}</bdi>
        </p>
      ) : null}
      {notes.length > 0 ? <p className="text-helper text-fg-muted">{notes.join(" · ")}</p> : null}

      {expanded && readable ? (
        <div className="flex flex-col gap-2 border-t border-line pt-2" data-testid="event-more">
          {detail.isPending ? (
            <p className="text-helper text-fg-muted" role="status">
              {t("peekLoading")}
            </p>
          ) : null}
          {detail.isError ? (
            <p className="text-helper text-warning" role="status">
              {t("peekFailed")}
            </p>
          ) : null}
          {event && shown ? (
            <dl className="grid gap-x-3 gap-y-1 text-body sm:grid-cols-[auto_1fr]">
              {event.repeat ? (
                <>
                  <dt className="text-fg-muted">{t("repeatsLabel")}</dt>
                  <dd>
                    <RepeatSummary
                      repeat={event.repeat}
                      startsOn={event.series.startsOn}
                      dateFormat={client?.dateFormat ?? "dmy-slash"}
                    />
                  </dd>
                </>
              ) : null}
              {event.reminder !== null ? (
                <>
                  <dt className="text-fg-muted">{t("fieldReminder")}</dt>
                  <dd>{t("reminderBefore", { minutes: event.reminder })}</dd>
                </>
              ) : null}
              {homeId && shown.participants.length > 0 ? (
                <>
                  <dt className="text-fg-muted">{t("fieldParticipants")}</dt>
                  <dd>
                    <ul>
                      {shown.participants.map((id) => (
                        <li key={id}>
                          <bdi>{names[id] ?? t("memberUnnamed")}</bdi>
                        </li>
                      ))}
                    </ul>
                  </dd>
                </>
              ) : null}
            </dl>
          ) : null}
          {shown?.description ? (
            <p className="whitespace-pre-line text-body">
              <bdi>{shown.description}</bdi>
            </p>
          ) : null}
        </div>
      ) : null}

      <div className="mt-1 flex flex-wrap items-center gap-2">
        {event?.canEdit ? (
          <Link
            href={editEventPath(event.homeId, event.id, event.repeat ? on : null)}
            onClick={onNavigate}
            data-testid="event-peek-edit"
            className="inline-flex min-h-10 items-center rounded-control bg-accent px-4 text-body font-medium text-on-accent"
          >
            {t("edit")}
          </Link>
        ) : null}
        {readable ? (
          <button
            type="button"
            aria-expanded={expanded}
            onClick={() => {
              setExpanded((value) => !value);
            }}
            data-testid="event-peek-more"
            className="inline-flex min-h-10 items-center rounded-control px-3 text-body link-action"
          >
            {expanded ? t("peekFewerDetails") : t("peekMoreDetails")}
          </button>
        ) : null}
        <Link
          href={href}
          onClick={onNavigate}
          data-testid="event-peek-open"
          className={cx(
            "inline-flex min-h-10 items-center rounded-control px-3 text-body font-medium text-accent-fg underline",
          )}
        >
          {t("peekOpenPage")}
        </Link>
      </div>
    </div>
  );
}
