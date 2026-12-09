import { act, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { NextIntlClientProvider } from "next-intl";

import type { MyHome } from "@/homes/types";
import { axeViolations } from "@/test/axe";
import { dictionaries, renderWithIntl } from "@/test/intl";

import { ContextSwitcher } from "./context-switcher";

const navigation = vi.hoisted(() => ({
  pathname: "/",
  refresh: vi.fn(),
  prefetch: vi.fn<(href: string) => void>(),
}));
vi.mock("next/navigation", () => ({
  usePathname: () => navigation.pathname,
  useRouter: () => ({ refresh: navigation.refresh, prefetch: navigation.prefetch }),
}));

const HOME_A = "6f2c1f0e-1d7a-4b8e-9c55-2b2f6b0a0001";
const HOME_B = "6f2c1f0e-1d7a-4b8e-9c55-2b2f6b0a0002";
const homes: MyHome[] = [
  { id: HOME_A, name: "Thuis", timeZone: "Europe/Brussels", role: "owner" },
  // A right-to-left name: rendered isolated, so it cannot reorder the role next to it.
  { id: HOME_B, name: "\u{5D1}\u{5D9}\u{5EA}", timeZone: "Asia/Jerusalem", role: "member" },
];

beforeEach(() => {
  navigation.pathname = "/";
  navigation.refresh.mockReset();
  navigation.prefetch.mockReset();
});

describe("ContextSwitcher", () => {
  it("names the Personal context with zero Homes and still offers Create and Join a Home", async () => {
    const user = userEvent.setup();
    renderWithIntl(<ContextSwitcher homes={[]} />);
    const button = screen.getByRole("button", { name: "Current context: Personal" });
    expect(button).toHaveAttribute("aria-expanded", "false");

    await user.click(button);
    expect(button).toHaveAttribute("aria-expanded", "true");
    const list = screen.getByRole("navigation", { name: "Switch context" });
    expect(
      within(list)
        .getAllByRole("link")
        .map((link) => link.textContent),
    ).toEqual(["Personal Current", "Create a Home", "Join a Home"]);
    expect(within(list).getByRole("link", { name: /Personal/ })).toHaveAttribute(
      "href",
      "/?context=personal",
    );
  });

  it("closes and moves focus to the page after a context is chosen (S09-L5)", async () => {
    const user = userEvent.setup();
    renderWithIntl(
      <>
        <ContextSwitcher homes={homes} />
        <main id="main" tabIndex={-1}>
          Page
        </main>
      </>,
    );
    const button = screen.getByRole("button", { name: "Current context: Personal" });
    await user.click(button);
    const link = screen.getByRole("link", { name: "Thuis Owner" });
    // Keep jsdom from trying to load the address; the app router handles it in a browser.
    link.addEventListener("click", (event) => {
      event.preventDefault();
    });
    await user.click(link);
    expect(button).toHaveAttribute("aria-expanded", "false");
    await vi.waitFor(() => {
      expect(screen.getByRole("main")).toHaveFocus();
    });
  });

  it("lists every Home with the person's role there, and links to each", async () => {
    const user = userEvent.setup();
    renderWithIntl(<ContextSwitcher homes={homes} />);
    await user.click(screen.getByRole("button", { name: "Current context: Personal" }));
    const list = screen.getByRole("navigation", { name: "Switch context" });
    expect(within(list).getByRole("link", { name: "Thuis Owner" })).toHaveAttribute(
      "href",
      `/homes/${HOME_A}`,
    );
    const rtl = within(list).getByRole("link", { name: /Member/ });
    expect(rtl).toHaveAttribute("href", `/homes/${HOME_B}`);
    expect(rtl.querySelector("bdi")).toHaveTextContent("\u{5D1}\u{5D9}\u{5EA}");
  });

  it("names the open Home and marks it current", async () => {
    navigation.pathname = `/homes/${HOME_A}`;
    const user = userEvent.setup();
    renderWithIntl(<ContextSwitcher homes={homes} />);
    await user.click(screen.getByRole("button", { name: "Current context: Thuis" }));
    expect(screen.getByRole("link", { name: "Thuis Owner, current" })).toHaveAttribute(
      "aria-current",
      "page",
    );
    // Opening a fresh list does not re-render the whole layout (it would race the navigation).
    expect(navigation.refresh).not.toHaveBeenCalled();
  });

  it("prefetches every context when opened, so a choice shows its page at once", async () => {
    const user = userEvent.setup();
    renderWithIntl(<ContextSwitcher homes={homes} />);
    await user.click(screen.getByRole("button", { name: "Current context: Personal" }));
    expect(navigation.prefetch.mock.calls.map(([href]) => href)).toEqual([
      "/?context=personal",
      `/homes/${HOME_A}`,
      `/homes/${HOME_B}`,
    ]);
  });

  it("asks the server for the list on opening only once it is old", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    try {
      const user = userEvent.setup({ advanceTimers: (ms) => void vi.advanceTimersByTime(ms) });
      renderWithIntl(<ContextSwitcher homes={homes} />);
      const button = screen.getByRole("button", { name: "Current context: Personal" });
      await user.click(button);
      await user.click(button);
      expect(navigation.refresh).not.toHaveBeenCalled();
      vi.advanceTimersByTime(61_000);
      await user.click(button);
      expect(navigation.refresh).toHaveBeenCalledTimes(1);
    } finally {
      vi.useRealTimers();
    }
  });

  it("does not show a pending state for the page already open or for Create/Join", async () => {
    navigation.pathname = "/homes/new";
    const user = userEvent.setup();
    renderWithIntl(<ContextSwitcher homes={homes} />);
    await user.click(screen.getByRole("button", { name: /Current context/ }));
    const create = screen.getByRole("link", { name: "Create a Home" });
    create.addEventListener("click", (event) => {
      event.preventDefault();
    });
    await user.click(create);
    expect(screen.getByRole("button", { name: /Current context/ })).toHaveAttribute(
      "aria-busy",
      "false",
    );
  });

  it("ends the pending state when the new page has opened", async () => {
    const user = userEvent.setup();
    const view = renderWithIntl(<ContextSwitcher homes={homes} />);
    await user.click(screen.getByRole("button", { name: "Current context: Personal" }));
    const link = screen.getByRole("link", { name: "Thuis Owner" });
    link.addEventListener("click", (event) => {
      event.preventDefault();
    });
    await user.click(link);
    expect(screen.getByRole("button", { name: /Thuis/ })).toHaveAttribute("aria-busy", "true");
    navigation.pathname = `/homes/${HOME_A}`;
    view.rerender(
      <NextIntlClientProvider locale="en" messages={dictionaries.en} timeZone="UTC">
        <ContextSwitcher homes={homes} />
      </NextIntlClientProvider>,
    );
    expect(screen.getByRole("button", { name: "Current context: Thuis" })).toHaveAttribute(
      "aria-busy",
      "false",
    );
  });

  it("shows the chosen context at once, and goes back to the real one if it never opens", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    try {
      const user = userEvent.setup({ advanceTimers: (ms) => void vi.advanceTimersByTime(ms) });
      renderWithIntl(<ContextSwitcher homes={homes} />);
      await user.click(screen.getByRole("button", { name: "Current context: Personal" }));
      const link = screen.getByRole("link", { name: "Thuis Owner" });
      link.addEventListener("click", (event) => {
        event.preventDefault();
      });
      await user.click(link);
      const button = screen.getByRole("button", { name: /Thuis/ });
      expect(button).toHaveAttribute("aria-busy", "true");
      expect(screen.getByRole("status")).toHaveTextContent("Opening Thuis…");
      // The navigation failed or was superseded: the button tells the truth again.
      await act(async () => {
        await vi.advanceTimersByTimeAsync(13_000);
      });
      expect(screen.getByRole("button", { name: "Current context: Personal" })).toHaveAttribute(
        "aria-busy",
        "false",
      );
      expect(screen.getByRole("status")).toBeEmptyDOMElement();
    } finally {
      vi.useRealTimers();
    }
  });

  it("asks the server for the list again once when the open Home is not in it", () => {
    navigation.pathname = "/homes/6f2c1f0e-1d7a-4b8e-9c55-2b2f6b0a0003";
    renderWithIntl(<ContextSwitcher homes={homes} />);
    expect(navigation.refresh).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("button", { name: "Current context: Home" })).toBeInTheDocument();
  });

  it("closes with Escape and returns focus to the button", async () => {
    const user = userEvent.setup();
    renderWithIntl(<ContextSwitcher homes={homes} />);
    const button = screen.getByRole("button", { name: "Current context: Personal" });
    await user.click(button);
    await user.tab();
    expect(screen.getByRole("link", { name: /Personal/ })).toHaveFocus();
    await user.keyboard("{Escape}");
    expect(button).toHaveAttribute("aria-expanded", "false");
    expect(button).toHaveFocus();
    expect(screen.queryByRole("navigation", { name: "Switch context" })).not.toBeInTheDocument();
  });

  it("closes when focus leaves it", async () => {
    const user = userEvent.setup();
    renderWithIntl(
      <>
        <ContextSwitcher homes={[]} />
        <button type="button">Elsewhere</button>
      </>,
    );
    const button = screen.getByRole("button", { name: "Current context: Personal" });
    await user.click(button);
    // Personal, Create a Home, Join a Home, then out.
    await user.tab();
    await user.tab();
    await user.tab();
    await user.tab();
    expect(screen.getByRole("button", { name: "Elsewhere" })).toHaveFocus();
    expect(button).toHaveAttribute("aria-expanded", "false");
  });

  it("says when the Homes could not be loaded", async () => {
    const user = userEvent.setup();
    renderWithIntl(<ContextSwitcher homes={null} />);
    await user.click(screen.getByRole("button", { name: "Current context: Personal" }));
    expect(screen.getByText(/couldn't be loaded/)).toBeInTheDocument();
  });

  it("is in Dutch for a Dutch interface, with Dutch role names", async () => {
    const user = userEvent.setup();
    renderWithIntl(<ContextSwitcher homes={homes} />, "nl");
    await user.click(screen.getByRole("button", { name: "Huidige omgeving: Persoonlijk" }));
    expect(screen.getByRole("link", { name: "Thuis Eigenaar" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Een Home aanmaken" })).toBeInTheDocument();
  });

  it("has no axe violations, open or closed", async () => {
    const user = userEvent.setup();
    const { container } = renderWithIntl(<ContextSwitcher homes={homes} />);
    expect(await axeViolations(container)).toEqual([]);
    await user.click(screen.getByRole("button", { name: "Current context: Personal" }));
    expect(await axeViolations(container)).toEqual([]);
  });
});
