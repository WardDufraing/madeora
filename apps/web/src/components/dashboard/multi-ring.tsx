import { getTranslations } from "next-intl/server";

import type { WidgetConfigs } from "@/dashboard/widgets";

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
  const readings: readonly Reading[] = await Promise.all(
    config.items.map((item) => readRing(item.source, item.targetId, home, percentOf)),
  );
  const labels = { done: t("miniRingDone"), notDone: t("miniRingNotDone") };
  return (
    <ul
      className="grid grid-cols-[repeat(auto-fit,minmax(5.5rem,1fr))] gap-x-3 gap-y-4"
      data-testid="multi-ring"
    >
      {readings.map((reading, index) => (
        <li key={`${config.items[index]?.targetId ?? ""}-${String(index)}`} className="min-w-0">
          {reading.status === "ok" ? (
            <RingView reading={reading} size={56} labels={labels} />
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
  );
}
