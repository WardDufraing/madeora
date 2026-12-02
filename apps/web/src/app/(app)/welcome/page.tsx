import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { redirect } from "next/navigation";

import { requireIdentity } from "@/auth/identity";
import { WelcomeWizard } from "@/components/welcome/welcome-wizard";
import { listMyHomes } from "@/homes/server";
import { pageTitle } from "@/i18n/page-title";
import { getStoredPreferences } from "@/preferences/account";
import { getEffectiveTimeZone } from "@/preferences/server";
import { timeZoneChoices } from "@/preferences/timezone";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Welcome");
  return { title: await pageTitle(t("title")) };
}

/**
 * First-run wizard (U18): a new account lands here once, right after confirming its address or its
 * first Google sign-in. Name, accent colour and Home, every step skippable (spec: onboarding is
 * optional). It is only a landing page, never a gate: no other page redirects here, so it cannot
 * loop, and it sends anyone who already has a name or a Home straight to the dashboard, so an
 * existing account is never walked through it again.
 */
export default async function WelcomePage() {
  await requireIdentity();
  const [stored, myHomes, { timeZone }] = await Promise.all([
    getStoredPreferences(),
    listMyHomes(),
    getEffectiveTimeZone(),
  ]);
  // Fails closed: if Homes cannot be read, the person is not walked through first-run steps.
  const hasHome = myHomes.status !== "ok" || myHomes.homes.length > 0;
  if (stored.displayName?.trim() || hasHome) redirect("/");
  return (
    <WelcomeWizard
      initialAccent={stored.accentColor}
      defaultTimeZone={timeZone}
      timeZoneChoices={timeZoneChoices([timeZone])}
    />
  );
}
