"use client";

import { useLocale, useTranslations } from "next-intl";

import { ChoresIcon, GoalsIcon, HabitsIcon, PlusIcon } from "@madeora/icons";

import { ExamplePicker, type ExampleItem } from "@/components/ui/example-picker";
import {
  featuredHabitTemplates,
  habitTemplateGroups,
  habitTemplates,
  type HabitTemplate,
  type HabitTemplateGroup,
  type HabitTemplateId,
} from "@/habits/templates";

import { useNumericTexts } from "./use-numeric-texts";

export function useHabitTemplateNames(): Record<HabitTemplateId, string> {
  const t = useTranslations("Habits");
  return {
    water: t("templateWater"),
    exercise: t("templateExercise"),
    quitSmoking: t("templateQuitSmoking"),
    walk: t("templateWalk"),
    sleep: t("templateSleep"),
    vitamins: t("templateVitamins"),
    stretch: t("templateStretch"),
    read: t("templateRead"),
    meditate: t("templateMeditate"),
    journal: t("templateJournal"),
    language: t("templateLanguage"),
    screenFree: t("templateScreenFree"),
    tidy: t("templateTidy"),
    plants: t("templatePlants"),
    planWeek: t("templatePlanWeek"),
    budget: t("templateBudget"),
  };
}

const groupIcons: Record<HabitTemplateGroup, typeof HabitsIcon> = {
  health: HabitsIcon,
  mind: GoalsIcon,
  home: ChoresIcon,
};

export interface HabitTemplatePickerProps {
  /** A template, or null for a custom habit. Nothing is saved by choosing. */
  readonly onPick: (template: HabitTemplate | null, name: string) => void;
}

/**
 * Step one of the new-habit panel: cards for "your own habit" and ready-made examples, each saying
 * what it creates ("Every day", "3 times a week", "2,000 ml a day"). Choosing only moves on to the
 * pre-filled form; the habit is created by the form's own button.
 */
export function HabitTemplatePicker({ onPick }: HabitTemplatePickerProps) {
  const t = useTranslations("Habits");
  const numeric = useNumericTexts();
  const locale = useLocale();
  const names = useHabitTemplateNames();
  const groups: Record<HabitTemplateGroup, string> = {
    health: t("templateGroupHealth"),
    mind: t("templateGroupMind"),
    home: t("templateGroupHome"),
  };
  const summary = (template: HabitTemplate): string => {
    const { schedule, tracking } = template;
    if (tracking) {
      return t("templatePerDay", {
        amount: numeric.amount(tracking.target, tracking.unit, "preset"),
      });
    }
    if (schedule.kind === "weekly")
      return t("templateTimesPerWeek", { count: schedule.target ?? 1 });
    if (schedule.kind === "weekdays") {
      const formatter = new Intl.DateTimeFormat(locale, { weekday: "long", timeZone: "UTC" });
      // 2024-01-01 is a Monday, so ISO weekday n is the n-th day of that week.
      const days = (schedule.weekdays ?? []).map((day) =>
        formatter.format(new Date(Date.UTC(2024, 0, day))),
      );
      return t("templateOnDays", { days: new Intl.ListFormat(locale).format(days) });
    }
    return t("templateEveryDay");
  };
  const items: ExampleItem[] = habitTemplates.map((template) => {
    const Icon = groupIcons[template.group];
    return {
      id: template.id,
      group: template.group,
      name: names[template.id],
      summary: summary(template),
      featured: featuredHabitTemplates.includes(template.id),
      icon: <Icon />,
    };
  });
  return (
    <ExamplePicker
      testId="habit-template"
      title={t("pickerTitle")}
      hint={t("pickerHint")}
      searchLabel={t("pickerSearch")}
      filterLabel={t("pickerFilterLabel")}
      allLabel={t("pickerAll")}
      moreLabel={t("pickerMore")}
      continueLabel={t("pickerContinue")}
      noMatchLabel={(query) => t("pickerNoMatch", { query })}
      groups={habitTemplateGroups.map((id) => ({ id, label: groups[id] }))}
      items={items}
      custom={{ name: t("templateCustom"), hint: t("templateCustomHint"), icon: <PlusIcon /> }}
      onPick={(id) => {
        const template = habitTemplates.find((entry) => entry.id === id) ?? null;
        onPick(template, template ? names[template.id] : "");
      }}
    />
  );
}
