"use client";

import { useQuery } from "@tanstack/react-query";
import { useTranslations } from "next-intl";

import { FormAlert } from "@/components/auth/form-alert";
import { SelectField } from "@/components/ui/select-field";
import { TextField } from "@/components/ui/text-field";
import {
  MINI_RING_LABEL_MAX,
  miniRingSources,
  ringDisplays,
  type WidgetConfigs,
} from "@/dashboard/widgets";
import { GOALS_ENDPOINT, sendGoalRequest, type GoalList } from "@/goals/api";
import { goalKeys } from "@/goals/format";
import { HABITS_ENDPOINT, sendHabitRequest, type HabitList } from "@/habits/api";
import { habitKeys } from "@/habits/format";

type Config = WidgetConfigs["mini-ring"];

interface Option {
  readonly id: string;
  readonly name: string;
}

/**
 * The Mini ring widget's settings: goal or habit, which one of the widget's context (from the
 * viewer's active goals and habits there), and an optional short label. A chosen goal or habit that
 * is gone stays shown as unavailable until another is chosen; the server checks it on every render.
 */
export function MiniRingWidgetSettings({
  config,
  homeId,
  onChange,
}: {
  readonly config: Config;
  readonly homeId: string | null;
  readonly onChange: (config: Config) => void;
}) {
  const t = useTranslations("Dashboard");
  const goals = useQuery({
    queryKey: [...goalKeys.list(homeId, "active"), "options"],
    queryFn: () => {
      const search = new URLSearchParams({ view: "active" });
      if (homeId) search.set("homeId", homeId);
      return sendGoalRequest<{ list: GoalList }>("GET", `${GOALS_ENDPOINT}?${search.toString()}`);
    },
    enabled: config.source === "goal",
    retry: false,
  });
  const habits = useQuery({
    queryKey: [...habitKeys.all, "options", homeId ?? "personal", "active"],
    queryFn: () => {
      const search = new URLSearchParams({ view: "active" });
      if (homeId) search.set("homeId", homeId);
      return sendHabitRequest<{ list: HabitList }>(
        "GET",
        `${HABITS_ENDPOINT}?${search.toString()}`,
      );
    },
    enabled: config.source === "habit",
    retry: false,
  });
  const query = config.source === "goal" ? goals : habits;
  const options: readonly Option[] | null =
    config.source === "goal"
      ? goals.data
        ? [
            ...goals.data.list.goals.map((goal) => ({ id: goal.id, name: goal.title })),
            // A recurring goal's achieved current period is in no list: its series still names it.
            ...goals.data.list.series.flatMap((series) =>
              series.current?.status === "achieved" &&
              !goals.data.list.goals.some((goal) => goal.id === series.current?.id)
                ? [{ id: series.current.id, name: series.title }]
                : [],
            ),
          ]
        : null
      : (habits.data?.list.habits.map((habit) => ({ id: habit.id, name: habit.name })) ?? null);

  return (
    <div className="flex flex-col gap-3">
      <SelectField
        label={t("miniRingSource")}
        value={config.source}
        options={miniRingSources.map((source) => ({
          value: source,
          label: source === "goal" ? t("miniRingSourceGoal") : t("miniRingSourceHabit"),
        }))}
        onChange={(event) => {
          const source = event.currentTarget.value === "habit" ? "habit" : "goal";
          // A goal id is no habit id: choosing the other kind starts with nothing chosen.
          onChange({
            ...config,
            source,
            targetId: source === config.source ? config.targetId : null,
          });
        }}
      />
      {query.isPending ? (
        <p className="text-helper text-fg-muted">{t("miniRingLoading")}</p>
      ) : query.error || options === null ? (
        <FormAlert tone="error" announce>
          {t("miniRingSettingsFailed")}
        </FormAlert>
      ) : (
        <SelectField
          label={config.source === "goal" ? t("miniRingGoal") : t("miniRingHabit")}
          value={config.targetId ?? ""}
          options={[
            { value: "", label: t("miniRingNone") },
            ...(config.targetId === null || options.some((option) => option.id === config.targetId)
              ? []
              : [{ value: config.targetId, label: t("miniRingUnavailable") }]),
            ...options.map((option) => ({ value: option.id, label: option.name })),
          ]}
          onChange={(event) => {
            const value = event.currentTarget.value;
            onChange({ ...config, targetId: value === "" ? null : value });
          }}
          data-testid="mini-ring-target"
        />
      )}
      <SelectField
        label={t("ringDisplay")}
        value={config.display}
        options={ringDisplays.map((display) => ({
          value: display,
          label: display === "unit" ? t("ringDisplayUnit") : t("ringDisplayPercent"),
        }))}
        onChange={(event) => {
          onChange({
            ...config,
            display: event.currentTarget.value === "unit" ? "unit" : "percent",
          });
        }}
        data-testid="ring-display"
      />
      <TextField
        label={t("miniRingLabel")}
        description={t("miniRingLabelHelp")}
        maxLength={MINI_RING_LABEL_MAX}
        value={config.label}
        onChange={(event) => {
          onChange({ ...config, label: event.currentTarget.value });
        }}
        data-testid="mini-ring-label"
      />
    </div>
  );
}
