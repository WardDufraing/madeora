import { CheckIcon } from "@madeora/icons";
import Link from "next/link";
import { useTranslations } from "next-intl";

import { OraCharacter } from "@/components/ora/ora-character";
import { Card } from "@/components/ui/card";
import { cx } from "@/components/ui/cx";

export interface GettingStartedCardProps {
  readonly hasName: boolean;
  readonly hasAccent: boolean;
  readonly hasHome: boolean;
}

const linkBase =
  "inline-flex min-h-10 items-center justify-center rounded-control px-4 text-body font-medium transition-colors duration-(--md-duration-fast) ease-standard";

/**
 * First run (UI review, target design: "display name and accent, then create or join a Home, then
 * the setup card"). A short checklist on the personal dashboard that never blocks anything: every
 * step is optional (spec, "Confirmed Home-independent adult account onboarding"), nothing is
 * created by itself, and the card goes away once every step is done. Finished steps stay visible
 * with a check, so progress is not only a colour.
 */
export function GettingStartedCard({ hasName, hasAccent, hasHome }: GettingStartedCardProps) {
  const t = useTranslations("Dashboard");
  if (hasName && hasAccent && hasHome) return null;
  const steps = [
    { key: "name", done: hasName, href: "/settings#profile", label: t("startName") },
    { key: "accent", done: hasAccent, href: "/settings#appearance", label: t("startAccent") },
  ] as const;
  return (
    <Card title={t("startTitle")} description={t("startDescription")}>
      <div className="flex flex-col gap-6 md:flex-row md:items-start">
        <div className="mx-auto w-28 shrink-0 md:mx-0">
          <OraCharacter motion="none" />
        </div>
        <div className="flex min-w-0 flex-1 flex-col gap-4">
          <ol className="flex flex-col gap-2" data-testid="getting-started-steps">
            {steps.map((step) => (
              <li key={step.key} className="flex items-center gap-3 text-body">
                <span
                  aria-hidden="true"
                  className={cx(
                    "flex size-6 shrink-0 items-center justify-center rounded-pill border",
                    step.done
                      ? "border-accent bg-accent text-on-accent"
                      : "border-line-control bg-surface",
                  )}
                >
                  {step.done ? <CheckIcon size="sm" /> : null}
                </span>
                {step.done ? (
                  <span className="text-fg-muted">
                    {step.label}
                    <span className="sr-only"> ({t("startDone")})</span>
                  </span>
                ) : (
                  <Link href={step.href} className="link-action">
                    {step.label}
                  </Link>
                )}
              </li>
            ))}
          </ol>
          {hasHome ? null : (
            <div>
              <p className="mb-3 text-body text-fg-muted">{t("homesDescription")}</p>
              <div className="flex flex-wrap gap-3">
                <Link
                  href="/homes/new"
                  className={cx(linkBase, "bg-accent text-on-accent hover:bg-accent-hover")}
                >
                  {t("createHome")}
                </Link>
                <Link
                  href="/homes/join"
                  className={cx(
                    linkBase,
                    "border border-line-control bg-surface text-fg hover:bg-accent-subtle",
                  )}
                >
                  {t("joinHome")}
                </Link>
              </div>
            </div>
          )}
        </div>
      </div>
    </Card>
  );
}
