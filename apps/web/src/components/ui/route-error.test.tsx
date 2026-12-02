import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { NextIntlClientProvider } from "next-intl";
import { vi } from "vitest";

import messages from "@/i18n/messages/en.json";

import { RouteError } from "./route-error";

describe("RouteError", () => {
  it("offers Try again and never shows the error message", async () => {
    const reset = vi.fn();
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    const error = Object.assign(new Error("secret internal detail"), { digest: "abc123" });
    render(
      <NextIntlClientProvider locale="en" messages={messages}>
        <RouteError error={error} reset={reset} />
      </NextIntlClientProvider>,
    );
    expect(screen.getByRole("alert")).toBeInTheDocument();
    expect(screen.queryByText(/secret internal detail/)).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(reset).toHaveBeenCalledTimes(1);
    expect(spy).toHaveBeenCalledWith("route error", "abc123");
    spy.mockRestore();
  });
});
