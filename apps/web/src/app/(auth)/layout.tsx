import { getTranslations } from "next-intl/server";
import { redirect } from "next/navigation";
import type { ReactNode } from "react";

import { getAuthState } from "@/auth/identity";
import { DISPLAY_PATH } from "@/auth/redirects";

/**
 * Pages for people who are not signed in yet (and the reset-password page). No app shell: the
 * navigation would lead nowhere without an account.
 *
 * S43: a Household Display never reaches these pages (sign-up, sign-in with Google, remembered
 * accounts, recovery): leaving display mode is a Home manager's decision, so a passer-by cannot
 * sign in over it or see remembered account names here.
 */
export default async function AuthLayout({ children }: Readonly<{ children: ReactNode }>) {
  if ((await getAuthState()).kind === "display") redirect(DISPLAY_PATH);
  const t = await getTranslations("Auth");
  return (
    <div className="grid min-h-dvh lg:grid-cols-2">
      {/* Brand side (desktop only): a calm accent-tinted panel. The accent is the member's, never
          a fixed colour. One column on phones. */}
      <aside
        aria-hidden="true"
        className="hidden flex-col justify-between border-e border-line bg-accent-subtle p-12 text-accent-fg lg:flex"
      >
        <div className="flex items-center gap-3">
          <span className="flex size-10 items-center justify-center rounded-control border border-accent-edge bg-surface text-section-title font-bold">
            M
          </span>
          <span className="text-section-title font-semibold">Madeora</span>
        </div>
        <p className="max-w-sm text-page-title font-bold">{t("brandTagline")}</p>
      </aside>
      <div className="flex flex-col items-center px-4 py-10 sm:justify-center">
        <main id="main" className="flex w-full max-w-md flex-col gap-8">
          <div className="flex items-center justify-center gap-3 lg:hidden" aria-hidden="true">
            <span className="flex size-10 items-center justify-center rounded-control border border-accent-edge bg-accent-subtle text-section-title font-bold text-accent-fg">
              M
            </span>
            <span className="text-section-title font-semibold text-fg">Madeora</span>
          </div>
          <div className="rounded-card border border-line bg-surface p-6 text-fg shadow-raised sm:p-10">
            {children}
          </div>
        </main>
      </div>
    </div>
  );
}
