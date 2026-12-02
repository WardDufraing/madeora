import { act, render, screen } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { axeViolations } from "@/test/axe";

import { celebrateCreation, CREATION_REWARD_MS, CreationRewardHost } from "./creation-reward";

const messages = {
  Components: {
    creationReward: { home: "Home ready", goal: "Goal created", recipe: "Recipe saved" },
  },
};

function renderHost() {
  return render(
    <NextIntlClientProvider locale="en" messages={messages}>
      <CreationRewardHost />
    </NextIntlClientProvider>,
  );
}

describe("CreationRewardHost", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it("shows nothing until something is created", () => {
    renderHost();
    expect(screen.getByRole("status")).toBeEmptyDOMElement();
  });

  it.each([
    ["home", "Home ready"],
    ["goal", "Goal created"],
    ["recipe", "Recipe saved"],
  ] as const)("shows a polite status for a created %s and leaves by itself", (kind, text) => {
    renderHost();
    act(() => {
      celebrateCreation(kind);
    });
    expect(screen.getByRole("status")).toHaveTextContent(text);
    act(() => {
      vi.advanceTimersByTime(CREATION_REWARD_MS);
    });
    expect(screen.getByRole("status")).toBeEmptyDOMElement();
  });

  it("has no accessibility violations", async () => {
    vi.useRealTimers();
    const view = renderHost();
    act(() => {
      celebrateCreation("goal");
    });
    expect(await axeViolations(view.container)).toEqual([]);
  });

  it("restarts the timer when another thing is created and never takes focus", () => {
    renderHost();
    act(() => {
      celebrateCreation("goal");
    });
    act(() => {
      vi.advanceTimersByTime(CREATION_REWARD_MS - 100);
      celebrateCreation("recipe");
    });
    act(() => {
      vi.advanceTimersByTime(200);
    });
    expect(screen.getByRole("status")).toHaveTextContent("Recipe saved");
    expect(document.body).toHaveFocus();
  });

  it("stops listening after unmount", () => {
    const view = renderHost();
    view.unmount();
    expect(() => {
      celebrateCreation("home");
    }).not.toThrow();
  });
});
