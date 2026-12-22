"use client";

import { useTranslations } from "next-intl";

import { Checkbox } from "@/components/ui/checkbox";
import { SelectField } from "@/components/ui/select-field";
import { TextField } from "@/components/ui/text-field";
import type { DashboardWidget } from "@/dashboard/layout";
import {
  choreScheduleLayouts,
  choreScheduleLimits,
  goalWidgetCounts,
  habitWidgetCounts,
  balanceWidgetPeriods,
  leaderboardWidgetCounts,
  leaderboardWidgetPeriods,
  mealWidgetModes,
  notificationCounts,
  progressOverviewCounts,
  recipeWidgetCounts,
  recipeWidgetModes,
  parseConfig,
  defaultConfig,
  emptyStateModeOf,
  emptyStateModes,
  supportsEmptyState,
  upcomingEventsCounts,
  upcomingEventsDays,
  weeklyPointsViews,
  widgetRegistry,
} from "@/dashboard/widgets";

import { GoalProgressWidgetSettings } from "@/components/goals/goal-widget-settings";
import { PetCareWidgetSettings } from "@/components/pets/pet-care-widget-settings";
import { PhotoWidgetSettings } from "@/components/photos/photo-widget-settings";
import { HabitInsightsWidgetSettings } from "@/components/habits/habit-insights-widget-settings";
import { ShoppingWidgetSettings } from "@/components/shopping/shopping-widget-settings";

import { ChoreWidgetSettings } from "./chore-widget-settings";
import { MiniRingWidgetSettings } from "./mini-ring-settings";
import { MultiRingWidgetSettings } from "./multi-ring-settings";
import { WeatherWidgetSettings } from "@/components/weather/weather-widget-settings";

import { variantIds, variantLabelKey, variantOf } from "@/dashboard/variants";
import { TaskWidgetSettings } from "./task-widget-settings";

/**
 * A widget's own settings in edit mode (S17). Each type's settings come from its registry schema;
 * the server checks them again on save. Changes show in the widget once the dashboard is saved.
 */
export function WidgetSettings(props: {
  readonly widget: DashboardWidget;
  /** The Home the widget's data comes from, or null for the Personal space. */
  readonly contextHomeId: string | null;
  readonly onChange: (config: Record<string, unknown>) => void;
}) {
  const t = useTranslations("Dashboard");
  const { widget, onChange } = props;
  const config = parseConfig(widget.type, widget.config) ?? defaultConfig(widget.type);
  return (
    <div className="flex flex-col gap-4">
      {variantIds(widget.type).length > 0 ? (
        <SelectField
          label={t("settingLayout")}
          description={t("settingLayoutHelp")}
          value={variantOf(widget.type, config) ?? ""}
          options={variantIds(widget.type).map((id) => ({
            value: id,
            label: t(variantLabelKey(widget.type, id)),
          }))}
          onChange={(event) => {
            onChange({ ...config, layout: event.currentTarget.value });
          }}
        />
      ) : null}
      <TypeSettings {...props} />
      {supportsEmptyState(widget.type) ? (
        <SelectField
          label={t("settingEmptyState")}
          description={t("settingEmptyStateHelp")}
          value={emptyStateModeOf(widget.type, config)}
          options={emptyStateModes.map((mode) => ({
            value: mode,
            label: t(`settingEmptyState_${mode}`),
          }))}
          onChange={(event) => {
            onChange({ ...config, emptyState: event.currentTarget.value });
          }}
        />
      ) : null}
    </div>
  );
}

