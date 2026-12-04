import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { axeViolations } from "@/test/axe";
import { renderWithQuery } from "@/test/intl";

import { WelcomeWizard } from "./welcome-wizard";

const router = vi.hoisted(() => ({ refresh: vi.fn(), push: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => router }));

const fetchMock = vi.fn<typeof fetch>();
const bodyOf = (init: RequestInit | undefined): unknown =>
  JSON.parse(typeof init?.body === "string" ? init.body : "null") as unknown;

beforeEach(() => {
  fetchMock.mockReset();
  fetchMock.mockImplementation(() => Promise.resolve(Response.json({ preferences: {} })));
  vi.stubGlobal("fetch", fetchMock);
});
afterEach(() => {
  vi.unstubAllGlobals();
  router.refresh.mockClear();
});

const setup = () =>
  renderWithQuery(
    <WelcomeWizard
      initialAccent={null}
      defaultTimeZone="Europe/Amsterdam"
      timeZoneChoices={["Europe/Amsterdam"]}
    />,
  );

describe("WelcomeWizard", () => {
  it("saves the name and the accent, then offers the Home step, without refreshing the page", async () => {
    const user = userEvent.setup();
    const { container } = setup();
    expect(screen.getByTestId("welcome-step")).toHaveTextContent("Step 1 of 3");
    await user.type(screen.getByRole("textbox", { name: /Display name/ }), "  Sam  ");
    await user.click(screen.getByRole("button", { name: "Continue" }));
    expect(await screen.findByText("Pick your accent colour")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Pick your accent colour" })).toHaveFocus();
    expect(bodyOf(fetchMock.mock.calls[0]?.[1])).toEqual({ displayName: "Sam" });

    await user.click(screen.getByRole("radio", { name: "Teal" }));
    await user.click(screen.getByRole("button", { name: "Continue" }));
    expect(await screen.findByText("Set up a Home")).toBeInTheDocument();
    expect(bodyOf(fetchMock.mock.calls[1]?.[1])).toEqual({ accentColor: "#0d9488" });
    expect(screen.getByRole("link", { name: "Join a Home" })).toHaveAttribute(
      "href",
      "/homes/join",
    );
    expect(screen.getByRole("link", { name: "Do this later" })).toHaveAttribute("href", "/");
    expect(router.refresh).not.toHaveBeenCalled();
    expect(await axeViolations(container)).toEqual([]);
  });

  it("lets every step be skipped and saves nothing", async () => {
    const user = userEvent.setup();
    setup();
    await user.click(screen.getByRole("button", { name: "Skip this step" }));
    await user.click(screen.getByRole("button", { name: "Skip this step" }));
    expect(await screen.findByText("Set up a Home")).toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("stays on the step and says so when saving fails", async () => {
    fetchMock.mockImplementation(() => Promise.resolve(new Response("{}", { status: 500 })));
    const user = userEvent.setup();
    setup();
    await user.type(screen.getByRole("textbox", { name: /Display name/ }), "Sam");
    await user.click(screen.getByRole("button", { name: "Continue" }));
    expect(await screen.findByRole("alert")).toBeInTheDocument();
    expect(screen.getByTestId("welcome-step")).toHaveTextContent("Step 1 of 3");
  });
});
