import { render, screen } from "@testing-library/react";

import { widgetRegistry } from "@/dashboard/widgets";
import { axeViolations } from "@/test/axe";

import { WeatherWidget } from "./weather-widget";

const forecast = vi.hoisted((): { current: unknown } => ({ current: null }));

vi.mock("next-intl/server", async () => {
  const { createTranslator } = await import("next-intl");
  const { default: en } = await import("@/i18n/messages/en.json");
  return {
    getLocale: () => Promise.resolve("en"),
    getTranslations: (namespace: string) =>
      Promise.resolve(
        createTranslator({ locale: "en", messages: en, namespace: namespace as "Dashboard" }),
      ),
  };
});
vi.mock("@/weather/data", () => ({ readForecast: () => Promise.resolve(forecast.current) }));

const empty = widgetRegistry.weather.config.parse({});
const ghent = { ...empty, place: { name: "Ghent, Belgium", latitude: 51.05, longitude: 3.72 } };

describe("WeatherWidget", () => {
  it("asks for a place when none is chosen", async () => {
    render(await WeatherWidget({ config: empty }));
    expect(screen.getByText("Choose a place in settings.")).toBeTruthy();
  });

  it("shows the weather now and the next days in words, with the credit link", async () => {
    forecast.current = {
      temperature: 12.4,
      apparent: 10.1,
      code: 61,
      isDay: true,
      windKmh: 18.2,
      days: [
        { date: "2026-12-05", code: 61, high: 13, low: 6, rainChance: 70 },
        { date: "2026-12-06", code: 0, high: 9, low: 2, rainChance: null },
      ],
    };
    const { container } = render(await WeatherWidget({ config: ghent }));
    expect(screen.getByTestId("weather-now").textContent).toBe("12°Rain");
    expect(container.querySelector("[data-weather-kind=rain]")).not.toBeNull();
    expect(screen.getByText(/Feels like 10° · wind 18 km\/h/).textContent).toContain(
      "70% chance of rain",
    );
    expect(screen.getByText(/Clear/)).toBeTruthy();
    const credit = screen.getByRole("link", { name: "Weather data by Open-Meteo.com" });
    expect(credit.getAttribute("rel")).toContain("noopener");
    expect(await axeViolations(container)).toEqual([]);
  });

  it("shows one line in the compact layout and today only outside the week layout", async () => {
    forecast.current = {
      temperature: 3.2,
      apparent: 1,
      code: 0,
      isDay: false,
      windKmh: 5,
      days: [
        { date: "2026-12-05", code: 0, high: 5, low: 1, rainChance: null },
        { date: "2026-12-06", code: 3, high: 9, low: 2, rainChance: null },
      ],
    };
    const compact = render(await WeatherWidget({ config: { ...ghent, layout: "compact" } }));
    expect(screen.getByTestId("weather-now").textContent).toContain("3°");
    expect(compact.container.querySelector("[data-weather-kind]")).not.toBeNull();
    expect(screen.queryByText(/Feels like/)).toBeNull();
    expect(screen.getByText("Ghent, Belgium")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Weather data by Open-Meteo.com" })).toBeTruthy();
    expect(await axeViolations(compact.container)).toEqual([]);
    compact.unmount();
    const today = render(await WeatherWidget({ config: { ...ghent, layout: "today" } }));
    expect(screen.getByText("Ghent, Belgium")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Weather data by Open-Meteo.com" })).toBeTruthy();
    expect(await axeViolations(today.container)).toEqual([]);
    expect(screen.getByText(/Feels like 1°/)).toBeTruthy();
    expect(screen.queryByText("Cloudy")).toBeNull();
    today.unmount();
    render(await WeatherWidget({ config: { ...ghent, layout: "week" } }));
    expect(screen.getByText("Cloudy")).toBeTruthy();
  });

  it("says so in words, with no numbers, when the service does not answer", async () => {
    forecast.current = null;
    render(await WeatherWidget({ config: ghent }));
    expect(
      screen.getByText("The weather for Ghent, Belgium is not available right now."),
    ).toBeTruthy();
    expect(screen.queryByTestId("weather-now")).toBeNull();
  });

  it("draws the week as one row of every day, today first, with a large-today variant in CSS", async () => {
    forecast.current = {
      temperature: 4.2,
      apparent: 1,
      code: 3,
      isDay: true,
      windKmh: 8,
      days: Array.from({ length: 7 }, (_, index) => ({
        date: `2026-12-${String(11 + index).padStart(2, "0")}`,
        code: index % 2 === 0 ? 3 : 61,
        high: 8 + index,
        low: 3 + index,
        rainChance: 79,
      })),
    };
    const { container } = render(await WeatherWidget({ config: ghent }));
    const days = screen.getByTestId("weather-days").querySelectorAll(":scope > li");
    expect(days).toHaveLength(7);
    expect(days[0]?.getAttribute("data-testid")).toBe("weather-today");
    expect(days[0]?.textContent).toContain("Today");
    expect(days[0]?.textContent).toContain("4°");
    // The place, the credit and the data stay; no embedded third-party widget.
    expect(screen.getByText("Ghent, Belgium")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Weather data by Open-Meteo.com" })).toBeTruthy();
    expect(container.querySelector("iframe, script")).toBeNull();
    expect(await axeViolations(container)).toEqual([]);
  });
});
