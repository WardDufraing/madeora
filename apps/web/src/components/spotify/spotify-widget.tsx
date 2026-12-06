import { getTranslations } from "next-intl/server";
import { Suspense } from "react";

import { requireIdentity } from "@/auth/identity";
import { readPlayerState } from "@/spotify/data";

import { SpotifyPlayer } from "./spotify-player";

/**
 * The Spotify widget (S52, personal dashboard only): the viewer's own Spotify, never shared with a
 * Home or a wall display. The first state is read on the server and streamed in, so a slow Spotify
 * never holds up the rest of the dashboard; the player then refreshes itself.
 */
export async function SpotifyWidget() {
  const t = await getTranslations("Spotify");
  return (
    <Suspense
      fallback={
        <p className="text-helper text-fg-muted" role="status">
          {t("loading")}
        </p>
      }
    >
      <SpotifyWidgetBody />
    </Suspense>
  );
}

async function SpotifyWidgetBody() {
  const identity = await requireIdentity();
  const initial = await readPlayerState(identity.userId);
  return <SpotifyPlayer userId={identity.userId} initial={initial} />;
}
