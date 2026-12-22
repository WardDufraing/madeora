import { act, fireEvent, screen, waitFor } from "@testing-library/react";

import { renderWithQuery } from "@/test/intl";

import { DraggableBlock, type DragInfo } from "./draggable-block";

const refresh = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh }) }));

const EVENT_ID = "00000000-0000-4000-8000-000000000001";
const info: DragInfo = {
  eventId: EVENT_ID,
  title: "Deep work",
  on: null,
  date: "2026-11-19",
  startMinute: 11 * 60 + 15,
  duration: 60,
  gridMinutes: 14 * 60,
  origin: 7 * 60,
  formats: { timeZone: "UTC", dateFormat: "ymd-dash", timeFormat: "24h", locale: "en" },
};

const detail = (canEdit: boolean) => ({
  event: {
    id: EVENT_ID,
    homeId: null,
    kind: "personal",
    sharedBy: null,
    revision: 3,
    reminder: null,
    displayTimezone: "UTC",
    series: {
      eventId: EVENT_ID,
      on: null,
      kind: "personal",
      sharedBy: null,
      title: "Deep work",
      location: null,
      allDay: false,
      from: "2026-11-19",
      to: "2026-11-19",
      startsAt: "2026-11-19T11:15:00Z",
      endsAt: "2026-11-19T12:15:00Z",
      timezone: "UTC",
      recurring: false,
      changed: false,
      participants: [],
      description: null,
      startsOn: "2026-11-19",
      endsOn: "2026-11-19",
      startTime: "11:15",
      endTime: "12:15",
    },
    repeat: null,
    occurrence: null,
    shares: [],
    canEdit,
    canDelete: canEdit,
    exceptions: 0,
  },
});

/** A grid column 14 hours tall at 42px an hour (0.7px a minute), top at y = 100. */
function column(date: string) {
  const el = document.createElement("div");
  el.dataset.testid = "calendar-grid-column";
  el.dataset.date = date;
  el.getBoundingClientRect = () =>
    ({ top: 100, height: 14 * 60 * 0.7, left: 0, width: 100 }) as DOMRect;
  document.body.append(el);
  return el;
}

function setup() {
  const target = column("2026-11-20");
  document.elementsFromPoint = () => [target];
  renderWithQuery(
    <ul>
      <DraggableBlock style={{}} info={info} data-kind="personal" data-source="madeora">
        <button type="button">Deep work</button>
      </DraggableBlock>
    </ul>,
  );
  const block = screen.getByTestId("calendar-timed-event");
  block.getBoundingClientRect = () => ({ top: 100, height: 40, width: 80 }) as DOMRect;
  block.setPointerCapture = vi.fn();
  return block;
}

function drag(block: HTMLElement, toY: number) {
  fireEvent.pointerDown(block, { button: 0, clientX: 10, clientY: 100, pointerId: 1 });
  fireEvent.pointerMove(block, { clientX: 10, clientY: 110, pointerId: 1 });
  fireEvent.pointerMove(block, { clientX: 20, clientY: toY, pointerId: 1 });
  return () => {
    fireEvent.pointerUp(block, { pointerId: 1 });
  };
}

afterEach(() => {
  document.querySelectorAll("[data-testid=calendar-grid-column]").forEach((el) => {
    el.remove();
  });
  vi.restoreAllMocks();
  refresh.mockClear();
});

