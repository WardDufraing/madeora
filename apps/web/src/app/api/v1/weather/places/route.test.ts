import { GET } from "./route";

interface Identity {
  current: { userId: string } | null;
}
const identity = vi.hoisted((): Identity => ({ current: { userId: "user-a" } }));
const search = vi.hoisted(() => vi.fn());

vi.mock("@/auth/identity", () => ({
  getVerifiedIdentity: () => Promise.resolve(identity.current),
}));
vi.mock("next-intl/server", () => ({ getLocale: () => Promise.resolve("nl") }));
vi.mock("@/weather/data", () => ({ searchPlaces: search }));

const request = (q?: string) =>
  new Request(`https://madeora.test/api/v1/weather/places${q === undefined ? "" : `?q=${q}`}`);

beforeEach(() => {
  identity.current = { userId: `user-${String(Math.random())}` };
  search.mockReset();
  search.mockResolvedValue([{ name: "Gent", latitude: 51.05, longitude: 3.72 }]);
});

describe("GET /api/v1/weather/places", () => {
  it("refuses people who are not signed in, without calling the service", async () => {
    identity.current = null;
    expect((await GET(request("Gent"))).status).toBe(401);
    expect(search).not.toHaveBeenCalled();
  });

  it("refuses a missing, short or overlong name", async () => {
    expect((await GET(request())).status).toBe(400);
    expect((await GET(request("G"))).status).toBe(400);
    expect((await GET(request("x".repeat(61)))).status).toBe(400);
    expect(search).not.toHaveBeenCalled();
  });

  it("returns the places for the page's language and is never cached", async () => {
    const response = await GET(request("Gent"));
    expect(response.status).toBe(200);
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    expect(await response.json()).toEqual({
      places: [{ name: "Gent", latitude: 51.05, longitude: 3.72 }],
    });
    expect(search).toHaveBeenCalledWith("Gent", "nl");
  });
});

describe("GET /api/v1/weather/places limit", () => {
  it("answers 429 after too many searches by one person, and not for another person", async () => {
    identity.current = { userId: "busy" };
    for (let index = 0; index < 12; index += 1) {
      expect((await GET(request("Gent"))).status).toBe(200);
    }
    const refused = await GET(request("Gent"));
    expect(refused.status).toBe(429);
    expect(refused.headers.get("Retry-After")).toBe("30");
    identity.current = { userId: "someone-else" };
    expect((await GET(request("Gent"))).status).toBe(200);
  });
});
