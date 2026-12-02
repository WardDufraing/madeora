import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { RecipeCover } from "./recipe-cover";

describe("RecipeCover without a photo (UI review #28)", () => {
  it("is a slim banner showing the recipe's initial, not a large empty frame", () => {
    render(<RecipeCover fileId={null} size="hero" name="  soep van de dag" />);
    const banner = screen.getByTestId("recipe-cover-placeholder");
    expect(banner).toHaveClass("h-16");
    expect(banner).not.toHaveClass("aspect-[16/9]");
    expect(banner).toHaveTextContent("S");
  });

  it("falls back to the icon when the recipe has no name", () => {
    render(<RecipeCover fileId={null} size="card" name={null} />);
    const banner = screen.getByTestId("recipe-cover-placeholder");
    expect(banner.querySelector("svg")).not.toBeNull();
    expect(banner.querySelector("span")).toBeNull();
  });
});
