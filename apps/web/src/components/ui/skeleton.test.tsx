import { render, screen } from "@testing-library/react";

import { axeViolations } from "@/test/axe";

import { PageSkeleton, Skeleton } from "./skeleton";

describe("Skeleton", () => {
  it("is hidden from assistive technology and stops pulsing under reduced motion", () => {
    const { container } = render(<Skeleton />);
    const block = container.querySelector("[data-skeleton]");
    expect(block).toHaveAttribute("aria-hidden", "true");
    expect(block?.className).toContain("motion-reduce:animate-none");
  });

  it("PageSkeleton is a busy status with a readable label and no violations", async () => {
    const { container } = render(<PageSkeleton label="Loading…" />);
    const status = screen.getByRole("status");
    expect(status).toHaveAttribute("aria-busy", "true");
    expect(status).toHaveTextContent("Loading…");
    expect(await axeViolations(container)).toEqual([]);
  });
});
