import { getTranslations } from "next-intl/server";

import { PageSkeleton } from "@/components/ui/skeleton";

/** Shown while a page in the signed-in app loads: the page's own shape, not a lone spinner. */
export default async function AppLoading() {
  const t = await getTranslations("States");
  return <PageSkeleton label={t("loading")} />;
}
