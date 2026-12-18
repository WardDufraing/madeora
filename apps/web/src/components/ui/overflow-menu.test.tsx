import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { vi } from "vitest";

import { axeViolations } from "@/test/axe";

import { OverflowMenu } from "./overflow-menu";

function setup(onRemove = vi.fn()) {
  const onConfigure = vi.fn();
  render(
    <OverflowMenu
      label="Widget actions: Tasks"
      items={[
        { id: "configure", label: "Configure", onSelect: onConfigure },
        { id: "locked", label: "Resize", onSelect: vi.fn(), disabled: true },
        { id: "remove", label: "Remove", onSelect: onRemove, destructive: true },
      ]}
    />,
  );
  return { onConfigure, onRemove };
}

describe("OverflowMenu", () => {
  it("opens a named menu and focuses the first enabled item", async () => {
    setup();
    const trigger = screen.getByRole("button", { name: "Widget actions: Tasks" });
    expect(trigger).toHaveAttribute("aria-haspopup", "menu");
    await userEvent.click(trigger);
    expect(screen.getByRole("menu", { name: "Widget actions: Tasks" })).toBeInTheDocument();
    expect(screen.getByRole("menuitem", { name: "Configure" })).toHaveFocus();
  });

  it("moves with arrow keys, skips disabled items and wraps", async () => {
    setup();
    await userEvent.click(screen.getByRole("button", { name: "Widget actions: Tasks" }));
    await userEvent.keyboard("{ArrowDown}");
    expect(screen.getByRole("menuitem", { name: "Remove" })).toHaveFocus();
    await userEvent.keyboard("{ArrowDown}");
    expect(screen.getByRole("menuitem", { name: "Configure" })).toHaveFocus();
    await userEvent.keyboard("{End}");
    expect(screen.getByRole("menuitem", { name: "Remove" })).toHaveFocus();
    await userEvent.keyboard("{Home}");
    expect(screen.getByRole("menuitem", { name: "Configure" })).toHaveFocus();
  });

  it("selects an item, closes and returns focus to the button", async () => {
    const { onConfigure } = setup();
    const trigger = screen.getByRole("button", { name: "Widget actions: Tasks" });
    await userEvent.click(trigger);
    await userEvent.keyboard("{Enter}");
    expect(onConfigure).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole("menu")).not.toBeInTheDocument();
    expect(trigger).toHaveFocus();
  });

  it("does not run disabled items", async () => {
    setup();
    await userEvent.click(screen.getByRole("button", { name: "Widget actions: Tasks" }));
    expect(screen.getByRole("menuitem", { name: "Resize" })).toBeDisabled();
  });

  it("closes on Escape with focus back on the button", async () => {
    setup();
    const trigger = screen.getByRole("button", { name: "Widget actions: Tasks" });
    await userEvent.click(trigger);
    await userEvent.keyboard("{Escape}");
    expect(screen.queryByRole("menu")).not.toBeInTheDocument();
    expect(trigger).toHaveFocus();
  });

  it("opens from the keyboard with the arrow keys", async () => {
    setup();
    screen.getByRole("button", { name: "Widget actions: Tasks" }).focus();
    await userEvent.keyboard("{ArrowDown}");
    expect(screen.getByRole("menu")).toBeInTheDocument();
  });

  it("has no accessibility violations open", async () => {
    const { container } = render(
      <OverflowMenu label="Actions" items={[{ id: "a", label: "A", onSelect: vi.fn() }]} />,
    );
    await userEvent.click(screen.getByRole("button", { name: "Actions" }));
    expect(await axeViolations(container)).toEqual([]);
  });

  it("moves an open menu back inside the screen when it would stick out past the start edge", async () => {
    const rect = vi
      .spyOn(HTMLElement.prototype, "getBoundingClientRect")
      .mockReturnValue(DOMRect.fromRect({ x: -60, y: 0, width: 192, height: 120 }));
    try {
      setup();
      await userEvent.click(screen.getByRole("button", { name: "Widget actions: Tasks" }));
      // 60 px off screen plus the 8 px margin.
      expect(screen.getByRole("menu")).toHaveStyle({ translate: "68px 0" });
    } finally {
      rect.mockRestore();
    }
  });

  it("moves an open menu back inside the screen when it would stick out past the end edge", async () => {
    const rect = vi
      .spyOn(HTMLElement.prototype, "getBoundingClientRect")
      .mockReturnValue(DOMRect.fromRect({ x: 250, y: 0, width: 192, height: 120 }));
    Object.defineProperty(document.documentElement, "clientWidth", {
      configurable: true,
      value: 400,
    });
    try {
      setup();
      await userEvent.click(screen.getByRole("button", { name: "Widget actions: Tasks" }));
      // Its end at 442 px goes back to 392 px (8 px inside the 400 px screen).
      expect(screen.getByRole("menu")).toHaveStyle({ translate: "-50px 0" });
    } finally {
      rect.mockRestore();
      Reflect.deleteProperty(document.documentElement, "clientWidth");
    }
  });

  it("leaves a menu that fits where it is", async () => {
    const rect = vi
      .spyOn(HTMLElement.prototype, "getBoundingClientRect")
      .mockReturnValue(DOMRect.fromRect({ x: 20, y: 0, width: 192, height: 120 }));
    Object.defineProperty(document.documentElement, "clientWidth", {
      configurable: true,
      value: 400,
    });
    try {
      setup();
      await userEvent.click(screen.getByRole("button", { name: "Widget actions: Tasks" }));
      expect(screen.getByRole("menu").getAttribute("style")).toBeNull();
    } finally {
      rect.mockRestore();
      Reflect.deleteProperty(document.documentElement, "clientWidth");
    }
  });
});
