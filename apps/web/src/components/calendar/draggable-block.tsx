"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { createPortal } from "react-dom";

import { CalendarRequestError, eventEndpoint, sendCalendarRequest } from "@/calendar/api";
import { calendarKeys } from "@/calendar/format";
import { eventDetailSchema } from "@/calendar/shapes";
import { updateEventSchema } from "@/calendar/schema";
import { movedStart, timeOfDay } from "@/calendar/time-grid";
import type { DateTimeFormats } from "@/invitations/format";
import { formatTime } from "@/preferences/regional";

import { useCalendarClient } from "./calendar-client";
import { useCalendarFailure } from "./calendar-failure";
import { useCalendarMutation } from "./use-calendar-mutation";

/** Pointer travel before a press becomes a drag (so a click still opens the event). */
const DRAG_THRESHOLD_PX = 5;
/** A finger must rest this long before a drag starts, so scrolling the grid still works. */
export const LONG_PRESS_MS = 350;

export interface DragInfo {
  readonly eventId: string;
  readonly title: string;
  /** A recurring event's occurrence date: only that occurrence moves. */
  readonly on: string | null;
  readonly date: string;
  /** Real start and length in minutes since local midnight of `date`. */
  readonly startMinute: number;
  readonly duration: number;
  /** Minutes the grid shows, and where it starts (minutes since midnight). */
  readonly gridMinutes: number;
  readonly origin: number;
  readonly formats: DateTimeFormats;
}

interface Handlers {
  readonly down: (event: PointerEvent) => void;
  readonly move: (event: PointerEvent) => void;
  readonly up: () => void;
  readonly cancel: () => void;
}

interface Move {
  readonly date: string;
  readonly start: number;
}

/**
 * A time-grid block that can be dragged to another time or day (the week or day view). The block
 * stays faded where it was while a highlighted copy follows the pointer and shows the new time;
 * dropping saves it (the event's own page, with its permission checks, stays the keyboard way to
 * change a time). A plain click still opens the event, and a refused or failed save says so.
 */