function TypeSettings({
  widget,
  contextHomeId,
  onChange,
}: {
  readonly widget: DashboardWidget;
  /** The Home the widget's data comes from, or null for the Personal space. */
  readonly contextHomeId: string | null;
  readonly onChange: (config: Record<string, unknown>) => void;
}) {
  const t = useTranslations("Dashboard");
  const config = parseConfig(widget.type, widget.config) ?? defaultConfig(widget.type);
  const set = (key: string, value: unknown) => {
    onChange({ ...config, [key]: value });
  };

  switch (widget.type) {
    case "welcome":
      return (
        <Checkbox
          label={t("settingShowDate")}
          checked={config.showDate === true}
          onChange={(event) => {
            set("showDate", event.currentTarget.checked);
          }}
        />
      );
    case "notifications":
      return (
        <SelectField
          label={t("settingCount")}
          value={String(config.count)}
          options={notificationCounts.map((count) => ({
            value: String(count),
            label: t("settingCountOption", { count }),
          }))}
          onChange={(event) => {
            set("count", Number(event.currentTarget.value));
          }}
        />
      );
    case "home-members":
      return (
        <Checkbox
          label={t("settingShowRoles")}
          checked={config.showRoles === true}
          onChange={(event) => {
            set("showRoles", event.currentTarget.checked);
          }}
        />
      );
    case "quick-actions":
    case "ora":
    case "spotify":
    case "home-vacation":
    case "my-points":
    case "top3":
    case "personal-points":
      return <p className="text-helper text-fg-muted">{t("settingsNone")}</p>;
    case "household-balance":
      return (
        <SelectField
          label={t("settingBalancePeriod")}
          value={String(config.period)}
          options={balanceWidgetPeriods.map((period) => ({
            value: period,
            label: t(`settingBalancePeriod_${period}`),
          }))}
          onChange={(event) => {
            set("period", event.currentTarget.value);
          }}
        />
      );
    case "weekly-points":
      return (
        <SelectField
          label={t("settingPointsView")}
          value={String(config.view)}
          options={weeklyPointsViews.map((view) => ({
            value: view,
            label: t(`settingPointsView_${view}`),
          }))}
          onChange={(event) => {
            set("view", event.currentTarget.value);
          }}
        />
      );
    case "points-leaderboard":
      return (
        <div className="flex flex-col gap-3">
          <SelectField
            label={t("settingLeaderboardPeriod")}
            value={String(config.period)}
            options={leaderboardWidgetPeriods.map((period) => ({
              value: period,
              label: t(`settingLeaderboardPeriod_${period}`),
            }))}
            onChange={(event) => {
              set("period", event.currentTarget.value);
            }}
          />
          <SelectField
            label={t("settingCount")}
            value={String(config.count)}
            options={leaderboardWidgetCounts.map((count) => ({
              value: String(count),
              label: t("settingCountOption", { count }),
            }))}
            onChange={(event) => {
              set("count", Number(event.currentTarget.value));
            }}
          />
        </div>
      );
    case "tasks": {
      const parsed = widgetRegistry.tasks.config.safeParse(widget.config);
      const tasks = parsed.success ? parsed.data : widgetRegistry.tasks.config.parse({});
      return <TaskWidgetSettings config={tasks} homeId={contextHomeId} onChange={onChange} />;
    }
    case "my-chores": {
      const parsed = widgetRegistry["my-chores"].config.safeParse(widget.config);
      return (
        <ChoreWidgetSettings
          type="my-chores"
          config={parsed.success ? parsed.data : widgetRegistry["my-chores"].config.parse({})}
          homeId={contextHomeId}
          onChange={onChange}
        />
      );
    }
    case "home-chores": {
      const parsed = widgetRegistry["home-chores"].config.safeParse(widget.config);
      return (
        <ChoreWidgetSettings
          type="home-chores"
          config={parsed.success ? parsed.data : widgetRegistry["home-chores"].config.parse({})}
          homeId={contextHomeId}
          onChange={onChange}
        />
      );
    }
    case "chore-schedule":
      return (
        <div className="flex flex-col gap-4">
          <SelectField
            label={t("settingScheduleLayout")}
            value={String(config.layout)}
            options={choreScheduleLayouts.map((layout) => ({
              value: layout,
              label: layout === "matrix" ? t("scheduleLayoutMatrix") : t("scheduleLayoutCards"),
            }))}
            onChange={(event) => {
              set("layout", event.currentTarget.value);
            }}
          />
          <SelectField
            label={t("settingScheduleLimit")}
            value={String(config.limit)}
            options={choreScheduleLimits.map((limit) => ({
              value: String(limit),
              label: t("settingScheduleLimitOption", { count: limit }),
            }))}
            onChange={(event) => {
              set("limit", Number(event.currentTarget.value));
            }}
          />
        </div>
      );
    case "recipes": {
      const random = config.mode === "random";
      return (
        <div className="flex flex-col gap-3">
          <SelectField
            label={t("settingRecipeMode")}
            value={String(config.mode)}
            options={recipeWidgetModes.map((mode) => ({
              value: mode,
              label: t(`settingRecipeMode_${mode}`),
            }))}
            onChange={(event) => {
              const mode = event.currentTarget.value;
              // Random shows one recipe at a time (with Show another).
              onChange({ ...config, mode, ...(mode === "random" ? { count: 1 } : {}) });
            }}
          />
          <SelectField
            label={t("settingRecipeCount")}
            value={String(random ? 1 : config.count)}
            disabled={random}
            {...(random ? { description: t("settingRecipeCountRandom") } : {})}
            options={recipeWidgetCounts.map((count) => ({
              value: String(count),
              label: t("settingRecipeCountOption", { count }),
            }))}
            onChange={(event) => {
              set("count", Number(event.currentTarget.value));
            }}
          />
        </div>
      );
    }
    case "shopping": {
      const parsed = widgetRegistry.shopping.config.safeParse(widget.config);
      return (
        <ShoppingWidgetSettings
          config={parsed.success ? parsed.data : widgetRegistry.shopping.config.parse({})}
          homeId={contextHomeId}
          onChange={onChange}
        />
      );
    }
    case "meal-planner": {
      const mode = mealWidgetModes.find((value) => value === config.mode) ?? "today";
      return (
        <div className="flex flex-col gap-3">
          <SelectField
            label={t("settingMealMode")}
            value={mode}
            options={mealWidgetModes.map((value) => ({
              value,
              label: {
                today: t("settingMealMode_today"),
                day: t("settingMealMode_day"),
                week: t("settingMealMode_week"),
              }[value],
            }))}
            onChange={(event) => {
              const next = event.currentTarget.value;
              onChange({
                mode: next,
                date:
                  next === "day" ? (typeof config.date === "string" ? config.date : null) : null,
              });
            }}
          />
          {mode === "day" ? (
            <TextField
              label={t("settingMealDate")}
              type="date"
              value={typeof config.date === "string" ? config.date : ""}
              onChange={(event) => {
                set("date", event.currentTarget.value === "" ? null : event.currentTarget.value);
              }}
            />
          ) : null}
        </div>
      );
    }
    case "habits":
      return (
        <SelectField
          label={t("settingHabitCount")}
          value={String(config.count)}
          options={habitWidgetCounts.map((count) => ({
            value: String(count),
            label: t("settingCountOption", { count }),
          }))}
          onChange={(event) => {
            set("count", Number(event.currentTarget.value));
          }}
        />
      );
    case "habit-insights": {
      const parsed = widgetRegistry["habit-insights"].config.safeParse(widget.config);
      return (
        <HabitInsightsWidgetSettings
          config={parsed.success ? parsed.data : widgetRegistry["habit-insights"].config.parse({})}
          homeId={contextHomeId}
          onChange={onChange}
        />
      );
    }
    case "habit-progress": {
      const parsed = widgetRegistry["habit-progress"].config.safeParse(widget.config);
      return (
        <HabitInsightsWidgetSettings
          config={parsed.success ? parsed.data : widgetRegistry["habit-progress"].config.parse({})}
          homeId={contextHomeId}
          onChange={onChange}
          numericOnly
        />
      );
    }
    case "upcoming-events":
      return (
        <div className="flex flex-col gap-4">
          <SelectField
            label={t("settingUpcomingDays")}
            value={String(config.days)}
            options={upcomingEventsDays.map((days) => ({
              value: String(days),
              label: t("settingUpcomingDaysOption", { days }),
            }))}
            onChange={(event) => {
              set("days", Number(event.currentTarget.value));
            }}
          />
          <SelectField
            label={t("settingUpcomingCount")}
            value={String(config.count)}
            options={upcomingEventsCounts.map((count) => ({
              value: String(count),
              label: t("settingCountOption", { count }),
            }))}
            onChange={(event) => {
              set("count", Number(event.currentTarget.value));
            }}
          />
        </div>
      );
    case "goals":
      return (
        <SelectField
          label={t("settingGoalCount")}
          value={String(config.count)}
          options={goalWidgetCounts.map((count) => ({
            value: String(count),
            label: t("settingCountOption", { count }),
          }))}
          onChange={(event) => {
            set("count", Number(event.currentTarget.value));
          }}
        />
      );
    case "progress-overview":
      return (
        <div className="flex flex-col gap-3">
          <Checkbox
            label={t("settingProgressTasks")}
            checked={config.showTasks === true}
            onChange={(event) => {
              set("showTasks", event.currentTarget.checked);
            }}
          />
          <Checkbox
            label={t("settingProgressGoals")}
            checked={config.showGoals === true}
            onChange={(event) => {
              set("showGoals", event.currentTarget.checked);
            }}
          />
          <Checkbox
            label={t("settingProgressHabits")}
            checked={config.showHabits === true}
            onChange={(event) => {
              set("showHabits", event.currentTarget.checked);
            }}
          />
          <SelectField
            label={t("settingProgressCount")}
            value={String(config.count)}
            options={progressOverviewCounts.map((count) => ({
              value: String(count),
              label: t("settingCountOption", { count }),
            }))}
            onChange={(event) => {
              set("count", Number(event.currentTarget.value));
            }}
          />
        </div>
      );
    case "photos": {
      const parsed = widgetRegistry.photos.config.safeParse(widget.config);
      return (
        <PhotoWidgetSettings
          config={parsed.success ? parsed.data : widgetRegistry.photos.config.parse({})}
          homeId={contextHomeId}
          onChange={onChange}
        />
      );
    }
    case "pet-care": {
      const parsed = widgetRegistry["pet-care"].config.safeParse(widget.config);
      return (
        <PetCareWidgetSettings
          config={parsed.success ? parsed.data : widgetRegistry["pet-care"].config.parse({})}
          homeId={contextHomeId}
          onChange={onChange}
        />
      );
    }
    case "mini-ring": {
      const parsed = widgetRegistry["mini-ring"].config.safeParse(widget.config);
      return (
        <MiniRingWidgetSettings
          config={parsed.success ? parsed.data : widgetRegistry["mini-ring"].config.parse({})}
          homeId={contextHomeId}
          onChange={onChange}
        />
      );
    }
    case "multi-ring": {
      const parsed = widgetRegistry["multi-ring"].config.safeParse(widget.config);
      return (
        <MultiRingWidgetSettings
          config={parsed.success ? parsed.data : widgetRegistry["multi-ring"].config.parse({})}
          homeId={contextHomeId}
          onChange={onChange}
        />
      );
    }
    case "weather": {
      const parsed = widgetRegistry.weather.config.safeParse(widget.config);
      return (
        <WeatherWidgetSettings
          config={parsed.success ? parsed.data : widgetRegistry.weather.config.parse({})}
          onChange={onChange}
        />
      );
    }
    case "goal-progress": {
      const parsed = widgetRegistry["goal-progress"].config.safeParse(widget.config);
      return (
        <GoalProgressWidgetSettings
          config={parsed.success ? parsed.data : widgetRegistry["goal-progress"].config.parse({})}
          homeId={contextHomeId}
          onChange={onChange}
        />
      );
    }
    case "chore-approvals": {
      const parsed = widgetRegistry["chore-approvals"].config.safeParse(widget.config);
      return (
        <ChoreWidgetSettings
          type="chore-approvals"
          config={parsed.success ? parsed.data : widgetRegistry["chore-approvals"].config.parse({})}
          homeId={contextHomeId}
          onChange={onChange}
        />
      );
    }
  }
}
