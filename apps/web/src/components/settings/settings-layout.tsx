"use client";

import { useTranslations } from "next-intl";
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";

import { cx } from "@/components/ui/cx";

export interface SettingsSection {
  readonly id: string;
  readonly label: string;
}

export interface SettingsLayoutProps {
  readonly sections: readonly SettingsSection[];
  readonly children: ReactNode;
}

/**
 * Other anchors that belong to a category: a place inside one (`sign-in-methods`) and the Dutch
 * names of the categories, so a link written in either language lands on the right one.
 */
const aliases: Readonly<Record<string, string>> = {
  "sign-in-methods": "security",
  profiel: "profile",
  account: "profile",
  uiterlijk: "appearance",
  taal: "language",
  "taal-en-regio": "language",
  "language-and-region": "language",
  beveiliging: "security",
  privacy: "security",
  gegevens: "data",
  koppelingen: "connections",
};

function rawHash(): string | null {
  const raw = window.location.hash.slice(1);
  if (raw === "") return null;
  try {
    return decodeURIComponent(raw);
  } catch {
    return null;
  }
}

interface SettingsView {
  /** The category named by the address, or null for none (desktop then shows the first). */
  readonly active: string | null;
  readonly firstId: string | null;
}

const ViewContext = createContext<SettingsView>({ active: null, firstId: null });

/**
 * Two levels (target design): a list of categories, and one category at a time. On wide screens
 * the list sits on the start side and the chosen category beside it (the first one until another
 * is chosen). On narrow screens the list is the first screen and a category opens in its place,
 * with a back link. The choice lives in the address (`#appearance`), so back, forward and shared
 * links work. All categories stay in the page, hidden when not shown, so each form keeps its state.
 */
export function SettingsLayout({ sections, children }: SettingsLayoutProps) {
  const t = useTranslations("Settings");
  const [active, setActive] = useState<string | null>(null);
  const firstId = sections[0]?.id ?? null;

  useEffect(() => {
    const sync = () => {
      const raw = rawHash();
      const id = raw === null ? null : (aliases[raw] ?? raw);
      if (id === null || !sections.some((section) => section.id === id)) {
        setActive(null);
        return;
      }
      setActive(id);
      // A link to a place inside a category (sign-in methods) scrolls there once it is visible.
      if (raw !== id) {
        requestAnimationFrame(() => {
          document.getElementById(raw ?? "")?.scrollIntoView();
        });
      }
    };
    sync();
    window.addEventListener("hashchange", sync);
    return () => {
      window.removeEventListener("hashchange", sync);
    };
  }, [sections]);

  const view = useMemo<SettingsView>(() => ({ active, firstId }), [active, firstId]);
  // On wide screens something is always shown; on narrow screens the list is.
  const current = active ?? firstId;

  return (
    <ViewContext.Provider value={view}>
      <div className="lg:grid lg:grid-cols-[13rem_minmax(0,1fr)] lg:items-start lg:gap-10">
        <nav
          aria-label={t("sectionsLabel")}
          className={cx(
            "lg:sticky lg:top-24 lg:mb-0",
            active === null ? "mb-0" : "hidden lg:block",
          )}
        >
          <ul className="flex flex-col gap-1">
            {sections.map((section) => (
              <li key={section.id}>
                <a
                  href={`#${section.id}`}
                  aria-current={current === section.id ? "location" : undefined}
                  className={cx(
                    "flex min-h-11 items-center rounded-control border border-transparent px-3 text-body text-fg hover:bg-accent-subtle lg:min-h-10 lg:text-fg-muted lg:hover:text-fg",
                    "max-lg:border-line max-lg:bg-surface",
                    "lg:aria-[current=location]:bg-accent-subtle lg:aria-[current=location]:font-semibold lg:aria-[current=location]:text-fg",
                    "forced-colors:lg:aria-[current=location]:border-[Highlight]",
                  )}
                >
                  {section.label}
                </a>
              </li>
            ))}
          </ul>
        </nav>
        <div className="flex max-w-2xl min-w-0 flex-col gap-10">
          {active !== null ? (
            <button
              type="button"
              onClick={() => {
                history.pushState(null, "", window.location.pathname + window.location.search);
                setActive(null);
              }}
              className="self-start text-start text-body link-action lg:hidden"
              data-testid="settings-back"
            >
              {t("backToSettings")}
            </button>
          ) : null}
          {children}
        </div>
      </div>
    </ViewContext.Provider>
  );
}

export interface SettingsGroupProps {
  readonly id: string;
  readonly label: string;
  readonly children: ReactNode;
}

/**
 * One category of cards. The label is the category's name, shown above its cards. It is neither a
 * heading nor a landmark (the category list names the same categories for everyone else): each
 * card keeps its own heading. A category that is not shown is hidden, so it is also out of the
 * reading order.
 */
export function SettingsGroup({ id, label, children }: SettingsGroupProps) {
  const { active, firstId } = useContext(ViewContext);
  const visibility =
    active === id ? "block" : active === null && id === firstId ? "hidden lg:block" : "hidden";
  return (
    <div id={id} className={cx("scroll-mt-24", visibility)}>
      <p className="mb-3 text-helper font-semibold tracking-wide text-fg-muted" aria-hidden="true">
        {label}
      </p>
      <div className="flex flex-col gap-6">{children}</div>
    </div>
  );
}