describe("DraggableBlock", () => {
  it("shows a moving copy with the new time and fades the original", () => {
    const block = setup();
    // 100 + 0.7 * 420 minutes (07:00 + 7h = 14:00) = 394 → grabbed at the top, so 14:00.
    drag(block, 394);
    expect(block).toHaveAttribute("data-dragging", "true");
    expect(screen.getByTestId("calendar-drag-ghost")).toHaveTextContent("14:00 – 15:00");
  });

  it("saves the dropped time and day with the event's own revision", async () => {
    const calls: { url: string; init?: RequestInit }[] = [];
    vi.stubGlobal(
      "fetch",
      vi.fn((url: string, init?: RequestInit) => {
        calls.push({ url, ...(init ? { init } : {}) });
        return Promise.resolve(
          Response.json(init?.method === "PATCH" ? { ok: true } : detail(true)),
        );
      }),
    );
    const block = setup();
    drag(block, 394)();
    await waitFor(() => {
      expect(calls.some((call) => call.init?.method === "PATCH")).toBe(true);
    });
    const patch = calls.find((call) => call.init?.method === "PATCH");
    const body = JSON.parse(patch?.init?.body as string) as {
      revision: number;
      scope: null;
      event: { startsOn: string; endsOn: string; startTime: string; endTime: string };
    };
    expect(body.revision).toBe(3);
    expect(body.scope).toBeNull();
    expect(body.event).toMatchObject({
      startsOn: "2026-11-20",
      endsOn: "2026-11-20",
      startTime: "14:00",
      endTime: "15:00",
    });
  });

  it("says so, and sends nothing, when the person may not edit the event", async () => {
    const fetchMock = vi.fn(() => Promise.resolve(Response.json(detail(false))));
    vi.stubGlobal("fetch", fetchMock);
    const block = setup();
    drag(block, 394)();
    expect(await screen.findByRole("alert")).toBeVisible();
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("refuses, and says so, when the event changed since the page was drawn", async () => {
    const changed = detail(true);
    changed.event.series.startTime = "10:00";
    changed.event.series.endTime = "11:00";
    const fetchMock = vi.fn(() => Promise.resolve(Response.json(changed)));
    vi.stubGlobal("fetch", fetchMock);
    const block = setup();
    drag(block, 394)();
    expect(await screen.findByTestId("calendar-drag-error")).toHaveTextContent(/event/i);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("cancels when released off the grid or with Escape", () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    const block = setup();
    document.elementsFromPoint = () => [];
    drag(block, 394)();
    expect(fetchMock).not.toHaveBeenCalled();
    fireEvent.pointerDown(block, { button: 0, clientX: 10, clientY: 100, pointerId: 2 });
    fireEvent.pointerMove(block, { clientX: 10, clientY: 120, pointerId: 2 });
    expect(block).toHaveAttribute("data-dragging", "true");
    fireEvent.keyDown(document, { key: "Escape" });
    expect(block).not.toHaveAttribute("data-dragging");
  });

  it("on touch, drags only after a long press and scrolls when the finger moves first", () => {
    vi.useFakeTimers();
    const block = setup();
    // Moving before the hold is a scroll: no drag.
    fireEvent.pointerDown(block, {
      button: 0,
      clientX: 10,
      clientY: 100,
      pointerId: 3,
      pointerType: "touch",
    });
    fireEvent.pointerMove(block, { clientX: 10, clientY: 120, pointerId: 3, pointerType: "touch" });
    vi.advanceTimersByTime(400);
    expect(block).not.toHaveAttribute("data-dragging");
    // Resting for the hold starts the drag, and moving then follows the finger.
    fireEvent.pointerDown(block, {
      button: 0,
      clientX: 10,
      clientY: 100,
      pointerId: 4,
      pointerType: "touch",
    });
    act(() => {
      vi.advanceTimersByTime(400);
    });
    expect(block).toHaveAttribute("data-dragging", "true");
    fireEvent.pointerMove(block, { clientX: 10, clientY: 394, pointerId: 4, pointerType: "touch" });
    expect(screen.getByTestId("calendar-drag-ghost")).toHaveTextContent("14:00 – 15:00");
    vi.useRealTimers();
  });

  it("does not save a block dropped where it was, and leaves a click alone", () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    const block = setup();
    fireEvent.pointerDown(block, { button: 0, clientX: 10, clientY: 100, pointerId: 1 });
    fireEvent.pointerUp(block, { pointerId: 1 });
    expect(block).not.toHaveAttribute("data-dragging");
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
