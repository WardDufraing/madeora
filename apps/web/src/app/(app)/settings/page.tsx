import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import Link from "next/link";

import { getVerifiedUser, requireIdentity } from "@/auth/identity";
import { getAccountSecurity } from "@/auth/security-server";
import { isGoogleSignInEnabled } from "@/auth/providers";
import { describeSignInMethods } from "@/auth/sign-in-methods";
import { verifiedTotpFactor } from "@/auth/two-factor";
import { FormAlert } from "@/components/auth/form-alert";
import { AccentSetting } from "@/components/settings/accent-setting";
import { DisplayNameSetting } from "@/components/settings/display-name-setting";
import { LanguageSetting } from "@/components/settings/language-setting";
import { RegionalSetting } from "@/components/settings/regional-setting";
import { AvatarSetting } from "@/components/storage/avatar-setting";
import { SignInMethodsSetting } from "@/components/settings/sign-in-methods-setting";
import { ThemeSetting } from "@/components/settings/theme-setting";
import { TimeZoneSetting } from "@/components/settings/time-zone-setting";
import { SettingsGroup, SettingsLayout } from "@/components/settings/settings-layout";
import { PageHeader } from "@/components/shell/page-header";
import { Card } from "@/components/ui/card";
import { pageTitle } from "@/i18n/page-title";
import { getAccountPreferences } from "@/preferences/account";
import { getIsStaff, getRecoveredHomes } from "@/recovery/server";
import { regionalSamples } from "@/preferences/regional";
import { noPreferences } from "@/preferences/schema";
import { getDevicePreferences, getDeviceTimeZone, getRegionalFormats } from "@/preferences/server";
import { timeZoneChoices } from "@/preferences/timezone";
import { storageEnabled } from "@/storage/server";
import { getMyAvatars } from "@/storage/usage";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Nav");
  return { title: await pageTitle(t("settings")) };
}

interface SettingsPageProps {
  readonly searchParams: Promise<{ readonly linked?: string; readonly unlinked?: string }>;
}

/**
 * Account preferences (the same on every device, S07), sign-in methods (S08) and this device's
 * appearance (S05); the profile picture and personal storage (S15); for a former Owner, Homes taken over by recovery, and for Madeora staff, the
 * staff pages (S12b). Each form saves on its own, so a failed save never loses what was typed in
 * another.
 */
