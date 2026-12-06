import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import Link from "next/link";

import { requireIdentity } from "@/auth/identity";
import { FormAlert } from "@/components/auth/form-alert";
import { PageHeader } from "@/components/shell/page-header";
import { SPOTIFY_CONNECT_ENDPOINT } from "@/components/spotify/spotify-api";
import { SpotifyDisconnectButton } from "@/components/spotify/spotify-disconnect";
import { Card } from "@/components/ui/card";
import { ErrorState } from "@/components/ui/states";
import { pageTitle } from "@/i18n/page-title";
import { readSpotifyConnection } from "@/spotify/data";
import { connectNotice, type ConnectNotice } from "@/spotify/notices";
import { getSpotifyServer } from "@/spotify/server";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Spotify");
  return { title: await pageTitle(t("pageTitle")) };
}

const noticeTone: Record<ConnectNotice, "success" | "info" | "error"> = {
  connected: "success",
  reconnected: "success",
  replaced: "success",
  cancelled: "info",
  missing_scope: "error",
  not_allowed: "error",
  state: "error",
  failed: "error",
  unavailable: "error",
};

interface SpotifySettingsPageProps {
  readonly searchParams: Promise<{ readonly spotify?: string }>;
}

/**
 * Spotify settings (S52): connect, the connected account, reconnect when Spotify stopped accepting
 * the grant, and disconnect. Read with the person's own session; the database answers only their own
 * connection, and never its token.
 */
export default async function SpotifySettingsPage({ searchParams }: SpotifySettingsPageProps) {
  await requireIdentity();
  const configured = getSpotifyServer() !== null;
  const [t, params, result] = await Promise.all([
    getTranslations("Spotify"),
    searchParams,
    configured ? readSpotifyConnection() : Promise.resolve(null),
  ]);
  const notice = connectNotice(params.spotify);

  return (
    <>
      <PageHeader title={t("pageTitle")} />
      <p className="mb-4">
        <Link href="/settings" className="text-body link-action">
          {t("backToSettings")}
        </Link>
      </p>
      <div className="flex max-w-reading flex-col gap-6">
        <p className="text-body text-fg-muted">{t("intro")}</p>
        {notice ? (
          <div data-testid="spotify-notice" data-notice={notice}>
            <FormAlert tone={noticeTone[notice]}>{t(`notice_${notice}`)}</FormAlert>
          </div>
        ) : null}
        {!configured ? (
          <Card title={t("notAvailableTitle")}>
            <p className="text-body" data-testid="spotify-not-available">
              {t("notAvailable")}
            </p>
          </Card>
        ) : result === null || result.status !== "ok" ? (
          <ErrorState title={t("loadFailedTitle")} description={t("loadFailed")} />
        ) : result.value === null ? (
          <Card title={t("connectTitle")} description={t("connectHint")}>
            <ConnectForm label={t("connect")} />
          </Card>
        ) : (
          <Card title={t("connectedTitle")}>
            <div className="flex flex-col gap-3">
              <p className="text-body" data-testid="spotify-account">
                {t("connectedAs", { account: result.value.account })}
              </p>
              {result.value.status === "authorization_expired" ? (
                <>
                  <FormAlert tone="error">{t("expired")}</FormAlert>
                  <ConnectForm label={t("reconnect")} />
                </>
              ) : null}
              <SpotifyDisconnectButton />
            </div>
          </Card>
        )}
      </div>
    </>
  );
}

function ConnectForm({ label }: { readonly label: string }) {
  return (
    <form method="post" action={SPOTIFY_CONNECT_ENDPOINT}>
      <button
        type="submit"
        className="inline-flex min-h-10 items-center rounded-control bg-accent px-4 text-body font-medium text-on-accent hover:bg-accent-hover"
        data-testid="spotify-connect"
      >
        {label}
      </button>
    </form>
  );
}
