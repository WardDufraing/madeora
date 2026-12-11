"use client";

import { useQuery } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useState } from "react";

import { FormAlert } from "@/components/auth/form-alert";
import { SelectField } from "@/components/ui/select-field";
import { TextField } from "@/components/ui/text-field";
import {
  MINI_RING_LABEL_MAX,
  MULTI_RING_MAX_ITEMS,
  miniRingSources,
  ringDisplays,
  type WidgetConfigs,
} from "@/dashboard/widgets";
import { GOALS_ENDPOINT, sendGoalRequest, type GoalList } from "@/goals/api";
import { goalKeys } from "@/goals/format";
import { HABITS_ENDPOINT, sendHabitRequest, type HabitList } from "@/habits/api";
import { habitKeys } from "@/habits/format";

type Config = WidgetConfigs["multi-ring"];
type Source = (typeof miniRingSources)[number];

/**
 * The Multi ring widget's settings: the rings in the card (each a goal or a habit of the widget's
 * context, from the viewer's active ones there), added one at a time up to the limit, removable,
 * plus an optional short title. An item whose goal or habit is gone stays listed as unavailable
 * until removed; the server checks every one on each render.
 */
export function MultiRingWidgetSettings({
  config,
  homeId,
  onChange,
}: {
  readonly config: Config;
  readonly homeId: string | null;
  readonly onChange: (config: Config) => void;
}) {
  const t = useTranslations("Dashboard");
  const [source, setSource] = useState<Source>("goal");
  const goals = useQuery({
    queryKey: [...goalKeys.list(homeId, "active"), "options"],
    queryFn: () => {
      const search = new URLSearchParams({ view: "active" });
      if (homeId) search.set("homeId", homeId);
      return sendGoalRequest<{ list: GoalList }>("GET", `${GOALS_ENDPOINT}?${search.toString()}`);
    },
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
    retry: false,
  });

  const goalOptions = goals.data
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
    : undefined;
  const habitOptions = habits.data?.list.habits.map((habit) => ({
    id: habit.id,
    name: habit.name,
  }));
  const names = new Map<string, string>();
  for (const option of [...(goalOptions ?? []), ...(habitOptions ?? [])]) {
    names.set(option.id, option.name);
  }
  const query = source === "goal" ? goals : habits;
  const options = (source === "goal" ? goalOptions : habitOptions) ?? null;
  const available = options?.filter(
    (option) => !config.items.some((item) => item.targetId === option.id),
  );
  const full = config.items.length >= MULTI_RING_MAX_ITEMS;

  return (
    <div className="flex flex-col gap-3">
      <TextField
        label={t("multiRingTitle")}
        description={t("multiRingTitleHelp")}
        maxLength={MINI_RING_LABEL_MAX}
        value={config.title}
        onChange={(event) => {
          onChange({ ...config, title: event.currentTarget.value });
        }}
        data-testid="multi-ring-title"
      />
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
      <fieldset className="flex flex-col gap-2">
        <legend className="text-body font-medium">{t("multiRingItems")}</legend>
        {config.items.length === 0 ? (
          <p className="text-helper text-fg-muted">{t("multiRingChoose")}</p>
        ) : (
          <ul className="flex flex-col gap-1" data-testid="multi-ring-items">
            {config.items.map((item, index) => {
              const name = names.get(item.targetId);
              const label =
                name === undefined
                  ? goals.isPending || habits.isPending
                    ? t("miniRingLoading")
                    : t("multiRingItemUnavailable")
                  : item.source === "goal"
                    ? t("multiRingItemGoal", { name })
                    : t("multiRingItemHabit", { name });
              return (
                <li
                  key={`${item.targetId}-${String(index)}`}
                  className="flex items-center justify-between gap-2"
                >
                  <span className="min-w-0 truncate text-body">
                    <bdi>{label}</bdi>
                  </span>
                  <button
                    type="button"
                    className="shrink-0 rounded-md px-2 py-1 text-helper text-fg underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-accent"
                    onClick={() => {
                      onChange({
                        ...config,
                        items: config.items.filter((_, position) => position !== index),
                      });
                    }}
                  >
                    {t("multiRingRemove", { name: `${label} (${String(index + 1)})` })}
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </fieldset>
      {full ? (
        <p className="text-helper text-fg-muted">
          {t("multiRingLimit", { max: MULTI_RING_MAX_ITEMS })}
        </p>
      ) : (
        <>
          <SelectField
            label={t("miniRingSource")}
            value={source}
            options={miniRingSources.map((value) => ({
              value,
              label: value === "goal" ? t("miniRingSourceGoal") : t("miniRingSourceHabit"),
            }))}
            onChange={(event) => {
              setSource(event.currentTarget.value === "habit" ? "habit" : "goal");
            }}
          />
          {query.isPending ? (
            <p className="text-helper text-fg-muted">{t("miniRingLoading")}</p>
          ) : query.error || available === undefined || options === null ? (
            <FormAlert tone="error" announce>
              {t("miniRingSettingsFailed")}
            </FormAlert>
          ) : available.length === 0 ? (
            <p className="text-helper text-fg-muted">{t("multiRingNoneLeft")}</p>
          ) : (
            <SelectField
              label={t("multiRingAdd")}
              value=""
              options={[
                { value: "", label: t("miniRingNone") },
                ...available.map((option) => ({ value: option.id, label: option.name })),
              ]}
              onChange={(event) => {
                const value = event.currentTarget.value;
                if (value === "") return;
                onChange({ ...config, items: [...config.items, { source, targetId: value }] });
              }}
              data-testid="multi-ring-add"
            />
          )}
        </>
      )}
    </div>
  );
}