export default async function SettingsPage({ searchParams }: SettingsPageProps) {
  const { userId } = await requireIdentity();
  const [
    tNav,
    t,
    locale,
    account,
    { theme },
    deviceTimeZone,
    regional,
    user,
    googleEnabled,
    params,
    isStaff,
    recovered,
    tRecovery,
    tStorage,
    tTrash,
    avatars,
    tTemplates,
    tGoogle,
    tSpotify,
    tActivity,
    tPrivacy,
    tOra,
    security,
  ] = await Promise.all([
    getTranslations("Nav"),
    getTranslations("Settings"),
    getLocale(),
    getAccountPreferences(),
    getDevicePreferences(),
    getDeviceTimeZone(),
    getRegionalFormats(),
    getVerifiedUser(),
    isGoogleSignInEnabled(),
    searchParams,
    getIsStaff(),
    getRecoveredHomes(),
    getTranslations("Recovery"),
    getTranslations("Storage"),
    getTranslations("Trash"),
    getMyAvatars(),
    getTranslations("DashboardTemplates"),
    getTranslations("GoogleCalendar"),
    getTranslations("Spotify"),
    getTranslations("Activity"),
    getTranslations("Privacy"),
    getTranslations("OraSettings"),
    getAccountSecurity(),
  ]);
  const hasRecovered = recovered.status === "ok" && recovered.homes.length > 0;
  const stored = account.status === "ok" ? account.preferences : noPreferences;
  const sections = [
    { id: "profile", label: t("groupProfile") },
    { id: "appearance", label: t("groupAppearance") },
    { id: "language", label: t("languageAndRegion") },
    { id: "security", label: t("groupSecurity") },
    { id: "data", label: t("groupData") },
    { id: "connections", label: t("groupConnections") },
  ];

  return (
    <>
      <PageHeader title={tNav("settings")} />
      <SettingsLayout sections={sections}>
        {account.status === "unavailable" ? (
          <FormAlert tone="error">{t("loadFailed")}</FormAlert>
        ) : null}
        <SettingsGroup id="profile" label={t("groupProfile")}>
          <Card title={t("profile")} description={t("profileHint")}>
            <DisplayNameSetting initialName={stored.displayName} />
          </Card>
          <Card title={tStorage("avatarTitle")}>
            <AvatarSetting
              scope={{ kind: "global" }}
              currentFileId={avatars.status === "ok" ? avatars.global : null}
              name={stored.displayName}
              accentColor={stored.accentColor}
              locale={locale}
              uploadsEnabled={storageEnabled()}
            />
          </Card>
        </SettingsGroup>
        <SettingsGroup id="appearance" label={t("groupAppearance")}>
          <Card title={t("accent")} description={t("accentHint")}>
            <AccentSetting initialColor={stored.accentColor} />
          </Card>
          <Card title={t("appearance")}>
            <ThemeSetting initialTheme={theme} />
          </Card>
        </SettingsGroup>
        <SettingsGroup id="language" label={t("languageAndRegion")}>
          <Card title={t("languageAndRegion")} description={t("languageAndRegionHint")}>
            <div className="flex flex-col gap-8">
              <LanguageSetting currentLocale={locale} />
              <RegionalSetting
                overrides={stored}
                detected={regional.detected}
                samples={regionalSamples(locale)}
              />
              <TimeZoneSetting
                chosen={stored.timeZone}
                deviceSaved={deviceTimeZone}
                choices={timeZoneChoices([stored.timeZone, deviceTimeZone])}
                locale={locale}
                timeFormat={regional.effective.timeFormat}
              />
            </div>
          </Card>
        </SettingsGroup>
        <SettingsGroup id="security" label={t("groupSecurity")}>
          {user ? (
            <div id="sign-in-methods" className="scroll-mt-20">
              <Card title={t("signInMethods")} description={t("signInMethodsHint")}>
                <SignInMethodsSetting
                  userId={userId}
                  methods={describeSignInMethods(
                    user,
                    security.status === "ok" ? security.value.hasPassword : null,
                  )}
                  twoFactor={verifiedTotpFactor(user) !== null}
                  googleAvailable={googleEnabled}
                  notice={
                    params.linked === "google"
                      ? "linked"
                      : params.unlinked === "google"
                        ? "unlinked"
                        : null
                  }
                />
              </Card>
            </div>
          ) : null}
          <Card title={t("securityTitle")} description={t("securityHint")}>
            <Link
              href="/settings/security"
              className="text-body link-action"
              data-testid="security-link"
            >
              {t("securityLink")}
            </Link>
          </Card>
          <Card title={tPrivacy("settingsCardTitle")} description={tPrivacy("settingsCardHint")}>
            <Link
              href="/settings/privacy"
              className="text-body link-action"
              data-testid="privacy-link"
            >
              {tPrivacy("settingsCardLink")}
            </Link>
          </Card>
          {hasRecovered ? (
            <Card title={tRecovery("recoveredTitle")}>
              <Link href="/settings/recoveries" className="text-body link-action">
                {tRecovery("recoveredLink")}
              </Link>
            </Card>
          ) : null}
          {/* Only decides whether to show the link; every staff page and action checks again. */}
          {isStaff ? (
            <Card title={tRecovery("staffTitle")}>
              <Link
                href="/staff/ownership-recoveries"
                className="text-body link-action"
                data-testid="staff-link"
              >
                {tRecovery("staffQueueLink")}
              </Link>
            </Card>
          ) : null}
        </SettingsGroup>
        <SettingsGroup id="data" label={t("groupData")}>
          <Card title={tActivity("settingsCardTitle")} description={tActivity("settingsCardHint")}>
            <Link
              href="/settings/activity"
              className="text-body link-action"
              data-testid="activity-link"
            >
              {tActivity("settingsCardLink")}
            </Link>
          </Card>
          <Card title={tStorage("settingsCardTitle")} description={tStorage("settingsCardHint")}>
            <Link
              href="/settings/storage"
              className="text-body link-action"
              data-testid="storage-link"
            >
              {tStorage("settingsCardLink")}
            </Link>
          </Card>
          <Card title={tTrash("settingsCardTitle")} description={tTrash("settingsCardHint")}>
            <Link href="/settings/trash" className="text-body link-action" data-testid="trash-link">
              {tTrash("settingsCardLink")}
            </Link>
          </Card>
        </SettingsGroup>
        <SettingsGroup id="connections" label={t("groupConnections")}>
          <Card title={t("notificationsTitle")} description={t("notificationsHint")}>
            <Link href="/settings/notifications" className="text-body link-action">
              {t("notificationsLink")}
            </Link>
          </Card>
          <Card title={tOra("cardTitle")} description={tOra("cardHint")}>
            <Link
              href="/settings/ora"
              className="text-body link-action"
              data-testid="ora-settings-link"
            >
              {tOra("cardLink")}
            </Link>
          </Card>
          <Card title={tGoogle("settingsCardTitle")} description={tGoogle("settingsCardHint")}>
            <Link
              href="/settings/google-calendar"
              className="text-body link-action"
              data-testid="google-calendar-link"
            >
              {tGoogle("settingsCardLink")}
            </Link>
          </Card>
          <Card title={tSpotify("settingsCardTitle")} description={tSpotify("settingsCardHint")}>
            <Link
              href="/settings/spotify"
              className="text-body link-action"
              data-testid="spotify-settings-link"
            >
              {tSpotify("settingsCardLink")}
            </Link>
          </Card>
          <Card
            title={tTemplates("settingsCardTitle")}
            description={tTemplates("settingsCardHint")}
          >
            <Link
              href="/settings/dashboard-templates"
              className="text-body link-action"
              data-testid="dashboard-templates-link"
            >
              {tTemplates("settingsCardLink")}
            </Link>
          </Card>
        </SettingsGroup>
      </SettingsLayout>
    </>
  );
}
