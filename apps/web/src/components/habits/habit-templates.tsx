"use client";

import { useTranslations } from "next-intl";

import { Button } from "@/components/ui/button";
import {
  habitTemplateGroups,
  habitTemplates,
  type HabitTemplate,
  type HabitTemplateGroup,
  type HabitTemplateId,
} from "@/habits/templates";

export interface HabitTemplatesProps {
  readonly selected: HabitTemplateId | null;
  readonly onPick: (template: HabitTemplate, name: string) => void;
}

/**
 * Ready-made habits for the new-habit editor, in three groups. A template only fills the form
 * (name, how often, how it is tracked); the person can change anything before creating the habit.
 * Plain toggle buttons, so keyboards and screen readers work without extra code.
 */
export function HabitTemplates({ selected, onPick }: HabitTemplatesProps) {
  const t = useTranslations("Habits");
  const names: Record<HabitTemplateId, string> = {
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
  const groups: Record<HabitTemplateGroup, string> = {
    health: t("templateGroupHealth"),
    mind: t("templateGroupMind"),
    home: t("templateGroupHome"),
  };
  return (
    <section
      aria-labelledby="habit-templates-heading"
      className="flex flex-col gap-3"
      data-testid="habit-templates"
    >
      <div className="flex flex-col gap-1">
        <h3 id="habit-templates-heading" className="text-body font-medium text-fg">
          {t("templatesTitle")}
        </h3>
        <p className="text-helper text-fg-muted">{t("templatesHint")}</p>
      </div>
      {habitTemplateGroups.map((group) => (
        <div key={group} role="group" aria-label={groups[group]} className="flex flex-col gap-1.5">
          <p aria-hidden="true" className="text-helper font-medium text-fg-muted">
            {groups[group]}
          </p>
          <div className="flex flex-wrap gap-2">
            {habitTemplates
              .filter((template) => template.group === group)
              .map((template) => (
                <Button
                  key={template.id}
                  size="sm"
                  variant={selected === template.id ? "primary" : "secondary"}
                  aria-pressed={selected === template.id}
                  onClick={() => {
                    onPick(template, names[template.id]);
                  }}
                  data-testid={`habit-template-${template.id}`}
                >
                  {names[template.id]}
                </Button>
              ))}
          </div>
        </div>
      ))}
      {selected ? (
        <p role="status" className="text-helper text-fg-muted" data-testid="habit-template-applied">
          {t("templateApplied", { name: names[selected] })}
        </p>
      ) : null}
    </section>
  );
}
