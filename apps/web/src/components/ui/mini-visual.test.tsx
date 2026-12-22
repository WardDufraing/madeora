import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { MiniBars, MiniDots, MiniProgressBar } from "./mini-visual";
import { RoundButton } from "./round-button";

describe("mini visuals", () => {
  it("each is one image with a text label", () => {
    render(
      <>
        <MiniProgressBar value={4} max={8} label="4 of 8 done" />
        <MiniDots value={3} total={5} label="3 of 5 days" />
        <MiniBars values={[1, 0, 3]} label="Last 3 days" />
      </>,
    );
    expect(screen.getByRole("img", { name: "4 of 8 done" })).toBeInTheDocument();
    expect(screen.getByRole("img", { name: "3 of 5 days" }).children).toHaveLength(5);
    expect(screen.getByRole("img", { name: "Last 3 days" }).children).toHaveLength(3);
  });

  it("a progress bar never overflows or divides by zero", () => {
    render(<MiniProgressBar value={9} max={0} label="none" />);
    expect(screen.getByRole("img", { name: "none" }).firstElementChild).toHaveStyle({
      width: "0%",
    });
  });
});

describe("RoundButton", () => {
  it("is named by its label and clickable", () => {
    render(<RoundButton label="Add one">+</RoundButton>);
    expect(screen.getByRole("button", { name: "Add one" })).toBeEnabled();
  });
});
