import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { requireIdentity } from "@/auth/identity";
import { loadHomeForPage } from "@/components/homes/home-page";
import { RememberContext } from "@/components/homes/remember-context";
import { RewardsPage } from "@/components/points/rewards-page";
import { ErrorState } from "@/components/ui/states";
import { homePageTitle } from "@/i18n/page-title";

interface HomeRewardApprovalsPageProps {
  readonly params: Promise<{ readonly homeId: string }>;
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ homeId: string }>;
}): Promise<Metadata> {
  const t = await getTranslations("Rewards");
  return { title: await homePageTitle(t("approvalsTitle"), (await params).homeId) };
}

/** A Home's reward approval queue (S23): where a reward request notification leads. */
export default async function HomeRewardApprovalsPage({ params }: HomeRewardApprovalsPageProps) {
  const { userId } = await requireIdentity();
  const { homeId } = await params;
  const [context, tHomes] = await Promise.all([loadHomeForPage(homeId), getTranslations("Homes")]);
  if (!context) {
    return <ErrorState title={tHomes("loadFailedTitle")} description={tHomes("loadFailed")} />;
  }
  return (
    <>
      <RememberContext userId={userId} context={{ kind: "home", homeId: context.home.id }} />
      <RewardsPage home={{ id: context.home.id, name: context.home.name }} focus="approvals" />
    </>
  );
}
