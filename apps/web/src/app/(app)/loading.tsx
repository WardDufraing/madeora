import { getTranslations } from "next-intl/server";

import { PageSkeleton } from "@/components/ui/skeleton";

/**
 * What a signed-in page shows while its server render is still working: the page skeleton, which
 * holds the header and card rhythm so the real page replaces it in place. Pages with their own
 * loading file are not affected.
 */
export default async function Loading() {
  const t = await getTranslations("States");
  return <PageSkeleton label={t("loading")} />;
}
