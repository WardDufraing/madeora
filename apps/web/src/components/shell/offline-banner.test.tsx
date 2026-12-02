import { act, render, screen } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";

import messages from "@/i18n/messages/en.json";

import { OfflineBanner } from "./offline-banner";

function setOnline(value: boolean) {
  Object.defineProperty(window.navigator, "onLine", { value, configurable: true });
  window.dispatchEvent(new Event(value ? "online" : "offline"));
}

describe("OfflineBanner", () => {
  afterEach(() => {
    setOnline(true);
  });

  it("appears when the device goes offline and leaves when it is back", () => {
    render(
      <NextIntlClientProvider locale="en" messages={messages}>
        <OfflineBanner />
      </NextIntlClientProvider>,
    );
    expect(screen.queryByTestId("offline-banner")).not.toBeInTheDocument();
    act(() => {
      setOnline(false);
    });
    expect(screen.getByRole("status")).toHaveTextContent(/offline/i);
    act(() => {
      setOnline(true);
    });
    expect(screen.queryByTestId("offline-banner")).not.toBeInTheDocument();
  });
});
