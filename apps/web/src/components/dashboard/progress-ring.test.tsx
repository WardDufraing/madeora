import { render, screen } from "@testing-library/react";

import { ProgressRing } from "./progress-ring";

describe("ProgressRing", () => {
  it("prints the value it stands for and hides the drawing from assistive technology", () => {
    const { container } = render(<ProgressRing fraction={0.4}>40%</ProgressRing>);
    expect(screen.getByText("40%")).toBeInTheDocument();
    expect(container.querySelector("svg")).toHaveAttribute("aria-hidden", "true");
    expect(screen.getByTestId("progress-ring")).toHaveAttribute("data-fraction", "0.400");
  });

  it("stops the arc at 100% and treats a negative or invalid value as empty", () => {
    const { rerender } = render(<ProgressRing fraction={1.7}>x</ProgressRing>);
    expect(screen.getByTestId("progress-ring")).toHaveAttribute("data-fraction", "1.000");
    rerender(<ProgressRing fraction={-1}>x</ProgressRing>);
    expect(screen.getByTestId("progress-ring")).toHaveAttribute("data-fraction", "0.000");
    rerender(<ProgressRing fraction={Number.NaN}>x</ProgressRing>);
    expect(screen.getByTestId("progress-ring")).toHaveAttribute("data-fraction", "0.000");
  });

  it("draws no arc at zero", () => {
    const { container } = render(<ProgressRing fraction={0}>0%</ProgressRing>);
    expect(container.querySelectorAll("circle")).toHaveLength(1);
  });
});