export function DraggableBlock({
  style,
  info,
  children,
  ...data
}: {
  readonly style: CSSProperties;
  readonly info: DragInfo;
  readonly children: ReactNode;
  readonly "data-kind": string;
  readonly "data-source": string;
}) {
  const t = useTranslations("Calendar");
  const client = useCalendarClient();
  const homeId = client?.homeId ?? null;
  const queryClient = useQueryClient();
  const failureText = useCalendarFailure();
  const [drag, setDrag] = useState<{ move: Move; x: number; y: number; w: number } | null>(null);
  const press = useRef<{
    x: number;
    y: number;
    grab: number;
    active: boolean;
    id: number;
    w: number;
    touch: boolean;
    timer: number | null;
  } | null>(null);
  const suppressClick = useRef(false);
  /** The drop target as of the last pointer move; null when the pointer is off the grid. */
  const target = useRef<Move | null>(null);
  const li = useRef<HTMLLIElement>(null);

  const save = useCalendarMutation(`calendar-event:${info.eventId}`, async (move: Move) => {
    const params = new URLSearchParams();
    if (homeId) params.set("homeId", homeId);
    if (info.on) params.set("on", info.on);
    const query = params.toString();
    const response = await fetch(`${eventEndpoint(info.eventId)}${query ? `?${query}` : ""}`, {
      headers: { accept: "application/json" },
    }).catch(() => null);
    if (!response) throw new CalendarRequestError("network");
    const body: unknown = await response.json().catch(() => null);
    const detail = eventDetailSchema.safeParse(
      typeof body === "object" && body !== null && "event" in body ? body.event : null,
    );
    if (!response.ok || !detail.success) throw new CalendarRequestError("failed");
    const event = detail.data;
    const recurring = event.repeat !== null;
    const shown = recurring && info.on ? (event.occurrence ?? event.series) : event.series;
    if (!event.canEdit || shown.allDay) throw new CalendarRequestError("notPermitted");
    // The page was rendered earlier: if the event is no longer what was dragged (moved, renamed or
    // cancelled by someone else), refuse instead of overwriting their change.
    const startedAt = shown.startTime
      ? Number(shown.startTime.slice(0, 2)) * 60 + Number(shown.startTime.slice(3, 5))
      : -1;
    const endedAt = shown.endTime
      ? Number(shown.endTime.slice(0, 2)) * 60 + Number(shown.endTime.slice(3, 5))
      : -1;
    if (
      shown.startsOn !== info.date ||
      shown.endsOn !== info.date ||
      startedAt !== info.startMinute ||
      endedAt - startedAt !== info.duration ||
      shown.title !== info.title
    ) {
      throw new CalendarRequestError("stale");
    }
    // A repeating event moves one occurrence at a time; never rewrite the series from here.
    if (recurring && info.on === null) throw new CalendarRequestError("invalid");
    const end = move.start + info.duration;
    const only = recurring && info.on !== null;
    const parsed = updateEventSchema.safeParse({
      revision: event.revision,
      scope: recurring ? (only ? "only" : "all") : null,
      on: only ? info.on : null,
      event: {
        title: shown.title,
        location: shown.location,
        description: shown.description,
        allDay: false,
        startsOn: move.date,
        endsOn: move.date,
        startTime: timeOfDay(move.start),
        endTime: timeOfDay(end),
        timezone: event.series.timezone,
        ...(only
          ? {}
          : {
              repeat: null,
              reminder: event.reminder,
              ...(event.homeId === null ? { shares: event.shares ?? [] } : {}),
            }),
        ...(event.homeId ? { participants: [...shown.participants] } : {}),
      },
    });
    if (!parsed.success) throw new CalendarRequestError("invalid");
    return sendCalendarRequest("PATCH", eventEndpoint(info.eventId), parsed.data);
  });
  const [notice, setNotice] = useState(false);
  const error = notice && save.error ? failureText(save.error.failure) : null;
  useEffect(() => {
    if (!error) return;
    const timer = window.setTimeout(() => {
      setNotice(false);
    }, 8000);
    return () => {
      window.clearTimeout(timer);
    };
  }, [error]);

  const columnAt = (x: number, y: number) =>
    document
      .elementsFromPoint(x, y)
      .find(
        (el): el is HTMLElement =>
          el instanceof HTMLElement && el.dataset.testid === "calendar-grid-column",
      ) ?? null;

  const moveFor = (x: number, y: number, grab: number): Move | null => {
    const column = columnAt(x, y);
    const date = column?.dataset.date;
    if (!column || !date) return null;
    const rect = column.getBoundingClientRect();
    const perMinute = rect.height / info.gridMinutes;
    const pointerMinute = info.origin + (y - rect.top) / perMinute;
    return { date, start: movedStart(pointerMinute, grab / perMinute, info.duration) };
  };

  const stop = () => {
    if (press.current?.timer) window.clearTimeout(press.current.timer);
    press.current = null;
    setDrag(null);
  };

  const begin = (x: number, y: number) => {
    const current = press.current;
    if (!current) return;
    current.active = true;
    li.current?.setPointerCapture(current.id);
    const move = moveFor(x, y, current.grab) ?? { date: info.date, start: info.startMinute };
    target.current = move;
    setDrag({ move, x, y, w: current.w });
  };

  // Native listeners (a list item is not an interactive element, and the drag is a pointer
  // enhancement: the event's link stays the keyboard way in). They call the latest handlers.
  const handlers = useRef<Handlers | null>(null);
  const latest: Handlers = {
    down: (event) => {
      if (event.button !== 0 || save.busy || !li.current) return;
      const rect = li.current.getBoundingClientRect();
      press.current = {
        x: event.clientX,
        y: event.clientY,
        grab: event.clientY - rect.top,
        active: false,
        id: event.pointerId,
        w: rect.width,
        touch: event.pointerType === "touch",
        timer: null,
      };
      if (press.current.touch) {
        const { clientX, clientY } = event;
        press.current.timer = window.setTimeout(() => {
          begin(clientX, clientY);
        }, LONG_PRESS_MS);
      }
    },
    move: (event) => {
      const current = press.current;
      if (!current) return;
      if (!current.active) {
        const travelled = Math.hypot(event.clientX - current.x, event.clientY - current.y);
        if (travelled >= DRAG_THRESHOLD_PX) {
          // A finger that moves before the long press is scrolling, not dragging.
          if (current.touch) stop();
          else begin(event.clientX, event.clientY);
        }
        return;
      }
      const move = moveFor(event.clientX, event.clientY, current.grab);
      // Off the grid there is no drop target: releasing there cancels.
      target.current = move;
      setDrag((previous) =>
        previous
          ? { ...previous, x: event.clientX, y: event.clientY, move: move ?? previous.move }
          : previous,
      );
    },
    up: () => {
      const wasActive = press.current?.active ?? false;
      const drop = target.current;
      target.current = null;
      stop();
      if (!wasActive) return;
      suppressClick.current = true;
      window.setTimeout(() => {
        suppressClick.current = false;
      }, 0);
      if (!drop || (drop.date === info.date && drop.start === info.startMinute)) return;
      setNotice(true);
      void queryClient.cancelQueries({ queryKey: calendarKeys.all });
      save.mutate(drop);
    },
    cancel: stop,
  };
  useEffect(() => {
    handlers.current = latest;
  });
  const dragging = drag !== null;
  useEffect(() => {
    const block = li.current;
    if (!block) return;
    const down = (event: PointerEvent) => handlers.current?.down(event);
    const move = (event: PointerEvent) => handlers.current?.move(event);
    const up = () => handlers.current?.up();
    const cancel = () => handlers.current?.cancel();
    const swallowClick = (event: MouseEvent) => {
      // The click that ends a drag must not open the event.
      if (suppressClick.current) {
        event.preventDefault();
        event.stopPropagation();
      }
    };
    const noNativeDrag = (event: Event) => {
      event.preventDefault();
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key === "Escape") handlers.current?.cancel();
    };
    block.addEventListener("pointerdown", down);
    block.addEventListener("pointermove", move);
    block.addEventListener("pointerup", up);
    block.addEventListener("pointercancel", cancel);
    block.addEventListener("click", swallowClick, true);
    block.addEventListener("dragstart", noNativeDrag);
    // Once a finger drag has started the page must not scroll with it (needs a non-passive listener).
    const holdScroll = (event: TouchEvent) => {
      if (press.current?.active) event.preventDefault();
    };
    block.addEventListener("touchmove", holdScroll, { passive: false });
    block.addEventListener("contextmenu", noNativeDrag);
    if (dragging) document.addEventListener("keydown", escape);
    return () => {
      block.removeEventListener("pointerdown", down);
      block.removeEventListener("pointermove", move);
      block.removeEventListener("pointerup", up);
      block.removeEventListener("pointercancel", cancel);
      block.removeEventListener("click", swallowClick, true);
      block.removeEventListener("dragstart", noNativeDrag);
      block.removeEventListener("touchmove", holdScroll);
      block.removeEventListener("contextmenu", noNativeDrag);
      document.removeEventListener("keydown", escape);
    };
  }, [dragging]);

  const label = (minutes: number) =>
    formatTime(
      new Date(Date.UTC(2000, 0, 1, Math.floor(minutes / 60), minutes % 60)),
      "UTC",
      info.formats.timeFormat,
      info.formats.locale,
    );

  return (
    <li
      ref={li}
      className="absolute z-10 min-w-0 cursor-grab select-none [-webkit-touch-callout:none] p-px text-helper data-[dragging=true]:opacity-40 data-[dragging=true]:cursor-grabbing"
      style={style}
      data-testid="calendar-timed-event"
      data-draggable="true"
      data-dragging={drag ? "true" : undefined}
      {...data}
    >
      {children}
      {error
        ? createPortal(
            <div
              role="alert"
              data-testid="calendar-drag-error"
              className="fixed inset-x-4 bottom-4 z-50 mx-auto flex max-w-md items-center justify-between gap-3 rounded-card border border-line bg-surface px-4 py-3 text-body text-fg shadow-lg"
            >
              <span>{error}</span>
              <button
                type="button"
                className="min-h-8 rounded-control px-2 font-medium hover:bg-accent-subtle"
                onClick={() => {
                  setNotice(false);
                }}
              >
                {t("closeDialog")}
              </button>
            </div>,
            document.body,
          )
        : null}
      {drag
        ? createPortal(
            <div
              aria-hidden
              data-testid="calendar-drag-ghost"
              className="pointer-events-none fixed z-50 flex flex-col overflow-hidden rounded-control border-s-[3px] border-accent-edge bg-accent-subtle px-1.5 py-0.5 text-helper text-fg shadow-lg ring-2 ring-accent-edge"
              style={{
                left: drag.x - drag.w / 2,
                top: drag.y - 12,
                width: drag.w,
                minHeight: "2.25rem",
              }}
            >
              <span className="truncate font-medium">{info.title}</span>
              <span className="truncate text-fg-muted">
                {t("timeRange", {
                  start: label(drag.move.start),
                  end: label(Math.min(1440, drag.move.start + info.duration) % 1440),
                })}
              </span>
            </div>,
            document.body,
          )
        : null}
    </li>
  );
}
