/** Client-safe endpoints of the Spotify integration (S52). */
export const SPOTIFY_ENDPOINT = "/api/v1/integrations/spotify";
export const SPOTIFY_CONNECT_ENDPOINT = "/api/v1/integrations/spotify/connect";
export const SPOTIFY_PLAYER_ENDPOINT = "/api/v1/integrations/spotify/player";

export interface PlaybackView {
  readonly isPlaying: boolean;
  readonly title: string;
  readonly byline: string;
  readonly imageUrl: string | null;
  readonly deviceName: string | null;
  readonly progressMs: number;
  readonly durationMs: number;
}

export type PlayerView =
  | { readonly status: "playing" | "paused"; readonly playback: PlaybackView }
  | {
      readonly status:
        "idle" | "unconfigured" | "not_allowed" | "not_connected" | "expired" | "failed";
    };
