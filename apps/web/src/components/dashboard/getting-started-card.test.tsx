import { render, screen, within } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";

import messages from "@/i18n/messages/en.json";
import { axeViolations } from "@/test/axe";

import { GettingStartedCard, type GettingStartedCardProps } from "./getting-started-card";

function setup(props: GettingStartedCardProps) {
  return render(
    <NextIntlClientProvider locale="en" messages={messages}>
      <GettingStartedCard {...props} />
    </NextIntlClientProvider>,
  );
}

describe("GettingStartedCard", () => {
  it("offers every open step as a link and never creates a Home by itself", async () => {
    const { container } = setup({ hasName: false, hasAccent: false, hasHome: false });
    expect(screen.getByRole("link", { name: "Add your name" })).toHaveAttribute(
      "href",
      "/settings#profile",
    );
    expect(screen.getByRole("link", { name: "Pick your accent colour" })).toHaveAttribute(
      "href",
      "/settings#appearance",
    );
    expect(screen.getByRole("link", { name: "Create a Home" })).toHaveAttribute(
      "href",
      "/homes/new",
    );
    expect(screen.getByRole("link", { name: "Join a Home" })).toHaveAttribute(
      "href",
      "/homes/join",
    );
    expect(await axeViolations(container)).toEqual([]);
  });

  it("shows finished steps as done, in words, and drops their link", () => {
    setup({ hasName: true, hasAccent: false, hasHome: true });
    const steps = screen.getByTestId("getting-started-steps");
    expect(within(steps).queryByRole("link", { name: "Add your name" })).not.toBeInTheDocument();
    expect(within(steps).getByText(/Add your name/)).toHaveTextContent("(done)");
    expect(
      within(steps).getByRole("link", { name: "Pick your accent colour" }),
    ).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Create a Home" })).not.toBeInTheDocument();
  });

  it("disappears once every step is done", () => {
    const { container } = setup({ hasName: true, hasAccent: true, hasHome: true });
    expect(container).toBeEmptyDOMElement();
  });
});
