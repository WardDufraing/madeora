import type { Occurrence } from "@/calendar/shapes";

/** Minutes in a day. */
export const DAY_MINUTES = 24 * 60;
/** The grid always shows at least these hours; earlier or later events widen it. */
export const DEFAULT_START_HOUR = 7;
export const DEFAULT_END_HOUR = 21;
/** A block never gets shorter than this, so a short event stays readable and clickable. */
export const MIN_BLOCK_MINUTES = 30;

/** Minutes since local midnight of `instant` in `timeZone` (DST-safe: read from the zone's own clock). */
const clocks = new Map<string, Intl.DateTimeFormat>();

/**
 * Positions are wall-clock minutes on a fixed 24-hour scale, so on a daylight-saving day (23 or 25
 * hours) an event across the change is drawn by its clock times, not by elapsed time.
 */
export function zonedMinutes(instant: string, timeZone: string): number {
  let clock = clocks.get(timeZone);
  if (!clock) {
    clock = new Intl.DateTimeFormat("en-US", {
      hour: "numeric",
      minute: "numeric",
      hourCycle: "h23",
      timeZone,
    });
    clocks.set(timeZone, clock);
  }
  const parts = clock.formatToParts(new Date(instant));
  const read = (type: string) => Number(parts.find((part) => part.type === type)?.value ?? 0);
  return (read("hour") % 24) * 60 + read("minute");
}

export interface DaySpan {
  /** Minutes since midnight where the part of the event on this day starts. */
  readonly start: number;
  /** Where it ends (at most midnight). */
  readonly end: number;
}

/**
 * The part of a timed occurrence on `date`, clipped to that day: an event that began earlier starts
 * at midnight, one that ends later runs to midnight. Null for an all-day event (the all-day row's).
 */
export function daySpan(occurrence: Occurrence, date: string, timeZone: string): DaySpan | null {
  if (occurrence.allDay || !occurrence.startsAt || !occurrence.endsAt) return null;
  const start = occurrence.from === date ? zonedMinutes(occurrence.startsAt, timeZone) : 0;
  const rawEnd = occurrence.to === date ? zonedMinutes(occurrence.endsAt, timeZone) : DAY_MINUTES;
  // The database ends a day one microsecond early, so an event that ends exactly at midnight reads
  // 00:00 on its last day: that is the end of the day, not its start.
  const endsAtMidnight =
    occurrence.to === date && rawEnd === 0 && occurrence.endsAt > occurrence.startsAt;
  const end = endsAtMidnight ? DAY_MINUTES : rawEnd;
  return { start, end: Math.min(DAY_MINUTES, Math.max(end, start + MIN_BLOCK_MINUTES)) };
}

export interface PlacedSpan {
  /** Zero-based column among the events that overlap it. */
  readonly column: number;
  /** How many columns that overlapping group is split into. */
  readonly columns: number;
}

/** Side-by-side columns for overlapping spans: each group of overlapping events shares the width. */
export function placeSpans(spans: readonly DaySpan[]): PlacedSpan[] {
  const order = spans
    .map((_, index) => index)
    .sort((a, b) => {
      const x = spans[a];
      const y = spans[b];
      return x && y ? x.start - y.start || y.end - x.end : 0;
    });
  const placed: PlacedSpan[] = spans.map(() => ({ column: 0, columns: 1 }));
  let group: number[] = [];
  let groupEnd = -1;
  const flush = () => {
    const ends: number[] = [];
    const assignment = new Map<number, number>();
    for (const index of group) {
      const span = spans[index];
      if (!span) continue;
      let column = ends.findIndex((end) => end <= span.start);
      if (column === -1) column = ends.length;
      ends[column] = span.end;
      assignment.set(index, column);
    }
    for (const index of group)
      placed[index] = { column: assignment.get(index) ?? 0, columns: ends.length };
    group = [];
  };
  for (const index of order) {
    const span = spans[index];
    if (!span) continue;
    if (group.length > 0 && span.start >= groupEnd) flush();
    group.push(index);
    groupEnd = Math.max(groupEnd, span.end);
    if (group.length === 1) groupEnd = span.end;
  }
  flush();
  return placed;
}

/** The hours the grid shows, widened to hold every span. `endHour` is exclusive (21 = until 21:00). */
export function gridHours(spans: readonly DaySpan[]): { startHour: number; endHour: number } {
  let startHour = DEFAULT_START_HOUR;
  let endHour = DEFAULT_END_HOUR;
  for (const span of spans) {
    startHour = Math.min(startHour, Math.floor(span.start / 60));
    endHour = Math.max(endHour, Math.ceil(span.end / 60));
  }
  return { startHour, endHour };
}

/** A dragged block snaps to this many minutes. */
export const SNAP_MINUTES = 15;

/**
 * Where a dragged single-day block starts: the pointer's minute (since local midnight) minus where
 * in the block it was grabbed, snapped to {@link SNAP_MINUTES} and kept inside the day.
 */
export function movedStart(pointerMinute: number, grabMinutes: number, duration: number): number {
  const snapped = Math.round((pointerMinute - grabMinutes) / SNAP_MINUTES) * SNAP_MINUTES;
  const latest = Math.floor((DAY_MINUTES - 1 - duration) / SNAP_MINUTES) * SNAP_MINUTES;
  return Math.min(Math.max(snapped, 0), Math.max(0, latest));
}

/** "09:30" for 570 minutes since midnight. */
export function timeOfDay(minutes: number): string {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return `${String(hours).padStart(2, "0")}:${String(rest).padStart(2, "0")}`;
}
