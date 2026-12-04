import { render } from "@testing-library/react";

import WelcomePage from "./page";

const mocks = vi.hoisted(() => ({
  redirect: vi.fn((to: string) => {
    throw new Error(`redirect:${to}`);
  }),
  prefs: vi.fn(),
  homes: vi.fn(),
}));
vi.mock("next/navigation", () => ({ redirect: mocks.redirect, useRouter: () => ({}) }));
vi.mock("@/auth/identity", () => ({ requireIdentity: () => Promise.resolve({ userId: "u1" }) }));
vi.mock("@/preferences/account", () => ({ getStoredPreferences: mocks.prefs }));
vi.mock("@/homes/server", () => ({ listMyHomes: mocks.homes }));
vi.mock("@/preferences/server", () => ({
  getEffectiveTimeZone: () => Promise.resolve({ timeZone: "Europe/Amsterdam" }),
}));
vi.mock("@/components/welcome/welcome-wizard", () => ({
  WelcomeWizard: () => <p>wizard</p>,
}));

describe("welcome page", () => {
  it("shows the wizard to an account with no name and no Home", async () => {
    mocks.prefs.mockResolvedValue({ displayName: null, accentColor: null });
    mocks.homes.mockResolvedValue({ status: "ok", homes: [] });
    const { getByText } = render(await WelcomePage());
    expect(getByText("wizard")).toBeInTheDocument();
  });

  it("sends an account that already has a name to the dashboard", async () => {
    mocks.prefs.mockResolvedValue({ displayName: "Sam", accentColor: null });
    mocks.homes.mockResolvedValue({ status: "ok", homes: [] });
    await expect(WelcomePage()).rejects.toThrow("redirect:/");
  });

  it("sends an account that already has a Home to the dashboard", async () => {
    mocks.prefs.mockResolvedValue({ displayName: null, accentColor: null });
    mocks.homes.mockResolvedValue({ status: "ok", homes: [{ id: "h1", name: "Home" }] });
    await expect(WelcomePage()).rejects.toThrow("redirect:/");
  });

  it("fails closed when the Homes cannot be read", async () => {
    mocks.prefs.mockResolvedValue({ displayName: null, accentColor: null });
    mocks.homes.mockResolvedValue({ status: "unavailable" });
    await expect(WelcomePage()).rejects.toThrow("redirect:/");
  });
});
