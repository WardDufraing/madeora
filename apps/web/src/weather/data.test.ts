import { readForecast, roundCoordinate, searchPlaces } from "./data";

const forecastBody = {
  current: {
    temperature_2m: 12.4,
    apparent_temperature: 10.1,
    weather_code: 3,
    is_day: 1,
    wind_speed_10m: 18.2,
  },
  daily: {
    time: ["2026-12-05", "2026-12-06"],
    weather_code: [3, 61],
    temperature_2m_max: [13, 11],
    temperature_2m_min: [6, 5],
    precipitation_probability_max: [20, null],
  },
};

afterEach(() => {
  vi.unstubAllGlobals();
});

function stub(response: Response | Error) {
  const fetchMock = vi.fn(() =>
    response instanceof Error ? Promise.reject(response) : Promise.resolve(response),
  );
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

describe("roundCoordinate", () => {
  it("keeps two decimals, so a place is a city and not a house", () => {
    expect(roundCoordinate(51.054342)).toBe(51.05);
    expect(roundCoordinate(-3.7166)).toBe(-3.72);
  });
});

describe("readForecast", () => {
  it("reads the current weather and the days, asking only for rounded coordinates", async () => {
    const fetchMock = stub(Response.json(forecastBody));
    const forecast = await readForecast(51.054342, 3.7166, "celsius");
    expect(forecast?.temperature).toBe(12.4);
    expect(forecast?.isDay).toBe(true);
    expect(forecast?.days).toEqual([
      { date: "2026-12-05", code: 3, high: 13, low: 6, rainChance: 20 },
      { date: "2026-12-06", code: 61, high: 11, low: 5, rainChance: null },
    ]);
    const call = fetchMock.mock.calls[0] as unknown as [string];
    const url = new URL(call[0]);
    expect(url.origin).toBe("https://api.open-meteo.com");
    expect(url.searchParams.get("latitude")).toBe("51.05");
    expect(url.searchParams.get("longitude")).toBe("3.72");
    expect(url.searchParams.get("temperature_unit")).toBe("celsius");
  });

  it("answers null for a service error, bad data or no connection", async () => {
    stub(new Response("nope", { status: 500 }));
    expect(await readForecast(1, 1, "celsius")).toBeNull();
    stub(Response.json({ current: {} }));
    expect(await readForecast(1, 1, "celsius")).toBeNull();
    stub(new Error("offline"));
    expect(await readForecast(1, 1, "fahrenheit")).toBeNull();
  });
});

describe("searchPlaces", () => {
  it("returns named places with rounded coordinates", async () => {
    const fetchMock = stub(
      Response.json({
        results: [
          {
            name: "Ghent",
            latitude: 51.05432,
            longitude: 3.71667,
            admin1: "Flanders",
            country: "Belgium",
          },
        ],
      }),
    );
    expect(await searchPlaces("Ghent", "en")).toEqual([
      { name: "Ghent, Flanders, Belgium", latitude: 51.05, longitude: 3.72 },
    ]);
    const call = fetchMock.mock.calls[0] as unknown as [string];
    expect(new URL(call[0]).origin).toBe("https://geocoding-api.open-meteo.com");
  });

  it("returns nothing when nothing matches or the service fails", async () => {
    stub(Response.json({}));
    expect(await searchPlaces("zzzz", "en")).toEqual([]);
    stub(new Response("x", { status: 503 }));
    expect(await searchPlaces("Ghent", "en")).toEqual([]);
    stub(new Error("offline"));
    expect(await searchPlaces("Ghent", "en")).toEqual([]);
  });
});
