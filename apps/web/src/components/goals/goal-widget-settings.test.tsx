import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { screen } from "@testing-library/react";

import type * as goalApi from "@/goals/api";
import { goalList, goalSeriesDetail, goalSummary, GOAL } from "@/goals/testing";
import { renderWithIntl } from "@/test/intl";

import { GoalProgressWidgetSettings } from "./goal-widget-settings";

const send = vi.hoisted(() => vi.fn());
vi.mock("@/goals/api", async (importOriginal) => ({
  ...(await importOriginal<typeof goalApi>()),
  sendGoalRequest: send,
}));

const PERIOD = "6f2c1f0e-1d7a-4b8e-9c55-2b2f6b0a0099";

function show(active: ReturnType<typeof goalList>): void {
  send.mockImplementation((_method: string, url: string) =>
    Promise.resolve({
      list: url.includes("view=completed")
        ? goalList({ goals: [], counts: { active: 0, completed: 0, archived: 0 } })
        : active,
    }),
  );
  renderWithIntl(
    <QueryClientProvider client={new QueryClient()}>
      <GoalProgressWidgetSettings config={{ goalId: null }} homeId={null} onChange={vi.fn()} />
    </QueryClientProvider>,
  );
}

describe("GoalProgressWidgetSettings", () => {
  it("offers the achieved current period of a recurring goal", async () => {
    const open = goalSeriesDetail();
    const series = goalSeriesDetail({
      title: "Read daily",
      current: open.current && { ...open.current, id: PERIOD, status: "achieved" },
    });
    show(goalList({ goals: [goalSummary({ id: GOAL, title: "Run 100 km" })], series: [series] }));
    expect(await screen.findByRole("option", { name: /Read daily/ })).toHaveValue(PERIOD);
    expect(screen.getByRole("option", { name: /Run 100 km/ })).toBeInTheDocument();
  });

  it("does not list a still-open period twice", async () => {
    const series = goalSeriesDetail({ title: "Read daily" });
    show(goalList({ goals: [goalSummary({ id: GOAL, title: "Read daily" })], series: [series] }));
    await screen.findByRole("option", { name: "Read daily" });
    expect(screen.getAllByRole("option", { name: /Read daily/ })).toHaveLength(1);
  });
});
