import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { vi } from "vitest";

import { axeViolations } from "@/test/axe";

import { ChoreMoreMenu } from "./chore-more-menu";

const push = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));

describe("ChoreMoreMenu", () => {
  it("opens the secondary pages as menu items and goes to the chosen one", async () => {
    push.mockClear();
    const { container } = render(
      <ChoreMoreMenu
        label="More chore pages"
        items={[
          {
            id: "approvals",
            label: "Review queue (2 waiting)",
            href: "/homes/h1/chores/approvals",
          },
          { id: "history", label: "History", href: "/homes/h1/chores/history" },
        ]}
      />,
    );
    await userEvent.click(screen.getByRole("button", { name: "More chore pages" }));
    expect(screen.getAllByRole("menuitem").map((item) => item.textContent)).toEqual([
      "Review queue (2 waiting)",
      "History",
    ]);
    expect(await axeViolations(container)).toEqual([]);
    await userEvent.click(screen.getByRole("menuitem", { name: "History" }));
    expect(push).toHaveBeenCalledWith("/homes/h1/chores/history");
  });
});
