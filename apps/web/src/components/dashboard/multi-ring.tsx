import { getTranslations } from "next-intl/server";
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
}: {
  readonly home: WidgetHome;
  readonly config: WidgetConfigs["multi-ring"];
}) {
  const t = await getTranslations("Dashboard");
  if (config.items.length === 0) {
    return <p className="text-helper text-fg-muted">{t("multiRingChoose")}</p>;
  }
  const percentOf = (percent: number) => t("progressPercent", { percent });
  const amountOf = (total: number, target: number) => t("ringAmount", { total, target });
  const readings: readonly Reading[] = await Promise.all(
    config.items.map((item) =>
      readRing(item.source, item.targetId, home, percentOf, config.display, amountOf),
    ),
  );
  const labels = { done: t("miniRingDone"), notDone: t("miniRingNotDone") };
  // The rings share one box of a fixed ratio that follows their count, and scale with it, so all of
  // them are always visible and nothing scrolls.
  // When the card is narrow (a phone, or a half-width card) at most two rings sit side by side and
  // the card grows in height for the rest; an odd last ring is centred under the pair above it.
  // The switch follows the card's own width, so edit mode shows exactly what normal view shows.
  const columns = Math.min(readings.length, 4);
  const rows = Math.ceil(readings.length / columns);
  const phoneColumns = Math.min(readings.length, 2);
  const phoneRows = Math.ceil(readings.length / 2);
  return (
    <ScaledBox
      ratio={(columns * 1) / (rows * 1.5)}
      phoneRatio={(phoneColumns * 1) / (phoneRows * 1.5)}
      vars={{ "--cols-wide": String(columns), "--cols-phone": String(phoneColumns) }}
    >
      <ul
        className="flex h-full flex-wrap content-center justify-center gap-y-[2cqw]"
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
