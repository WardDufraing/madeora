"use client";

import { PauseIcon, PlayIcon, SkipNextIcon, SkipPreviousIcon, UnlinkIcon } from "@madeora/icons";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { useState } from "react";

import { Button } from "@/components/ui/button";

import { SPOTIFY_PLAYER_ENDPOINT, type PlayerView } from "./spotify-api";

const REFRESH_MS = 15_000;
type Action = "play" | "pause" | "next" | "previous";

async function readPlayer(): Promise<PlayerView> {
  const response = await fetch(SPOTIFY_PLAYER_ENDPOINT, { credentials: "same-origin" });
  if (!response.ok) throw new Error("player_failed");
  return ((await response.json()) as { player: PlayerView }).player;
}

/**
 * The Spotify widget's body (S52): what plays now on the viewer's own Spotify, with previous,
 * play/pause and next. Refreshes every 15 seconds while the page is visible, and right after a
 * control. The query key carries the person's id, so another account's state is never shown from the
 * cache after a sign-in change. Text states every state; the buttons have names.
 */
export function SpotifyPlayer({
  userId,
  initial,
}: {
  readonly userId: string;
  readonly initial: PlayerView;
}) {
  const t = useTranslations("Spotify");
  const queryClient = useQueryClient();
  const key = ["spotify-player", userId] as const;
  const [notice, setNotice] = useState<string | null>(null);
  const player = useQuery({
    queryKey: key,
    queryFn: readPlayer,
    initialData: initial,
    // The server just read it: no second read on mount.
    staleTime: REFRESH_MS,
    refetchInterval: REFRESH_MS,
    refetchOnWindowFocus: true,
    retry: false,
  });
  const control = useMutation({
    mutationFn: async (action: Action) => {
      const response = await fetch(SPOTIFY_PLAYER_ENDPOINT, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
        credentials: "same-origin",
      });
      const body = (await response.json().catch(() => ({}))) as { outcome?: string };
      return body.outcome ?? "failed";
    },
    onSuccess: (outcome) => {
      setNotice(
        outcome === "ok"
          ? null
          : outcome === "no_device"
            ? t("noDevice")
            : outcome === "premium_required"
              ? t("premiumRequired")
              : t("controlFailed"),
      );
    },
    onError: () => {
      setNotice(t("controlFailed"));
    },
    onSettled: () => {
      // Spotify applies a command after a moment; read again shortly after.
      setTimeout(() => {
        void queryClient.invalidateQueries({ queryKey: key });
      }, 600);
    },
  });

  const view = player.data;
  if (view.status === "not_allowed") {
    return <p className="text-helper text-fg-muted">{t("widgetNotAllowed")}</p>;
  }
  if (view.status === "unconfigured") {
    return <p className="text-helper text-fg-muted">{t("widgetUnavailable")}</p>;
  }
  if (view.status === "not_connected" || view.status === "expired") {
    return (
      <div
        className="flex h-full flex-col items-center justify-center gap-4 text-center"
        data-testid="spotify-not-connected"
      >
        <UnlinkIcon size="lg" className="text-fg-muted" />
        <p className="text-helper text-fg-muted">
          {view.status === "expired" ? t("widgetExpired") : t("widgetConnect")}
        </p>
        <Link href="/settings/spotify" className="link-action">
          {t("widgetSettingsLink")}
        </Link>
      </div>
    );
  }
  if (view.status === "failed") {
    return <p className="text-helper text-fg-muted">{t("widgetFailed")}</p>;
  }
  const playing = view.status === "playing";
  const playback = view.status === "playing" || view.status === "paused" ? view.playback : null;
  const busy = control.isPending;
  return (
    <div className="flex flex-col gap-3" data-testid="spotify-player">
      {playback === null ? (
        <p className="text-body text-fg-muted" data-testid="spotify-idle">
          {t("idle")}
        </p>
      ) : (
        <div className="flex min-w-0 items-center gap-3">
          {playback.imageUrl ? (
            // eslint-disable-next-line @next/next/no-img-element -- Spotify's own cover art (i.scdn.co only); next/image would proxy and cache it on our server
            <img
              src={playback.imageUrl}
              alt=""
              width={56}
              height={56}
              className="size-14 shrink-0 rounded-control object-cover"
              referrerPolicy="no-referrer"
            />
          ) : null}
          <div className="min-w-0">
            <p className="truncate text-body font-semibold text-fg" data-testid="spotify-title">
              {playback.title}
            </p>
            <p className="truncate text-helper text-fg-muted">{playback.byline}</p>
            <p className="text-helper text-fg-muted">
              {playing
                ? t("playingOn", { device: playback.deviceName ?? t("unknownDevice") })
                : t("paused")}
            </p>
          </div>
        </div>
      )}
      <div className="flex items-center gap-2" role="group" aria-label={t("controls")}>
        <Button
          variant="ghost"
          aria-label={t("previous")}
          disabled={busy || playback === null}
          onClick={() => {
            control.mutate("previous");
          }}
          icon={<SkipPreviousIcon />}
        />
        <Button
          variant="secondary"
          aria-label={playing ? t("pause") : t("play")}
          disabled={busy}
          onClick={() => {
            control.mutate(playing ? "pause" : "play");
          }}
          icon={playing ? <PauseIcon /> : <PlayIcon />}
          data-testid="spotify-toggle"
        />
        <Button
          variant="ghost"
          aria-label={t("next")}
          disabled={busy || playback === null}
          onClick={() => {
            control.mutate("next");
          }}
          icon={<SkipNextIcon />}
        />
      </div>
      <p className="text-helper text-fg-muted" role="status">
        {notice ?? ""}
      </p>
    </div>
  );
}
