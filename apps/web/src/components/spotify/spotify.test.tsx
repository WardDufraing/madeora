// S52: the Spotify widget's player and the disconnect step, as a person uses them.
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { axeViolations } from "@/test/axe";
import { renderWithQuery } from "@/test/intl";

import type { PlayerView } from "./spotify-api";
import { SpotifyDisconnectButton } from "./spotify-disconnect";
import { SpotifyPlayer } from "./spotify-player";

const router = vi.hoisted(() => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => router }));

const USER = "0c0a0000-0000-4000-8000-000000000001";
const fetchMock = vi.fn<typeof fetch>();
const answer = (status: number, body: unknown) =>
  Promise.resolve(new Response(JSON.stringify(body), { status }));

const playing: PlayerView = {
  status: "playing",
  playback: {
    isPlaying: true,
    title: "Morning Song",
    byline: "The Band",
    imageUrl: "https://i.scdn.co/image/abc",
    deviceName: "Kitchen speaker",
    progressMs: 0,
    durationMs: 1000,
  },
};

beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal("fetch", fetchMock);
});
afterEach(() => {
  vi.unstubAllGlobals();
  router.replace.mockClear();
  router.refresh.mockClear();
});

describe("SpotifyPlayer", () => {
  it("shows what plays, with named controls, and passes axe", async () => {
    const { container } = renderWithQuery(<SpotifyPlayer userId={USER} initial={playing} />);
    expect(screen.getByText("Morning Song")).toBeInTheDocument();
    expect(screen.getByText("The Band")).toBeInTheDocument();
    expect(screen.getByText("Playing on Kitchen speaker")).toBeInTheDocument();
    expect(screen.getByRole("group", { name: "Playback controls" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Pause" })).toBeEnabled();
    expect(screen.getByRole("button", { name: "Next track" })).toBeEnabled();
    expect(await axeViolations(container)).toEqual([]);
  });

  it("sends the control and explains a missing device", async () => {
    const user = userEvent.setup();
    fetchMock.mockReturnValue(answer(409, { outcome: "no_device" }));
    renderWithQuery(<SpotifyPlayer userId={USER} initial={{ ...playing, status: "paused" }} />);
    await user.click(screen.getByRole("button", { name: "Play" }));
    await waitFor(() => {
      expect(screen.getByRole("status")).toHaveTextContent("No active Spotify device");
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] ?? [];
    expect(url).toBe("/api/v1/integrations/spotify/player");
    expect(init?.method).toBe("POST");
    expect(init?.body).toBe(JSON.stringify({ action: "play" }));
  });

  it("explains Premium", async () => {
    const user = userEvent.setup();
    fetchMock.mockReturnValue(answer(409, { outcome: "premium_required" }));
    renderWithQuery(<SpotifyPlayer userId={USER} initial={playing} />);
    await user.click(screen.getByRole("button", { name: "Next track" }));
    await waitFor(() => {
      expect(screen.getByRole("status")).toHaveTextContent("needs Spotify Premium");
    });
  });

  it("shows idle with only play available", () => {
    renderWithQuery(<SpotifyPlayer userId={USER} initial={{ status: "idle" }} />);
    expect(screen.getByTestId("spotify-idle")).toHaveTextContent("Nothing is playing");
    expect(screen.getByRole("button", { name: "Next track" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Play" })).toBeEnabled();
  });

  it("points to settings when not connected or expired, in Dutch too", () => {
    const { unmount } = renderWithQuery(
      <SpotifyPlayer userId={USER} initial={{ status: "not_connected" }} />,
    );
    expect(screen.getByRole("link", { name: "Open Spotify settings" })).toHaveAttribute(
      "href",
      "/settings/spotify",
    );
    const box = screen.getByTestId("spotify-not-connected");
    expect(box).toHaveClass("items-center", "justify-center", "text-center");
    expect(box.querySelector("svg")).toHaveAttribute("aria-hidden", "true");
    unmount();
    renderWithQuery(<SpotifyPlayer userId={USER} initial={{ status: "expired" }} />, "nl");
    expect(screen.getByTestId("spotify-not-connected").querySelector("svg")).not.toBeNull();
    expect(screen.getByText(/Spotify vraagt je opnieuw te koppelen/)).toBeInTheDocument();
  });

  it("states unavailable, not allowed and failed in words", () => {
    const { unmount } = renderWithQuery(
      <SpotifyPlayer userId={USER} initial={{ status: "not_allowed" }} />,
    );
    expect(screen.getByText("Spotify is only available for adult accounts.")).toBeInTheDocument();
    unmount();
    renderWithQuery(<SpotifyPlayer userId={USER} initial={{ status: "failed" }} />);
    expect(screen.getByText(/could not be reached/)).toBeInTheDocument();
  });
});

describe("SpotifyDisconnectButton", () => {
  it("asks first, links to Spotify's apps page, then disconnects", async () => {
    const user = userEvent.setup();
    fetchMock.mockReturnValue(answer(200, { outcome: "disconnected" }));
    const { container } = renderWithQuery(<SpotifyDisconnectButton />);
    await user.click(screen.getByRole("button", { name: "Disconnect Spotify" }));
    expect(fetchMock).not.toHaveBeenCalled();
    expect(screen.getByRole("link", { name: /Spotify's apps page/ })).toHaveAttribute(
      "href",
      "https://www.spotify.com/account/apps/",
    );
    expect(await axeViolations(container)).toEqual([]);
    await user.click(screen.getByRole("button", { name: "Disconnect" }));
    await waitFor(() => {
      expect(router.refresh).toHaveBeenCalled();
    });
    expect(fetchMock.mock.calls[0]?.[1]?.method).toBe("DELETE");
  });

  it("says so when disconnecting fails", async () => {
    const user = userEvent.setup();
    fetchMock.mockReturnValue(answer(500, { error: "failed" }));
    renderWithQuery(<SpotifyDisconnectButton />);
    await user.click(screen.getByRole("button", { name: "Disconnect Spotify" }));
    await user.click(screen.getByRole("button", { name: "Disconnect" }));
    expect(await screen.findByText("Disconnecting failed. Please try again.")).toBeInTheDocument();
  });
});
