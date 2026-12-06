"use client";

import { useMutation } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

import { FormAlert } from "@/components/auth/form-alert";
import { Button } from "@/components/ui/button";

import { SPOTIFY_ENDPOINT } from "./spotify-api";

/**
 * Disconnect, after a confirmation step. Spotify cannot be told to revoke a grant from here, so
 * afterwards the person gets a link to Spotify's own apps page, where they can remove Madeora.
 */
export function SpotifyDisconnectButton() {
  const t = useTranslations("Spotify");
  const router = useRouter();
  const [confirming, setConfirming] = useState(false);
  const [refreshing, startTransition] = useTransition();
  const disconnect = useMutation({
    mutationFn: async () => {
      const response = await fetch(SPOTIFY_ENDPOINT, {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: "{}",
        credentials: "same-origin",
      });
      if (!response.ok) throw new Error("disconnect_failed");
    },
    onSuccess: () => {
      startTransition(() => {
        router.replace("/settings/spotify?spotify=");
        router.refresh();
      });
    },
  });
  if (!confirming) {
    return (
      <div>
        <Button
          variant="secondary"
          onClick={() => {
            setConfirming(true);
          }}
          data-testid="spotify-disconnect"
        >
          {t("disconnect")}
        </Button>
      </div>
    );
  }
  return (
    <div className="flex flex-col gap-2">
      <p className="text-body">
        {t("disconnectConfirm")}{" "}
        <a
          href="https://www.spotify.com/account/apps/"
          target="_blank"
          rel="noopener noreferrer"
          className="font-medium underline"
        >
          {t("spotifyAppsLink")}
          <span className="sr-only"> {t("newTab")}</span>
        </a>
      </p>
      {disconnect.isError ? (
        <FormAlert tone="error" announce>
          {t("disconnectFailed")}
        </FormAlert>
      ) : null}
      <div className="flex flex-wrap gap-2">
        <Button
          variant="destructive"
          loading={disconnect.isPending || refreshing}
          onClick={() => {
            disconnect.mutate();
          }}
          data-testid="spotify-disconnect-confirm"
        >
          {t("disconnectYes")}
        </Button>
        <Button
          variant="ghost"
          onClick={() => {
            setConfirming(false);
          }}
        >
          {t("cancel")}
        </Button>
      </div>
    </div>
  );
}
