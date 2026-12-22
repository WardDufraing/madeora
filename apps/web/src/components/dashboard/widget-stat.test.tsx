import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { WidgetStat } from "./widget-stat";

describe("WidgetStat", () => {
  it("reads as one sentence: the number, then its label", () => {
    render(<WidgetStat value={7} label="items to buy" data-testid="stat" />);
    expect(screen.getByTestId("stat")).toHaveTextContent("7 items to buy");
  });

  it("is one link to the module page when it has a destination", () => {
    render(<WidgetStat value={3} label="tasks to do" href="/tasks" />);
    expect(screen.getByRole("link", { name: "3 tasks to do" })).toHaveAttribute("href", "/tasks");
  });

  it("reads the unit and the total as part of the number", () => {
    render(<WidgetStat value={4} total={8} label="done today" data-testid="stat" />);
    expect(screen.getByTestId("stat")).toHaveTextContent("4/8 done today");
  });
});
