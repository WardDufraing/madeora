import { render, screen } from "@testing-library/react";

import { WidgetLayout, WidgetPinned, WidgetScroll } from "./widget-layout";

describe("WidgetLayout", () => {
  it("keeps pinned parts at their size and lets only the list scroll", () => {
    render(
      <WidgetLayout data-testid="layout">
        <WidgetPinned>
          <p>Notice</p>
        </WidgetPinned>
        <WidgetScroll>
          <p>Row</p>
        </WidgetScroll>
        <WidgetPinned>
          <button type="button">Open</button>
        </WidgetPinned>
      </WidgetLayout>,
    );
    expect(screen.getByTestId("layout").className).toContain("min-h-0");
    expect(screen.getByText("Notice").parentElement?.className).toContain("shrink-0");
    expect(screen.getByText("Open").parentElement?.className).toContain("shrink-0");
    const list = screen.getByText("Row").parentElement?.className;
    expect(list).toContain("overflow-y-auto");
    expect(list).toContain("min-h-0");
  });
});
