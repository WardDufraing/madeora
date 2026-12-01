import { expect, test as base, type Locator, type Page } from "@playwright/test";
import { createRequire } from "node:module";

const axePath = createRequire(import.meta.url).resolve("axe-core/axe.min.js");

interface AxeResult {
  violations: { id: string; help: string; nodes: { target: string[] }[] }[];
}

/**
 * Playwright's `test`, failing any test whose page logs a console error or throws. A production
 * React build reports hydration mismatches this way (minified errors #418/#423 and their
 * recoverable-error logs), so this is also the hydration-warning check.
 */
/**
 * Whether the stack serves Supabase Realtime. CI's stack does; the local stand-in
 * (`pnpm test:e2e:fallback`) has none and sets `E2E_REALTIME=0`, so live-update assertions read
 * the page again instead and the browser's failed Realtime connection is not an error there.
 */
export const realtimeAvailable = process.env.E2E_REALTIME !== "0";
const realtimeUnavailable = /WebSocket connection to .*\/realtime\/v1\//;

export const test = base.extend<{
  /** Console messages a test expects, such as the browser's log line for a deliberate 404. */
  allowedConsoleErrors: readonly RegExp[];
  consoleGuard: undefined;
}>({
  allowedConsoleErrors: [[], { option: true }],
  consoleGuard: [
    async ({ page, allowedConsoleErrors }, use) => {
      const problems: string[] = [];
      page.on("console", (message) => {
        if (allowedConsoleErrors.some((pattern) => pattern.test(message.text()))) return;
        if (!realtimeAvailable && realtimeUnavailable.test(message.text())) return;
        if (message.type() === "error" || /hydrat/i.test(message.text())) {
          problems.push(`console ${message.type()}: ${message.text()}`);
        }
      });
      page.on("pageerror", (error) => problems.push(`page error: ${error.message}`));
      await use(undefined);
      expect(problems, "console errors, page errors or hydration warnings").toEqual([]);
    },
    { auto: true },
  ],
});

export { expect };

/**
 * Clicks `trigger` until `shown` is visible. Server-rendered buttons can be clicked before React
 * has hydrated, and such a click does nothing; unlike a fixed wait, this retries until the click
 * has taken effect. Use it for a control that opens something, never for one that changes data.
 */
export async function clickUntilVisible(trigger: Locator, shown: Locator): Promise<void> {
  await expect(async () => {
    await trigger.click({ timeout: 5_000 });
    await expect(shown).toBeVisible({ timeout: 3_000 });
  }).toPass({ timeout: 30_000 });
}

/** Waits for enter animations and transitions to finish, so colours are measured at rest. */
export async function settle(page: Page) {
  await page.evaluate(() =>
    Promise.all(
      document
        .getAnimations()
        .filter((animation) => animation.effect?.getComputedTiming().iterations !== Infinity)
        // A cancelled animation (for example when React re-renders its element) is at rest too;
        // its `finished` promise rejects with AbortError.
        .map((animation) => animation.finished.catch(() => undefined)),
    ),
  );
}

/**
 * axe-core in the real browser, including colour contrast.
 *
 * A click leaves the pointer where it was, so `:hover` stays on and the next check can
 * measure that wash by accident. By default the pointer is parked in the page corner,
 * which has no hover treatment, and that colour transition is allowed to finish.
 * Pass `pointer: "leave"` when the test has placed the pointer on purpose.
 */
export async function axeViolations(
  page: Page,
  options?: { readonly pointer?: "rest" | "leave" },
): Promise<string[]> {
  if (options?.pointer !== "leave") await page.mouse.move(0, 0);
  await settle(page);
  // After a change the page refreshes and its title streams in a moment later; give it that
  // moment. A page that really has no title still fails: axe reports it right after.
  const titleArrived = await expect(page)
    .toHaveTitle(/.+/, { timeout: 5000 })
    .then(() => true)
    .catch(() => false);
  // Still no title: record what the page's head holds, so a CI failure shows the state it was in.
  const headNote = titleArrived
    ? ""
    : await page.evaluate(
        () =>
          ` [no title after 5 s at ${location.pathname}; head: ${document.head.innerHTML.slice(0, 600)}; ` +
          `<title> elements in the document: ${String(document.querySelectorAll("title").length)}]`,
      );
  await page.addScriptTag({ path: axePath });
  const result = await page.evaluate(async () => {
    const axe = (window as unknown as { axe: { run: (context: Document) => Promise<AxeResult> } })
      .axe;
    return axe.run(document);
  });
  return result.violations.map(
    (v) =>
      `${v.id}: ${v.help} (${v.nodes.map((n) => n.target.join(" ")).join(", ")})${v.id === "document-title" ? headNote : ""}`,
  );
}

/**
 * Colours painted on visible elements that are not a `--md-color-*` token value. A member's own
 * identifying colour (an avatar, marked `data-member-colour`) is personal data, not design, and is
 * left out (its text, fill and the outline that defaults to its text colour), and so are those
 * colours where a descendant inherits them; its border, and any other colour of a descendant,
 * still has to be a token.
 */
export async function nonTokenColours(page: Page): Promise<string[]> {
  await settle(page);
  return page.evaluate(() => {
    // Both themes' tokens are allowed: a region may force a theme with `data-theme` (the sidebar
    // is always dark), so it paints the other theme's tokens, which are still design tokens.
    const probes = (["light", "dark"] as const).map((theme) => {
      const host = document.createElement("div");
      host.dataset.theme = theme;
      const probe = document.createElement("span");
      host.append(probe);
      document.body.append(host);
      return { host, probe };
    });
    const allowed = new Set(["rgba(0, 0, 0, 0)"]);
    for (const sheet of document.styleSheets) {
      for (const rule of sheet.cssRules) {
        if (!(rule instanceof CSSStyleRule)) continue;
        for (const name of rule.style) {
          if (!name.startsWith("--md-color-")) continue;
          for (const { probe } of probes) {
            probe.style.color = `var(${name})`;
            allowed.add(getComputedStyle(probe).color);
          }
        }
      }
    }
    for (const { host } of probes) host.remove();

    const found = new Set<string>();
    for (const element of document.querySelectorAll("body, body *")) {
      const style = getComputedStyle(element);
      if (style.display === "none" || style.visibility === "hidden") continue;
      // Only the marked element and what its descendants inherit from it are exempt: a descendant
      // with its own background, border or a colour of its own (a future badge) is still checked.
      const member = element.closest("[data-member-colour]");
      const memberStyle = member === null ? null : getComputedStyle(member);
      const inherited = (colour: string) =>
        memberStyle !== null &&
        (colour === memberStyle.color || colour === memberStyle.backgroundColor);
      const checked =
        member === element
          ? [style.borderTopColor]
          : [style.color, style.backgroundColor, style.borderTopColor, style.outlineColor].filter(
              (colour) => !inherited(colour),
            );
      for (const colour of checked) found.add(colour);
      // Ora (S45) draws with one of nine fixed palettes from @madeora/design-tokens, chosen by
      // the person; like member colours, they are not the interface's own colour tokens.
      const oraColour = element.closest(".ora-char") !== null;
      if (element instanceof SVGElement && style.stroke !== "none" && !oraColour) {
        found.add(style.stroke);
      }
      if (element instanceof HTMLDialogElement)
        found.add(getComputedStyle(element, "::backdrop").backgroundColor);
    }
    return [...found].filter((colour) => !allowed.has(colour));
  });
}
