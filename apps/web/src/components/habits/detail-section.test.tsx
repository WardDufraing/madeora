import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { DetailSection } from "./detail-section";

function stubMatchMedia(matches: boolean) {
  vi.stubGlobal(
    "matchMedia",
    vi.fn().mockImplementation(() => ({
      matches,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    })),
  );
}

function renderSection() {
  return render(
    <DetailSection headingId="insights-heading" title="Insights">
      <p>Completion 63%</p>
    </DetailSection>,
  );
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("DetailSection", () => {
  it("is open on a larger screen and names its section by the heading", () => {
    stubMatchMedia(false);
    renderSection();
    expect(screen.getByRole("region", { name: "Insights" })).toBeInTheDocument();
    expect(screen.getByText("Insights").closest("details")).toHaveAttribute("open");
    expect(screen.getByText("Completion 63%")).toBeVisible();
  });

  it("is open when the browser cannot report its width", () => {
    vi.stubGlobal("matchMedia", undefined);
    renderSection();
    expect(screen.getByText("Insights").closest("details")).toHaveAttribute("open");
  });

  it("starts closed on a phone and opens and closes on the person's choice", async () => {
    stubMatchMedia(true);
    const user = userEvent.setup();
    renderSection();
    const details = screen.getByText("Insights").closest("details");
    expect(details).not.toHaveAttribute("open");
    await user.click(screen.getByText("Insights"));
    expect(details).toHaveAttribute("open");
    await user.click(screen.getByText("Insights"));
    expect(details).not.toHaveAttribute("open");
  });
});
