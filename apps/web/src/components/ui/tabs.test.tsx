import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, it } from "vitest";

import { axeViolations } from "@/test/axe";

import { Tabs, type TabItem } from "./tabs";

const items: readonly TabItem[] = [
  { id: "today", label: "Today", count: 3 },
  { id: "soon", label: "Soon", count: 0 },
  { id: "all", label: "All" },
];

function Harness({ variant = "segmented" }: { variant?: "segmented" | "underline" }) {
  const [value, setValue] = useState("today");
  return (
    <Tabs label="Task views" items={items} value={value} onChange={setValue} variant={variant} />
  );
}

describe("Tabs", () => {
  it("marks the selected tab and shows counts as badges, not in the label", () => {
    render(<Harness />);
    expect(screen.getByRole("tablist", { name: "Task views" })).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: "Today 3" })).toHaveAttribute("aria-selected", "true");
    expect(screen.getByRole("tab", { name: "Soon 0" })).toHaveAttribute("aria-selected", "false");
    expect(screen.getByRole("tab", { name: "All" })).toBeInTheDocument();
  });

  it("selects on click and keeps one tab stop", async () => {
    const user = userEvent.setup();
    render(<Harness />);
    await user.click(screen.getByRole("tab", { name: "All" }));
    expect(screen.getByRole("tab", { name: "All" })).toHaveAttribute("aria-selected", "true");
    expect(screen.getByRole("tab", { name: "All" })).toHaveAttribute("tabindex", "0");
    expect(screen.getByRole("tab", { name: "Today 3" })).toHaveAttribute("tabindex", "-1");
  });

  it("moves with arrow keys, wraps and supports Home and End", async () => {
    const user = userEvent.setup();
    render(<Harness />);
    screen.getByRole("tab", { name: "Today 3" }).focus();
    await user.keyboard("{ArrowRight}");
    expect(screen.getByRole("tab", { name: "Soon 0" })).toHaveFocus();
    expect(screen.getByRole("tab", { name: "Soon 0" })).toHaveAttribute("aria-selected", "true");
    await user.keyboard("{End}");
    expect(screen.getByRole("tab", { name: "All" })).toHaveFocus();
    await user.keyboard("{ArrowRight}");
    expect(screen.getByRole("tab", { name: "Today 3" })).toHaveFocus();
    await user.keyboard("{ArrowLeft}");
    expect(screen.getByRole("tab", { name: "All" })).toHaveFocus();
    await user.keyboard("{Home}");
    expect(screen.getByRole("tab", { name: "Today 3" })).toHaveFocus();
  });

  it("keeps the first tab reachable when the value matches nothing", () => {
    render(<Tabs label="Views" items={items} value="missing" onChange={() => undefined} />);
    expect(screen.getByRole("tab", { name: "Today 3" })).toHaveAttribute("tabindex", "0");
  });

  it.each(["segmented", "underline"] as const)("has no axe violations (%s)", async (variant) => {
    const { container } = render(<Harness variant={variant} />);
    expect(await axeViolations(container)).toEqual([]);
  });
});
