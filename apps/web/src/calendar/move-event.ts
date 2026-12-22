import { CalendarRequestError, eventEndpoint, sendCalendarRequest } from "./api";
import { updateEventSchema } from "./schema";
import { eventDetailSchema } from "./shapes";

/** What the week timeline knew about an event when it was drawn. */
export interface MovableEvent {
  readonly eventId: string;
  readonly title: string;
  /** A recurring event's occurrence date: only that occurrence moves. */
  readonly on: string | null;
  /** The single local date it was shown on. */
  readonly date: string;
}

/**
 * Moves one single-day event (or one occurrence of a repeating one) to another date, keeping its
 * times, through the same update API as the event's edit page. The event is read again first with
 * the person's session: it is refused when the person may not edit it, or when it is no longer
 * what was shown (moved, renamed or changed by someone else), so nobody's change is overwritten.
 * The update itself is revision-checked by the server. A repeating event is never rewritten as a
 * series from here.
 */
export async function moveEventToDate(
  item: MovableEvent,
  homeId: string | null,
  date: string,
): Promise<void> {
  const params = new URLSearchParams();
  if (homeId) params.set("homeId", homeId);
  if (item.on) params.set("on", item.on);
  const query = params.toString();
  const response = await fetch(`${eventEndpoint(item.eventId)}${query ? `?${query}` : ""}`, {
    headers: { accept: "application/json" },
    cache: "no-store",
  }).catch(() => null);
  if (!response) throw new CalendarRequestError("network");
  const body: unknown = await response.json().catch(() => null);
  const detail = eventDetailSchema.safeParse(
    typeof body === "object" && body !== null && "event" in body ? body.event : null,
  );
  if (!response.ok || !detail.success) throw new CalendarRequestError("failed");
  const event = detail.data;
  const recurring = event.repeat !== null;
  const shown = recurring && item.on ? (event.occurrence ?? event.series) : event.series;
  if (!event.canEdit) throw new CalendarRequestError("notPermitted");
  if (shown.startsOn !== item.date || shown.endsOn !== item.date || shown.title !== item.title) {
    throw new CalendarRequestError("stale");
  }
  if (recurring && item.on === null) throw new CalendarRequestError("invalid");
  const only = recurring && item.on !== null;
  const parsed = updateEventSchema.safeParse({
    revision: event.revision,
    scope: recurring ? (only ? "only" : "all") : null,
    on: only ? item.on : null,
    event: {
      title: shown.title,
      location: shown.location,
      description: shown.description,
      allDay: shown.allDay,
      startsOn: date,
      endsOn: date,
      startTime: shown.allDay ? null : shown.startTime,
      endTime: shown.allDay ? null : shown.endTime,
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
  await sendCalendarRequest("PATCH", eventEndpoint(item.eventId), parsed.data);
}
