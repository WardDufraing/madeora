import { getTranslations } from "next-intl/server";

import { PageSkeleton } from "@/components/ui/skeleton";

/**
 * Shown inside the app shell while a page's data loads, so choosing another context or page
 * answers at once (the shell and the switcher stay) instead of the old page sitting frozen until
 * the server has finished.
 */
export default async function AppLoading() {
  const t = await getTranslations("Shell");
  return <PageSkeleton label={t("loadingPage")} />;
}
