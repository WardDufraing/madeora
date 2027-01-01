import type { ChoreAgendaItem } from "@/chores/api";
import { isMovable } from "@/chores/calendar";
import type { Occurrence } from "@/calendar/shapes";
import { daySpan } from "@/calendar/time-grid";
import type { CalendarEntry } from "@/tasks/api";
import { addDays, daysBetween } from "@/tasks/calendar";

/**
 * What the Today and Week views list: events, tasks and chores of one context folded into one
 * shape. Everything is a local calendar date in the context's timezone ("2026-12-22"); the
 * browser's timezone never moves an item to another day. Pure and client-safe.
 */

export type DayItemMove =
  | {
      readonly kind: "event";
      readonly id: string;
      /** A repeating event's occurrence date; null for a single event. */
      readonly on: string | null;
    }
  | { readonly kind: "task"; readonly id: string; readonly revision: number }
  | { readonly kind: "chore"; readonly id: string; readonly revision: number };

export interface DayItem {
  readonly key: string;
  readonly kind: "event" | "task" | "chore";
  readonly title: string;
  /** The local date it is on. */
  readonly date: string;
  /** Local minutes since midnight where it starts; null for all-day and untimed items. */
  readonly startMinutes: number | null;
  readonly done: boolean;
  readonly overdue: boolean;
  /** Where the item opens; null when there is no page to open. */
  readonly href: string | null;
  /** Set when the person may try to move it to another date (the database decides again). */
  readonly move: DayItemMove | null;
}

/** An occurrence on each date it covers within [from, to]. */
export function eventItems(
  occurrences: readonly Occurrence[],
  from: string,
  to: string,
  timeZone: string,
  hrefOf: (occurrence: Occurrence) => string,
): DayItem[] {
  const items: DayItem[] = [];
  for (const occurrence of occurrences) {
    if (occurrence.workPeriod) continue;
    const last = occurrence.to < to ? occurrence.to : to;
    const days = daysBetween(from > occurrence.from ? from : occurrence.from, last);
    for (let offset = 0; offset <= days; offset += 1) {
      const date = addDays(from > occurrence.from ? from : occurrence.from, offset);
      const span = occurrence.allDay ? null : daySpan(occurrence, date, timeZone);
      items.push({
        key: `event:${occurrence.eventId}:${occurrence.on ?? ""}:${date}`,
        kind: "event",
        title: occurrence.title,
        date,
        startMinutes: span ? span.start : null,
        done: false,
        overdue: false,
        href: hrefOf(occurrence),
        // One day, a Madeora event in sync: moving it keeps its times (the server decides who may).
        move:
          occurrence.source === "madeora" &&
          occurrence.googleState === null &&
          occurrence.from === occurrence.to
            ? { kind: "event", id: occurrence.eventId, on: occurrence.on }
            : null,
      });
    }
  }
  return items;
}

/** Tasks on their due date (start markers and not-yet-created planned dates are left out). */
export function taskItems(
  entries: readonly CalendarEntry[],
  hrefOf: (taskId: string) => string,
): DayItem[] {
  const items: DayItem[] = [];
  for (const entry of entries) {
    if (entry.kind !== "task" || entry.role !== "due") continue;
    items.push({
      key: `task:${entry.taskId}:${entry.date}`,
      kind: "task",
      title: entry.title,
      date: entry.date,
      startMinutes: null,
      done: entry.completed,
      overdue: !entry.completed && entry.overdue,
      href: hrefOf(entry.taskId),
      // A repeating task's date belongs to its series, so it is not moved from here.
      move:
        !entry.completed && !entry.recurring && entry.canComplete
          ? { kind: "task", id: entry.taskId, revision: entry.revision }
          : null,
    });
  }
  return items;
}

/** Chores on their day; only a chore manager's open, plain occurrences can be moved. */
export function choreItems(
  items: readonly ChoreAgendaItem[],
  canManage: boolean,
  href: string,
): DayItem[] {
  return items.map((item) => ({
    key: `chore:${item.id ?? item.choreId}:${item.date}`,
    kind: "chore",
    title: item.title,
    date: item.date,
    startMinutes: null,
    done: item.status === "completed",
    overdue: item.overdue,
    href,
    move:
      canManage && isMovable(item) && item.id !== null && item.revision !== null
        ? { kind: "chore", id: item.id, revision: item.revision }
        : null,
  }));
}

/** Items of one date: timed ones first by time, then the rest in the order they came. */
export function itemsOn(items: readonly DayItem[], date: string): DayItem[] {
  return items
    .filter((item) => item.date === date)
    .map((item, index) => ({ item, index }))
    .sort((a, b) => {
      const x = a.item.startMinutes;
      const y = b.item.startMinutes;
      if (x !== null && y !== null) return x - y || a.index - b.index;
      if (x !== null) return -1;
      if (y !== null) return 1;
      return a.index - b.index;
    })
    .map(({ item }) => item);
}

/** The seven dates of a week from its first day. */
export function weekDates(first: string): string[] {
  return Array.from({ length: 7 }, (_, index) => addDays(first, index));
}
