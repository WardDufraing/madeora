import { getTranslations } from "next-intl/server";
import type { CSSProperties } from "react";

import type { WidgetConfigs } from "@/dashboard/widgets";

import { ScaledBox } from "./scaled-box";
import { readRing, RingView, type Reading, type WidgetHome } from "./mini-ring";

/**
 * The Multi ring widget: several chosen goals and habits as small rings in one card. Each ring is
 * read like a Mini ring (the viewer's own session, the widget's own context, nothing archived);
 * one that is gone, from another context or no longer visible shows an explicit "unavailable" cell
 * in its place, never a substitute, and the others still render.
 */
export async function MultiRingWidget({
  home,
  config,
  timeZone,
}: {
  readonly home: WidgetHome;
  readonly config: WidgetConfigs["multi-ring"];
  /** The timezone whose calendar day each ring's daily check follows. */
  readonly timeZone: string;
}) {
  const t = await getTranslations("Dashboard");
  if (config.items.length === 0) {
    return <p className="text-helper text-fg-muted">{t("multiRingChoose")}</p>;
  }
  const percentOf = (percent: number) => t("progressPercent", { percent });
  const amountOf = (total: number, target: number) => t("ringAmount", { total, target });
  const readings: readonly Reading[] = await Promise.all(
    config.items.map((item) =>
      readRing(item.source, item.targetId, home, percentOf, config.display, amountOf, timeZone),
    ),
  );
  const labels = { done: t("miniRingDone"), notDone: t("miniRingNotDone") };
  // The rings share one box of a fixed ratio that follows their count, and scale with it, so all of
  // them are always visible and nothing scrolls.
  // On a phone the card is full width with at most two rings side by side, and grows in height
  // for the rest; an odd last ring is centred under the pair above it.
  const columns = Math.min(readings.length, 4);
  const rows = Math.ceil(readings.length / columns);
  const phoneColumns = Math.min(readings.length, 2);
  const phoneRows = Math.ceil(readings.length / 2);
  return (
    <ScaledBox
      ratio={(columns * 1) / (rows * 1.25)}
      phoneRatio={(phoneColumns * 1) / (phoneRows * 1.25)}
    >
      <ul
        className="flex h-full flex-wrap content-center justify-center gap-y-[2cqw] [--cols:var(--cols-wide)] @max-[39.99rem]/dashboard:[--cols:var(--cols-phone)]"
        style={
          {
            "--cols-wide": String(columns),
            "--cols-phone": String(phoneColumns),
          } as CSSProperties
        }
        data-testid="multi-ring"
      >
        {readings.map((reading, index) => (
          <li
            key={`${config.items[index]?.targetId ?? ""}-${String(index)}`}
            className="w-[calc(100%/var(--cols))] min-w-0"
          >
            {reading.status === "ok" ? (
              <RingView reading={reading} size="calc(60cqw / var(--cols))" labels={labels} />
            ) : (
              <p className="text-center text-helper text-fg-muted">
                {reading.status === "unavailable"
                  ? t("multiRingItemUnavailable")
                  : t("progressSectionFailed")}
              </p>
            )}
          </li>
        ))}
      </ul>
    </ScaledBox>
  );
}
