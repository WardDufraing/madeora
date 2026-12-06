# Spotify widget setup (S52)

The Spotify widget shows what plays on a person's own Spotify on their personal dashboard, with previous, play/pause and next. It needs one Spotify developer app, owned by the owner. Without the three variables below, Settings says "Spotify is not available" and the widget says so too; nothing else changes. Decision record: `docs/adr/0060-spotify-widget.md`.

**Limits (Spotify Development mode):** up to 5 Spotify users, each added by email in the app's User Management. The app owner must have Spotify Premium. Play, pause and skip also need Premium for each user (Spotify answers "Premium required" otherwise, and the widget says so). No card or billing is involved.

## 1. Create the Spotify app

1. Open <https://developer.spotify.com/dashboard> and sign in with your Spotify account (the one with Premium).
2. Accept the Developer Terms if asked. If you are ever asked for payment details, stop: the Web API is free.
3. Click **Create app**.
4. Fill in:
   - **App name:** `Madeora`
   - **App description:** `Madeora personal dashboard widget`
   - **Website:** `https://www.madeora.studio`
   - **Redirect URIs:** add `https://www.madeora.studio/api/v1/integrations/spotify/callback` and click **Add**. For local development also add `http://127.0.0.1:3000/api/v1/integrations/spotify/callback` (Spotify accepts `http` only for the loopback address `127.0.0.1`, not `localhost`).
   - **Which API/SDKs are you planning to use?** tick **Web API**.
5. Tick the terms checkbox and click **Save**.
6. Check it worked: the app opens on its overview page.

## 2. Copy the client ID and secret

1. In the app, click **Settings** (top right), tab **Basic Information**.
2. Copy **Client ID** (32 characters, letters a-f and digits).
3. Click **View client secret** and copy it (also 32 characters). Keep it private.

## 3. Add the people who may use it

1. Still in **Settings**, open the tab **User Management**.
2. For each person (yourself included, at most 5): enter their name and the **email address of their Spotify account**, then click **Add user**.
3. Check it worked: each person is listed.

## 4. Make a token key

On your computer, in a terminal, run:

```sh
openssl rand -base64 32
```

Copy the output (44 characters ending in `=`). Use a different key per environment. Changing it later means everyone reconnects Spotify.

## 5. Add the variables in Vercel (production)

1. Open <https://vercel.com>, choose the Madeora project, then **Settings** › **Environment Variables**.
2. Add three variables, each with **Environments: Production** only:
   - `SPOTIFY_CLIENT_ID` = the Client ID from step 2
   - `SPOTIFY_CLIENT_SECRET` = the client secret from step 2 (mark it **Sensitive**)
   - `SPOTIFY_TOKEN_KEY` = the key from step 4 (mark it **Sensitive**)
3. Redeploy production (Deployments › latest production deployment › **⋯** › **Redeploy**) so the variables take effect.

Previews get no Spotify variables: their addresses change per branch, and Spotify only accepts the exact redirect addresses from step 1.

## 6. Check it works

1. Sign in to <https://www.madeora.studio> with an adult account whose Spotify email you added in step 3.
2. Open **Settings** › **Connections** › **Manage Spotify**, then click **Connect Spotify**.
3. On Spotify's page, click **Agree**. You come back to Madeora with "Spotify is connected".
4. Open your personal dashboard, click **Edit**, open the widget gallery, choose **Lifestyle** › **Spotify**, add it and save.
5. Start music in the Spotify app on any device. Within 15 seconds the widget shows the track; the play/pause and skip buttons control it.

## Local development

Put the same three variables (with a local key) in `apps/web/.env.local`, set `NEXT_PUBLIC_APP_URL=http://127.0.0.1:3000`, and open the app at `http://127.0.0.1:3000` so the redirect address matches.

## Disconnecting

**Settings** › **Manage Spotify** › **Disconnect Spotify** deletes Madeora's stored access at once. Spotify has no way for apps to revoke their own access, so the page links to <https://www.spotify.com/account/apps/>, where the person can remove Madeora from their Spotify account.
