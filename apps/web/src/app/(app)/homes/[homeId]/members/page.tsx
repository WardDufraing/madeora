import { memberPermissions } from "@madeora/domain/permissions";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import Link from "next/link";
import { redirect } from "next/navigation";

import { requireIdentity } from "@/auth/identity";
import { HOME_UNAVAILABLE_PATH, loadHomeForPage } from "@/components/homes/home-page";
import { RememberContext } from "@/components/homes/remember-context";
import { FormAlert } from "@/components/auth/form-alert";
import { RoleLabel } from "@/components/homes/role-label";
import { MemberDirectory } from "@/components/members/member-directory";
import { PageHeader } from "@/components/shell/page-header";
import { ErrorState } from "@/components/ui/states";
import { getHomeContext } from "@/homes/server";
import { pageTitle } from "@/i18n/page-title";
import { getDateTimeFormats } from "@/invitations/server";
import { getMyGuardianOffers } from "@/children/server";
import { GuardianOffers } from "@/components/children/guardian-offers";
import { formatDateTime } from "@/invitations/format";
import { getHomeDirectory } from "@/members/directory";
import { getMemberLastActive } from "@/members/last-active";
import {
  arrangeDirectory,
  nameCollator,
  parseDirectoryQuery,
  sharedNameIds,
} from "@/members/directory-view";

interface MembersPageProps {
  readonly params: Promise<{ readonly homeId: string }>;
  readonly searchParams: Promise<{
    readonly sort?: string | string[];
    readonly role?: string | string[];
    readonly removed?: string | string[];
    readonly childDeleted?: string | string[];
  }>;
}

export async function generateMetadata({ params }: MembersPageProps): Promise<Metadata> {
  const found = await getHomeContext((await params).homeId);
  const [t, tHomes] = await Promise.all([getTranslations("Members"), getTranslations("Homes")]);
  return {
    title: await pageTitle(
      found.status === "ok"
        ? t("directoryPageTitle", { home: found.context.home.name })
        : tHomes("homeFallbackTitle"),
    ),
  };
}

/**
 * A Home's member directory (S11). Every current member sees it; the list comes from
 * `public.home_directory`, which re-checks the membership itself and returns only what members may
 * see of each other. Managers also get a link to invitations, which stay separate from members.
 */
export default async function MembersPage({ params, searchParams }: MembersPageProps) {
  const { userId } = await requireIdentity();
  const { homeId } = await params;
  const [context, t, tHomes, tManage, tRecovery] = await Promise.all([
    loadHomeForPage(homeId),
    getTranslations("Members"),
    getTranslations("Homes"),
    getTranslations("Manage"),
    getTranslations("Recovery"),
  ]);
  if (!context) {
    return <ErrorState title={tHomes("loadFailedTitle")} description={tHomes("loadFailed")} />;
  }
  const { home, membership, permissions } = context;
  // Every member may see the directory today; the engine decides, so later restrictions (children,
  // Household Displays) apply here too. The database function checks the membership again.
  if (!permissions["home.members.view"]) redirect(HOME_UNAVAILABLE_PATH);
  const [directory, formats, rawParams, offers, tChildren, lastActive] = await Promise.all([
    getHomeDirectory(home.id),
    getDateTimeFormats(),
    searchParams,
    getMyGuardianOffers(home.id),
    getTranslations("Children"),
    // U19: only member managers see "last active"; the database answers no rows for anyone else.
    permissions["home.members.remove"] ? getMemberLastActive(home.id) : null,
  ]);
  const query = parseDirectoryQuery(rawParams);
  // The membership ended between the two reads: the same neutral notice as any lost Home.
  if (directory.status === "not-found") redirect(HOME_UNAVAILABLE_PATH);

  const header = (
    <>
      <RememberContext userId={userId} context={{ kind: "home", homeId: home.id }} />
      <PageHeader title={t("directoryTitle")} />
      <p className="mb-6 flex flex-wrap items-center gap-x-2 gap-y-1 text-body text-fg-muted">
        <bdi className="font-semibold text-fg">{home.name}</bdi>
        <span aria-hidden="true">{"\u{00B7}"}</span>
        <RoleLabel role={membership.role} />
        <span aria-hidden="true" className="max-sm:hidden">
          {"\u{00B7}"}
        </span>
        <Link href={`/homes/${home.id}`} className="link-action">
          {tHomes("backToHome")}
        </Link>
        <span aria-hidden="true" className="max-sm:hidden">
          {"\u{00B7}"}
        </span>
        <Link
          href={`/homes/${home.id}/children/new`}
          className="link-action"
          data-testid="add-child-link"
        >
          {t("addChildLink")}
        </Link>
        <span aria-hidden="true" className="max-sm:hidden">
          {"\u{00B7}"}
        </span>
        <Link
          href={`/homes/${home.id}/children/link`}
          className="link-action"
          data-testid="link-child-link"
        >
          {t("linkChildLink")}
        </Link>
        {permissions["home.invitations.manage"] ? (
          <>
            <span aria-hidden="true" className="max-sm:hidden">
              {"\u{00B7}"}
            </span>
            <Link href={`/homes/${home.id}/invitations`} className="link-action">
              {t("invitationsLink")}
            </Link>
          </>
        ) : null}
      </p>
      {rawParams.childDeleted === "1" ? (
        <FormAlert tone="success" className="mb-6">
          {tChildren("deletedNotice")}
        </FormAlert>
      ) : null}
      <GuardianOffers
        homeId={home.id}
        offers={offers.map((offer) => ({
          offerId: offer.offerId,
          childName: offer.childName ?? t("noName"),
          role: offer.role,
          expires: formatDateTime(offer.expiresAt, formats),
        }))}
      />
      {rawParams.removed === "1" ? (
        <FormAlert tone="success" className="mb-6">
          {tManage("removedNotice")}
        </FormAlert>
      ) : null}
    </>
  );
  if (directory.status === "unavailable") {
    return (
      <>
        {header}
        <ErrorState title={t("directoryFailedTitle")} description={t("directoryFailed")} />
      </>
    );
  }

  const collator = nameCollator(formats.locale);
  // The members this viewer may act on, so their rows link to their page. The page and the API
  // decide again for each action.
  const manageable = new Set(
    directory.members
      .filter((member) =>
        Object.values(
          memberPermissions(membership, {
            homeId: home.id,
            role: member.role,
            isSelf: member.isSelf,
            isChild: member.isChild === true,
          }),
        ).some(Boolean),
      )
      .map((member) => member.membershipId),
  );
  return (
    <>
      {header}
      <MemberDirectory
        homeId={home.id}
        shown={arrangeDirectory(directory.members, query, collator)}
        all={directory.members}
        total={directory.members.length}
        query={query}
        sharedNames={sharedNameIds(directory.members, collator)}
        manageable={manageable}
        formats={formats}
        lastActive={lastActive}
      />
      {permissions["home.recovery.request"] ? (
        <p className="mt-6 text-body text-fg-muted" data-testid="recovery-link">
          {tRecovery("cannotReachOwner")}{" "}
          <Link href={`/homes/${home.id}/recovery`} className="link-inline">
            {tRecovery("cannotReachOwnerLink")}
          </Link>
        </p>
      ) : null}
    </>
  );
}
