import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { axeViolations } from "@/test/axe";
import { renderWithIntl } from "@/test/intl";

import { HomeMenu } from "./home-menu";

describe("HomeMenu", () => {
  it("keeps the Home links closed until asked, and closes on Escape", async () => {
    const user = userEvent.setup();
    renderWithIntl(
      <HomeMenu badge={2}>
        <button type="button">Members</button>
      </HomeMenu>,
    );
    const button = screen.getByRole("button", { name: /Home menu/ });
    expect(button).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryByRole("button", { name: "Members" })).not.toBeInTheDocument();

    await user.click(button);
    expect(button).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByRole("button", { name: "Members" })).toBeVisible();

    await user.keyboard("{Escape}");
    expect(button).toHaveAttribute("aria-expanded", "false");
    expect(button).toHaveFocus();
  });

  it("shows the waiting count on the button and has no axe violations open", async () => {
    const user = userEvent.setup();
    const { container } = renderWithIntl(
      <HomeMenu badge={3}>
        <button type="button">Members</button>
      </HomeMenu>,
    );
    expect(screen.getByRole("button", { name: /Home menu/ })).toHaveAccessibleName(
      /3 requests waiting/,
    );
    await user.click(screen.getByRole("button", { name: /Home menu/ }));
    expect(await axeViolations(container)).toEqual([]);
  });
});
