import { render, screen } from "@testing-library/react";

import { WidgetFrame } from "./dashboard-grid";

describe("WidgetFrame", () => {
  it("names the article after the widget and shows its title as a level 2 heading", () => {
    render(
      <WidgetFrame widget={{ title: "Tasks", unavailable: false }}>
        <p>Body</p>
      </WidgetFrame>,
    );
    expect(screen.getByRole("article", { name: "Tasks" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 2, name: "Tasks" })).toBeInTheDocument();
    expect(screen.getByText("Body")).toBeInTheDocument();
  });

  it("keeps every action link as wide as its label", () => {
    render(
      <WidgetFrame widget={{ title: "Habits", unavailable: false }}>
        <span className="link-action">Open</span>
      </WidgetFrame>,
    );
    expect(screen.getByText("Open").parentElement?.className).toContain("[&_.link-action]:w-fit");
  });

  it("scrolls its body by default and clips it when the widget must not scroll", () => {
    const { rerender } = render(
      <WidgetFrame widget={{ title: "Tasks", unavailable: false }}>
        <p>Body</p>
      </WidgetFrame>,
    );
    expect(screen.getByText("Body").parentElement?.className).toContain("overflow-auto");
    rerender(
      <WidgetFrame widget={{ title: "Weather", unavailable: false }} scroll={false}>
        <p>Body</p>
      </WidgetFrame>,
    );
    const body = screen.getByText("Body").parentElement;
    expect(body?.className).toContain("overflow-hidden");
    expect(body?.className).not.toContain("overflow-auto");
  });

  it("shows the module icon decoratively and reveals actions only when asked", () => {
    const { rerender } = render(
      <WidgetFrame
        widget={{ title: "Tasks", unavailable: false }}
        icon={<svg data-testid="icon" />}
        actions={<button type="button">Menu</button>}
        revealActions
      >
        Body
      </WidgetFrame>,
    );
    expect(screen.getByTestId("icon").parentElement).toHaveAttribute("aria-hidden", "true");
    expect(screen.getByRole("button", { name: "Menu" }).parentElement?.className).toContain(
      "group-hover/card",
    );
    rerender(
      <WidgetFrame
        widget={{ title: "Tasks", unavailable: false }}
        actions={<button type="button">Menu</button>}
      >
        Body
      </WidgetFrame>,
    );
    expect(screen.getByRole("button", { name: "Menu" }).parentElement?.className).not.toContain(
      "group-hover/card",
    );
  });

  it("makes the title a link only when the widget has a page to open", () => {
    const { rerender } = render(
      <WidgetFrame widget={{ title: "Tasks", unavailable: false }} titleHref="/tasks">
        Body
      </WidgetFrame>,
    );
    const heading = screen.getByRole("heading", { level: 2, name: "Tasks" });
    expect(screen.getByRole("link", { name: "Tasks" })).toHaveAttribute("href", "/tasks");
    expect(heading).toContainElement(screen.getByRole("link", { name: "Tasks" }));
    rerender(<WidgetFrame widget={{ title: "Tasks", unavailable: false }}>Body</WidgetFrame>);
    expect(screen.queryByRole("link", { name: "Tasks" })).not.toBeInTheDocument();
  });
});
