import { render, screen } from "@testing-library/react";

import { axeViolations } from "@/test/axe";

vi.mock("next-intl/server", async () => {
  const { createTranslator } = await import("next-intl");
  const { default: en } = await import("@/i18n/messages/en.json");
  return {
    getTranslations: (namespace: string) =>
      Promise.resolve(createTranslator({ locale: "en", messages: en, namespace } as never)),
  };
});

import Loading from "./loading";

describe("the signed-in loading state", () => {
  it("is a busy status with a readable label and no violations", async () => {
    const { container } = render(await Loading());
    const status = screen.getByRole("status");
    expect(status).toHaveAttribute("aria-busy", "true");
    expect(status).toHaveTextContent("Loading the page…");
    expect(await axeViolations(container)).toEqual([]);
  });
});
