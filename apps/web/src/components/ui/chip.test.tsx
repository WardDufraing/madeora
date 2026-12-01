import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { axeViolations } from "@/test/axe";

import { Chip, FilterChip } from "./chip";

describe("Chip", () => {
  it("is plain text without a remove handler", () => {
    render(<Chip>Kitchen</Chip>);
    expect(screen.getByText("Kitchen")).toBeInTheDocument();
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });

  it("removes through a named button", async () => {
    const onRemove = vi.fn();
    const { container } = render(
      <Chip onRemove={onRemove} removeLabel="Remove filter: Kitchen">
        Kitchen
      </Chip>,
    );
    await userEvent.click(screen.getByRole("button", { name: "Remove filter: Kitchen" }));
    expect(onRemove).toHaveBeenCalledOnce();
    expect(await axeViolations(container)).toEqual([]);
  });
});

describe("FilterChip", () => {
  it("toggles and reports its state without relying on colour", async () => {
    const onToggle = vi.fn();
    const { rerender, container } = render(
      <FilterChip selected={false} onToggle={onToggle}>
        Mine
      </FilterChip>,
    );
    const chip = screen.getByRole("button", { name: "Mine" });
    expect(chip).toHaveAttribute("aria-pressed", "false");
    await userEvent.click(chip);
    expect(onToggle).toHaveBeenCalledOnce();
    rerender(
      <FilterChip selected onToggle={onToggle}>
        Mine
      </FilterChip>,
    );
    expect(screen.getByRole("button", { name: "Mine" })).toHaveAttribute("aria-pressed", "true");
    expect(container.querySelector("svg")).not.toBeNull();
    expect(await axeViolations(container)).toEqual([]);
  });
});
