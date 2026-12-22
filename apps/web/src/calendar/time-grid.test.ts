import { describe, expect, it } from "vitest";

import type { Occurrence } from "@/calendar/shapes";
import {
  DAY_MINUTES,
  MIN_BLOCK_MINUTES,
  daySpan,
  gridHours,
  movedStart,
  timeOfDay,
  placeSpans,
  zonedMinutes,
} from "@/calendar/time-grid";

const occurrence = (overrides: Partial<Occurrence>): Occurrence => ({
  eventId: "00000000-0000-4000-8000-000000000001",
  on: null,
  kind: "home",
  sharedBy: null,
  title: "Dentist",
  location: null,
  allDay: false,
  from: "2026-11-17",
  to: "2026-11-17",
  startsAt: "2026-11-17T08:00:00.000Z",
  endsAt: "2026-11-17T09:00:00.000Z",
  timezone: "Europe/Brussels",
  recurring: false,
  changed: false,
  participants: [],
  workPeriod: false,
  source: "madeora",
  calendar: null,
  googleState: null,
  ...overrides,
});

describe("zonedMinutes", () => {
  it("reads the clock of the shown zone, winter and summer", () => {
    expect(zonedMinutes("2026-11-17T08:30:00Z", "Europe/Brussels")).toBe(9 * 60 + 30);
    expect(zonedMinutes("2026-07-17T08:30:00Z", "Europe/Brussels")).toBe(10 * 60 + 30);
    expect(zonedMinutes("2026-11-17T00:00:00Z", "UTC")).toBe(0);
  });
});

describe("daySpan", () => {
  it("places a timed event by its start and end", () => {
    expect(daySpan(occurrence({}), "2026-11-17", "Europe/Brussels")).toEqual({
      start: 9 * 60,
      end: 10 * 60,
    });
  });

  it("clips a multi-day event to each day", () => {
    const span = occurrence({
      from: "2026-11-17",
      to: "2026-11-19",
      startsAt: "2026-11-17T20:00:00Z",
      endsAt: "2026-11-19T06:00:00Z",
    });
    expect(daySpan(span, "2026-11-17", "UTC")).toEqual({ start: 20 * 60, end: DAY_MINUTES });
    expect(daySpan(span, "2026-11-18", "UTC")).toEqual({ start: 0, end: DAY_MINUTES });
    expect(daySpan(span, "2026-11-19", "UTC")).toEqual({ start: 0, end: 6 * 60 });
  });

  it("reads an end at midnight as the end of the day, also from a start at midnight", () => {
    const whole = occurrence({ startsAt: "2026-11-17T00:00:00Z", endsAt: "2026-11-18T00:00:00Z" });
    expect(daySpan(whole, "2026-11-17", "UTC")).toEqual({ start: 0, end: DAY_MINUTES });
    const multi = occurrence({
      from: "2026-11-17",
      to: "2026-11-18",
      startsAt: "2026-11-17T20:00:00Z",
      endsAt: "2026-11-19T00:00:00Z",
    });
    expect(daySpan(multi, "2026-11-18", "UTC")).toEqual({ start: 0, end: DAY_MINUTES });
  });

  it("draws a daylight-saving day by its clock times", () => {
    const dst = occurrence({
      from: "2026-03-29",
      to: "2026-03-29",
      startsAt: "2026-03-29T00:30:00Z",
      endsAt: "2026-03-29T01:30:00Z",
    });
    expect(daySpan(dst, "2026-03-29", "Europe/Brussels")).toEqual({ start: 90, end: 210 });
  });

  it("gives a very short event a readable minimum height", () => {
    const short = occurrence({ endsAt: "2026-11-17T08:05:00Z" });
    const span = daySpan(short, "2026-11-17", "UTC");
    expect(span && span.end - span.start).toBe(MIN_BLOCK_MINUTES);
  });

  it("has no span for an all-day event", () => {
    expect(daySpan(occurrence({ allDay: true }), "2026-11-17", "UTC")).toBeNull();
  });
});

describe("placeSpans", () => {
  it("keeps separate events at full width", () => {
    expect(
      placeSpans([
        { start: 60, end: 120 },
        { start: 120, end: 180 },
      ]),
    ).toEqual([
      { column: 0, columns: 1 },
      { column: 0, columns: 1 },
    ]);
  });

  it("splits overlapping events side by side and reuses freed columns", () => {
    const placed = placeSpans([
      { start: 60, end: 180 },
      { start: 90, end: 120 },
      { start: 130, end: 170 },
    ]);
    expect(placed).toEqual([
      { column: 0, columns: 2 },
      { column: 1, columns: 2 },
      { column: 1, columns: 2 },
    ]);
  });
});

describe("gridHours", () => {
  it("shows a working day by default and widens for early or late events", () => {
    expect(gridHours([])).toEqual({ startHour: 7, endHour: 21 });
    expect(gridHours([{ start: 5 * 60 + 30, end: 23 * 60 + 15 }])).toEqual({
      startHour: 5,
      endHour: 24,
    });
  });
});

describe("moving a block", () => {
  it("snaps to quarter hours and subtracts where the block was grabbed", () => {
    expect(movedStart(13 * 60 + 52, 7, 90)).toBe(13 * 60 + 45);
    expect(movedStart(13 * 60 + 52, 30, 90)).toBe(13 * 60 + 15);
  });

  it("keeps the block inside its day", () => {
    expect(movedStart(-40, 0, 60)).toBe(0);
    expect(movedStart(23 * 60 + 50, 0, 60)).toBe(22 * 60 + 45);
    expect(movedStart(23 * 60, 0, 1500)).toBe(0);
  });

  it("writes a time of day", () => {
    expect(timeOfDay(0)).toBe("00:00");
    expect(timeOfDay(13 * 60 + 45)).toBe("13:45");
  });
});
