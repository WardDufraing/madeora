import { afterEach, describe, expect, it, vi } from "vitest";

import { moveEventToDate } from "./move-event";

const EVENT = "6f2c1f0e-1d7a-4b8e-9c55-2b2f6b0a0050";
const series = {
  eventId: EVENT,
  on: null,
  kind: "personal",
  sharedBy: null,
  title: "Dentist",
  location: null,
  allDay: false,
  from: "2026-12-22",
  to: "2026-12-22",
  startsAt: null,
  endsAt: null,
  timezone: "Europe/Brussels",
  recurring: false,
  changed: false,
  participants: [],
  description: null,
  startsOn: "2026-12-22",
  endsOn: "2026-12-22",
  startTime: "09:30",
  endTime: "10:00",
};
const detail = (over: Record<string, unknown> = {}) => ({
  event: {
    id: EVENT,
    homeId: null,
    kind: "personal",
    sharedBy: null,
    revision: 7,
    reminder: null,
    displayTimezone: "Europe/Brussels",
    series,
    occurrence: null,
    repeat: null,
    shares: [],
    canEdit: true,
    canDelete: true,
    exceptions: 0,
    ...over,
  },
});
const item = { eventId: EVENT, title: "Dentist", on: null, date: "2026-12-22" };

afterEach(() => {
  vi.restoreAllMocks();
});

describe("moveEventToDate", () => {
  it("changes only the date, keeping the times, with the event's current revision", async () => {
    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(Response.json(detail()))
      .mockResolvedValueOnce(Response.json({ revision: 8 }));
    await moveEventToDate(item, null, "2026-12-24");
    const [url, init] = fetchMock.mock.calls[1] ?? [];
    expect(url).toBe(`/api/v1/calendar/events/${EVENT}`);
    expect(init?.method).toBe("PATCH");
    expect(JSON.parse(typeof init?.body === "string" ? init.body : "{}")).toMatchObject({
      revision: 7,
      scope: null,
      event: { startsOn: "2026-12-24", endsOn: "2026-12-24", startTime: "09:30", endTime: "10:00" },
    });
  });

  it("refuses when the person may not edit it", async () => {
    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(Response.json(detail({ canEdit: false })));
    await expect(moveEventToDate(item, null, "2026-12-24")).rejects.toMatchObject({
      failure: "notPermitted",
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("refuses when someone changed the event since it was shown", async () => {
    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(
        Response.json(
          detail({ series: { ...series, startsOn: "2026-12-23", endsOn: "2026-12-23" } }),
        ),
      );
    await expect(moveEventToDate(item, null, "2026-12-24")).rejects.toMatchObject({
      failure: "stale",
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
