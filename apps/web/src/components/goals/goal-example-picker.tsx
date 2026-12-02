"use client";

import { useTranslations } from "next-intl";

import { ChoresIcon, GoalsIcon, HabitsIcon, PlusIcon } from "@madeora/icons";

import { ExamplePicker, type ExampleItem } from "@/components/ui/example-picker";
import { goalExamples, goalExampleGroups, type GoalExample } from "@/goals/examples";

import { useGoalTexts } from "./use-goal-texts";

const groupIcons = { health: HabitsIcon, mind: GoalsIcon, home: ChoresIcon } as const;

export interface GoalExamplePickerProps {
  /** An example, or null for a custom goal. Nothing is saved by choosing. */
  readonly onPick: (example: GoalExample | null, title: string, unitLabel: string) => void;
}

/** Step one of the new-goal panel: "start from an example", the same pattern as new habits. */
export function GoalExamplePicker({ onPick }: GoalExamplePickerProps) {
  const t = useTranslations("Goals");
  const texts = useGoalTexts();
  const titles: Record<GoalExample["id"], string> = {
    runKm: t("exampleRunKm"),
    exerciseHours: t("exampleExerciseHours"),
    books: t("exampleBooks"),
    language: t("exampleLanguage"),
    declutter: t("exampleDeclutter"),
    trip: t("exampleTrip"),
  };
  const groups = {
    health: t("exampleGroupHealth"),
    mind: t("exampleGroupMind"),
    home: t("exampleGroupHome"),
  };
  const customUnit = (example: GoalExample) =>
    example.id === "books" ? t("exampleBooksUnit") : "";
  const items: ExampleItem[] = goalExamples.map((example) => {
    const Icon = groupIcons[example.group];
    const measure = example.measure;
    return {
      id: example.id,
      group: example.group,
      name: titles[example.id],
      summary: measure
        ? t("exampleTarget", {
            amount: texts.amount(
              measure.target,
              measure.unit === "custom" ? customUnit(example) : measure.unit,
              measure.unit === "custom" ? "custom" : "preset",
            ),
          })
        : t("exampleCompletion"),
      icon: <Icon />,
    };
  });
  return (
    <ExamplePicker
      testId="goal-example"
      title={t("pickerTitle")}
      hint={t("pickerHint")}
      searchLabel={t("pickerSearch")}
      filterLabel={t("pickerFilterLabel")}
      allLabel={t("pickerAll")}
      moreLabel={t("pickerMore")}
      continueLabel={t("pickerContinue")}
      noMatchLabel={(query) => t("pickerNoMatch", { query })}
      groups={goalExampleGroups.map((id) => ({ id, label: groups[id] }))}
      items={items}
      custom={{ name: t("exampleCustom"), hint: t("exampleCustomHint"), icon: <PlusIcon /> }}
      onPick={(id) => {
        const example = goalExamples.find((entry) => entry.id === id) ?? null;
        onPick(example, example ? titles[example.id] : "", example ? customUnit(example) : "");
      }}
    />
  );
}
