"use client";

import { useTranslations } from "next-intl";
import {
  createContext,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";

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
const aliases: ReadonlyMap<string, string> = new Map(
  Object.entries({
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
  }),
);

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

// Reads the address before the first paint on the client, so a deep link never flashes the wrong view.
const useIsoLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;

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

  // Focus moves only after the person changes the view, never on first load.
  const moved = useRef(false);
  const previous = useRef<string | null>(null);
  const navRef = useRef<HTMLElement>(null);
  useEffect(() => {
    if (!moved.current) return;
    moved.current = false;
    if (active !== null) {
      document.getElementById(`${active}-label`)?.focus();
    } else if (previous.current !== null) {
      navRef.current?.querySelector<HTMLElement>(`a[href="#${previous.current}"]`)?.focus();
    }
  }, [active]);
  useEffect(() => {
    previous.current = active;
  }, [active]);

  useIsoLayoutEffect(() => {
    const sync = () => {
      const raw = rawHash();
      const id = raw === null ? null : (aliases.get(raw) ?? raw);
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
    const onHashChange = () => {
      moved.current = true;
      sync();
    };
    sync();
    window.addEventListener("hashchange", onHashChange);
    return () => {
      window.removeEventListener("hashchange", onHashChange);
    };
  }, [sections]);

  const view = useMemo<SettingsView>(() => ({ active, firstId }), [active, firstId]);
  // On wide screens something is always shown; on narrow screens the list is.
  const current = active ?? firstId;

  return (
    <ViewContext.Provider value={view}>
      <div className="lg:grid lg:grid-cols-[13rem_minmax(0,1fr)] lg:items-start lg:gap-10">
        <nav
          ref={navRef}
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
                  aria-current={active === section.id ? "location" : undefined}
                  data-current={current === section.id ? "true" : undefined}
                  className={cx(
                    "flex min-h-11 items-center rounded-control border border-transparent px-3 text-body text-fg hover:bg-accent-subtle lg:min-h-10 lg:text-fg-muted lg:hover:text-fg",
                    "max-lg:border-line max-lg:bg-surface",
                    "lg:data-[current=true]:bg-accent-subtle lg:data-[current=true]:font-semibold lg:data-[current=true]:text-fg",
                    "forced-colors:lg:data-[current=true]:border-[Highlight]",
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
                moved.current = true;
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
 * heading: it names the group for assistive technology and takes focus when the category opens,
 * and each card keeps its own heading. A category that is not shown is hidden, so it is also out of the
 * reading order.
 */
export function SettingsGroup({ id, label, children }: SettingsGroupProps) {
  const { active, firstId } = useContext(ViewContext);
  const visibility =
    active === id ? "block" : active === null && id === firstId ? "hidden lg:block" : "hidden";
  return (
    <div
      id={id}
      role="group"
      aria-labelledby={`${id}-label`}
      className={cx("scroll-mt-24", visibility)}
    >
      <p
        id={`${id}-label`}
        tabIndex={-1}
        className="mb-3 text-helper font-semibold tracking-wide text-fg-muted outline-none"
      >
        {label}
      </p>
      <div className="flex flex-col gap-6">{children}</div>
    </div>
  );
}
