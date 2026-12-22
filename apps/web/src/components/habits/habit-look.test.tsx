// Opt-in ready-made habits and their own widgets: the glass (water) and the book (reading).
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { ToastProvider } from "@/components/ui/toast";
import { HABIT, numericHabitDetail, numericHabitSummary } from "@/habits/testing";
import { axeViolations } from "@/test/axe";
import { renderWithQuery } from "@/test/intl";

import { HabitSuggestions } from "./habit-suggestions";
import { HabitProgressWidgetBody } from "./habit-widget-body";

const router = vi.hoisted(() => ({ refresh: vi.fn(), push: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => router, usePathname: () => "/habits" }));

const CONTRIBUTION = "6f2c1f0e-1d7a-4b8e-9c55-2b2f6b0a00c1";
const fetchMock = vi.fn<typeof fetch>();
const reply = (body: unknown) =>
  Promise.resolve(
    new Response(JSON.stringify(body), {
      status: 200,
      headers: { "content-type": "application/json" },
    }),
  );
const bodyOf = (init: RequestInit | undefined): Record<string, unknown> =>
  typeof init?.body === "string" ? (JSON.parse(init.body) as Record<string, unknown>) : {};

beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal("fetch", fetchMock);
});
afterEach(() => {
  vi.unstubAllGlobals();
});

function withToasts(ui: React.ReactElement) {
  return renderWithQuery(
    <ToastProvider regionLabel="Notifications" dismissLabel="Dismiss">
      {ui}
    </ToastProvider>,
  );
}

function baseProgress() {
  const progress = numericHabitSummary().progress;
  if (!progress) throw new Error("fixture has no progress");
  return progress;
}

const glasses = () =>
  numericHabitDetail({
    tracking: {
      ...numericHabitSummary().tracking,
      unit: "glasses",
      target: 8,
      quickAdds: [1],
    },
    progress: { ...baseProgress(), total: 4, target: 8, unit: "glasses" },
  });

describe("the water widget", () => {
  it("shows the glass, 4 /8 and dots, adds one glass and takes it back", async () => {
    const user = userEvent.setup();
    fetchMock.mockImplementation((input, init) => {
      const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
      if (url.includes("/contributions/")) return reply({ outcome: "undone" });
      if (url.includes("/contributions")) {
        return reply({
          outcome: "added",
          contributionId: CONTRIBUTION,
          completedNow: false,
          streakBefore: 0,
          milestone: null,
          habit: null,
        });
      }
      return init?.method === "GET" || !init?.method ? reply({ habit: glasses() }) : reply({});
    });
    const { container } = withToasts(<HabitProgressWidgetBody initialHabit={glasses()} />);
    expect(screen.getByTestId("habit-look-widget")).toHaveAttribute("data-look", "glass");
    expect(screen.getByTestId("habit-progress-text")).toHaveTextContent("4 / 8 glasses");
    expect(screen.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "4");
    expect(await axeViolations(container)).toEqual([]);
    // Nothing of this person's to take back yet.
    expect(screen.getByTestId("habit-look-minus")).toBeDisabled();
    await user.click(screen.getByTestId("habit-look-plus"));
    expect(bodyOf(fetchMock.mock.calls[0]?.[1])).toMatchObject({ quantity: "1", source: "widget" });
    await waitFor(() => {
      expect(screen.getByTestId("habit-look-minus")).toBeEnabled();
    });
    await user.click(screen.getByTestId("habit-look-minus"));
    const patch = fetchMock.mock.calls.find(([, init]) => init?.method === "PATCH");
    expect(bodyOf(patch?.[1])).toMatchObject({ action: "undo" });
  });

  it("keeps the plain meter for a habit without a look", () => {
    withToasts(
      <HabitProgressWidgetBody
        initialHabit={numericHabitDetail({
          tracking: { ...numericHabitSummary().tracking, unit: "min", target: 30, quickAdds: [10] },
        })}
      />,
    );
    expect(screen.queryByTestId("habit-look-widget")).not.toBeInTheDocument();
  });

  it("shows the book for pages with its quick-adds", () => {
    withToasts(
      <HabitProgressWidgetBody
        initialHabit={numericHabitDetail({
          tracking: {
            ...numericHabitSummary().tracking,
            unit: "pages",
            target: 20,
            quickAdds: [5, 10],
          },
          progress: { ...baseProgress(), total: 10, target: 20, unit: "pages" },
        })}
      />,
    );
    expect(screen.getByTestId("habit-look-widget")).toHaveAttribute("data-look", "book");
    expect(screen.getAllByTestId("habit-look-more")).toHaveLength(1);
  });
});

describe("ready-made habits", () => {
  const props = {
    homeId: null,
    today: "2026-12-22",
    weekStart: "monday",
    timeZone: "Europe/Brussels",
  } as const;

  it("creates nothing until Add, then creates the daily water habit in glasses", async () => {
    const user = userEvent.setup();
    fetchMock.mockImplementation(() => reply({ habit: { id: HABIT } }));
    withToasts(<HabitSuggestions habits={[]} {...props} />);
    expect(fetchMock).not.toHaveBeenCalled();
    await user.click(screen.getByRole("button", { name: "Add the habit Drink water" }));
    const [url, init] = fetchMock.mock.calls[0] ?? [];
    expect(url).toBe("/api/v1/habits");
    expect(bodyOf(init)).toMatchObject({
      name: "Drink water",
      homeId: null,
      schedule: { kind: "daily" },
      timeZone: "Europe/Brussels",
      tracking: { unit: "glasses", unitKind: "preset", target: 8 },
    });
  });

  it("offers only what no habit covers yet, and nothing when both exist", () => {
    const water = numericHabitSummary({
      tracking: { ...numericHabitSummary().tracking, unit: "glasses", target: 8, quickAdds: [1] },
    });
    const { unmount } = withToasts(<HabitSuggestions habits={[water]} {...props} />);
    expect(screen.queryByTestId("habit-suggestion-water")).not.toBeInTheDocument();
    expect(screen.getByTestId("habit-suggestion-reading")).toBeVisible();
    unmount();
    const pages = numericHabitSummary({
      tracking: { ...numericHabitSummary().tracking, unit: "pages", target: 20, quickAdds: [5] },
    });
    withToasts(<HabitSuggestions habits={[water, pages]} {...props} />);
    expect(screen.queryByTestId("habit-suggestions")).not.toBeInTheDocument();
  });
});

describe("accessibility of the new parts", () => {
  it("has no axe violations in the suggestions and the book widget", async () => {
    const { container } = withToasts(
      <>
        <HabitSuggestions
          habits={[]}
          homeId={null}
          today="2026-12-22"
          weekStart="monday"
          timeZone="Europe/Brussels"
        />
        <HabitProgressWidgetBody
          initialHabit={numericHabitDetail({
            tracking: {
              ...numericHabitSummary().tracking,
              unit: "pages",
              target: 20,
              quickAdds: [5, 10],
            },
          })}
        />
      </>,
    );
    expect(await axeViolations(container)).toEqual([]);
  });
});
