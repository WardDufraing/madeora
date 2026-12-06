import { requireIdentity } from "@/auth/identity";
import { readPlayerState } from "@/spotify/data";

import { SpotifyPlayer } from "./spotify-player";

/**
 * The Spotify widget (S52, personal dashboard only): the viewer's own Spotify, never shared with a
 * Home or a wall display. The first state is read on the server; the player then refreshes itself.
 */
export async function SpotifyWidget() {
  const identity = await requireIdentity();
  const initial = await readPlayerState(identity.userId);
  return <SpotifyPlayer userId={identity.userId} initial={initial} />;
}
