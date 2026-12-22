"use client";

import { useTranslations } from "next-intl";

import type { HabitWeekStart } from "@madeora/domain/habits";

import { FormAlert } from "@/components/auth/form-alert";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import { HABITS_ENDPOINT, sendHabitRequest, type HabitSummary } from "@/habits/api";
import { newId } from "@/habits/format";
import { missingReadyMade, type ReadyMadeHabit } from "@/habits/looks";
import { createHabitSchema } from "@/habits/schema";

import { useHabitMutation } from "./use-habit-mutation";
import { useHabitTexts } from "./use-habit-texts";
import { useNumericTexts } from "./use-numeric-texts";

/**
 * Ready-made habits that are off until the person switches them on (opt-in): "Drink water" and
 * "Read" are offered as two cards and nothing exists until Add creates the habit, which then has its
 * own widget (a glass, a book) in the widget gallery. Only people who may create habits see it, and
 * a habit that already covers one hides its card. The server validates and authorizes as for any new
 * habit; this only fills the same form body.
 */
export function HabitSuggestions({
  habits,
  homeId,
  today,
  weekStart,
  timeZone,
}: {
  readonly habits: readonly Pick<HabitSummary, "status" | "tracking">[];
  readonly homeId: string | null;
  readonly today: string;
  readonly weekStart: HabitWeekStart;
  readonly timeZone: string;
}) {
  const t = useTranslations("Habits");
  const numeric = useNumericTexts();
  const texts = useHabitTexts();
  const toast = useToast();
  const names: Record<ReadyMadeHabit["id"], string> = {
    water: t("templateWater"),
    reading: t("templateRead"),
  };
  const add = useHabitMutation(
    "habit-ready-made",
    (entry: ReadyMadeHabit) => {
      const body = createHabitSchema.parse({
        id: newId(),
        homeId,
        name: names[entry.id],
        description: null,
        schedule: { kind: "daily" },
        startsOn: today,
        endsOn: null,
        timeZone: homeId === null ? timeZone : null,
        weekStart,
        tracking: {
          target: String(entry.target),
          unit: entry.unit,
          unitKind: "preset",
          quickAdds: entry.quickAdds.map(String),
        },
      });
      return sendHabitRequest("POST", HABITS_ENDPOINT, body);
    },
    (_output, entry) => {
      toast.show({ title: t("createdToast", { name: names[entry.id] }), tone: "success" });
    },
  );
  const missing = missingReadyMade(habits);
  if (missing.length === 0) return null;
  return (
    <section
      aria-labelledby="habit-suggestions-heading"
      className="flex flex-col gap-3"
      data-testid="habit-suggestions"
    >
      <div>
        <h2 id="habit-suggestions-heading" className="text-section-title font-semibold">
          {t("suggestionsTitle")}
        </h2>
        <p className="text-helper text-fg-muted">{t("suggestionsHint")}</p>
      </div>
      <ul className="grid gap-3 sm:grid-cols-2">
        {missing.map((entry) => (
          <li
            key={entry.id}
            className="flex items-center justify-between gap-3 rounded-card border border-line bg-surface p-3"
          >
            <div className="min-w-0">
              <p className="text-body font-semibold text-fg">{names[entry.id]}</p>
              <p className="text-helper text-fg-muted">
                {t("templatePerDay", {
                  amount: numeric.amount(entry.target, entry.unit, "preset"),
                })}
              </p>
            </div>
            <Button
              size="sm"
              variant="secondary"
              loading={add.busy}
              aria-label={t("suggestionAdd", { habit: names[entry.id] })}
              onClick={() => {
                add.reset();
                add.mutate(entry);
              }}
              data-testid={`habit-suggestion-${entry.id}`}
            >
              {t("suggestionAddLabel")}
            </Button>
          </li>
        ))}
      </ul>
      {add.error ? (
        <FormAlert tone="error" announce>
          {texts.failure(add.error.failure)}
        </FormAlert>
      ) : null}
    </section>
  );
}
