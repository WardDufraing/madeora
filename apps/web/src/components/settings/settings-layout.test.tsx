import { act, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { axeViolations } from "@/test/axe";
import { renderWithIntl } from "@/test/intl";

import { SettingsGroup, SettingsLayout } from "./settings-layout";

const sections = [
  { id: "profile", label: "Account" },
  { id: "appearance", label: "Appearance" },
  { id: "security", label: "Security and privacy" },
];

function renderLayout() {
  return renderWithIntl(
    <SettingsLayout sections={sections}>
      <SettingsGroup id="profile" label="Account">
        <p>Name</p>
      </SettingsGroup>
      <SettingsGroup id="appearance" label="Appearance">
        <p>Theme</p>
      </SettingsGroup>
      <SettingsGroup id="security" label="Security and privacy">
        <p>Password</p>
      </SettingsGroup>
    </SettingsLayout>,
  );
}

const group = (id: string) => document.getElementById(id) as HTMLElement;
const isShown = (id: string) => group(id).className.split(" ").includes("block");
const isHidden = (id: string) => !isShown(id) && !group(id).className.includes("lg:block");
const nav = () => screen.getByRole("navigation", { name: "Settings sections" });

describe("SettingsLayout", () => {
  afterEach(() => {
    window.history.replaceState(null, "", window.location.pathname);
  });

  it("lists every category as a link and keeps all of them in the page", () => {
    renderLayout();
    expect(nav().querySelector('a[href="#security"]')).toHaveTextContent("Security and privacy");
    expect(group("security")).toHaveTextContent("Password");
  });

  it("shows the first category on wide screens and the list alone on narrow ones", () => {
    renderLayout();
    expect(group("profile").className).toContain("hidden lg:block");
    expect(isHidden("appearance")).toBe(true);
    // Visually first on wide screens, but nothing is announced as current until one is chosen.
    expect(nav().querySelector('a[href="#profile"]')).toHaveAttribute("data-current", "true");
    expect(nav().querySelector("[aria-current]")).toBeNull();
    expect(screen.queryByTestId("settings-back")).toBeNull();
  });

  it("shows only the category named by the address, and marks only that one current", () => {
    window.location.hash = "#security";
    renderLayout();
    expect(isShown("security")).toBe(true);
    expect(isHidden("profile")).toBe(true);
    expect(isHidden("appearance")).toBe(true);
    expect(nav().querySelectorAll("[aria-current]")).toHaveLength(1);
    expect(nav().querySelector('a[href="#security"]')).toHaveAttribute("aria-current", "location");
    expect(screen.getByTestId("settings-back")).toBeInTheDocument();
  });

  it("changes category when the address changes, with one current item at a time", () => {
    renderLayout();
    act(() => {
      window.location.hash = "#appearance";
      window.dispatchEvent(new HashChangeEvent("hashchange"));
    });
    expect(isShown("appearance")).toBe(true);
    act(() => {
      window.location.hash = "#security";
      window.dispatchEvent(new HashChangeEvent("hashchange"));
    });
    expect(isShown("security")).toBe(true);
    expect(isHidden("appearance")).toBe(true);
    expect(nav().querySelectorAll("[aria-current]")).toHaveLength(1);
  });

  it("falls back to the list for an unknown or malformed address", () => {
    window.location.hash = "#%";
    renderLayout();
    expect(group("profile").className).toContain("hidden lg:block");
    act(() => {
      window.location.hash = "#nothing";
      window.dispatchEvent(new HashChangeEvent("hashchange"));
    });
    expect(group("profile").className).toContain("hidden lg:block");
  });

  it("treats the sign-in methods anchor as part of Security and privacy", () => {
    window.location.hash = "#sign-in-methods";
    renderLayout();
    expect(isShown("security")).toBe(true);
  });

  it.each([
    ["#uiterlijk", "appearance"],
    ["#profiel", "profile"],
    ["#beveiliging", "security"],
  ])("accepts the Dutch anchor %s", (hash, id) => {
    window.location.hash = hash;
    renderLayout();
    expect(isShown(id)).toBe(true);
  });

  it("goes back to the list from a category", async () => {
    const user = userEvent.setup();
    window.location.hash = "#security";
    renderLayout();
    await user.click(screen.getByTestId("settings-back"));
    expect(window.location.hash).toBe("");
    expect(screen.queryByTestId("settings-back")).toBeNull();
    expect(isHidden("security")).toBe(true);
  });

  it("names the open category and moves focus to it when chosen", () => {
    renderLayout();
    expect(screen.getByRole("group", { name: "Appearance" })).toBe(group("appearance"));
    act(() => {
      window.location.hash = "#appearance";
      window.dispatchEvent(new HashChangeEvent("hashchange"));
    });
    expect(document.getElementById("appearance-label")).toHaveFocus();
  });

  it("has no axe violations", async () => {
    const { container } = renderLayout();
    expect(await axeViolations(container)).toEqual([]);
  });
});
