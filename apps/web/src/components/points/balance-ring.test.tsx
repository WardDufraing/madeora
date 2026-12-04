import { render, screen } from "@testing-library/react";

import { axeViolations } from "@/test/axe";

import { BalanceRing } from "./balance-ring";

vi.mock("next-intl/server", async () => {
  const { createTranslator } = await import("next-intl");
  const { default: en } = await import("@/i18n/messages/en.json");
  return {
    getTranslations: (namespace: string) =>
      Promise.resolve(
        createTranslator({ locale: "en", messages: en, namespace: namespace as "Points" }),
      ),
  };
});

describe("BalanceRing (U19)", () => {
  it("fills towards the next reward and says how many points are still needed", async () => {
    const { container } = render(
      await BalanceRing({
        available: 30,
        goal: {
          kind: "next",
          reward: { id: "r", name: "Ice cream", cost: 50, block: null },
          needed: 20,
          ratio: 0.6,
        },
        rewardsHref: "/homes/h/rewards",
      }),
    );
    expect(screen.getByTestId("progress-ring")).toHaveAttribute("data-fraction", "0.600");
    expect(screen.getByTestId("points-balance-ring")).toHaveTextContent("30");
    expect(screen.getByTestId("points-balance-goal")).toHaveTextContent(
      "20 more points for Ice cream",
    );
    expect(screen.getByText("30 of 50 points")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "See rewards" })).toHaveAttribute(
      "href",
      "/homes/h/rewards",
    );
    expect(await axeViolations(container)).toEqual([]);
  });

  it("is full when every reward is affordable", async () => {
    render(
      await BalanceRing({
        available: 120,
        goal: { kind: "ready", count: 2, ratio: 1 },
        rewardsHref: "/homes/h/rewards",
      }),
    );
    expect(screen.getByTestId("progress-ring")).toHaveAttribute("data-fraction", "1.000");
    expect(screen.getByTestId("points-balance-goal")).toHaveTextContent(
      "You have enough points for 2 rewards",
    );
  });
});
