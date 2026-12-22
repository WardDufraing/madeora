import { useTranslations } from "next-intl";

import type { WidgetType } from "@/dashboard/widgets";

/**
 * Each widget type's name and what it shows, translated. Works in server and client components. A
 * new widget type fails the type check here until it has readable text.
 */
export function useWidgetLabels(): {
  readonly name: (type: WidgetType) => string;
  /** The name on the personal dashboard when it shows personal data, where it differs. */
  readonly personalName: (type: WidgetType) => string;
  readonly description: (type: WidgetType) => string;
} {
  const t = useTranslations("Dashboard");
  const names: { readonly [T in WidgetType]: string } = {
    welcome: t("widgetWelcome"),
    "quick-actions": t("widgetQuickActions"),
    notifications: t("widgetNotifications"),
    "home-members": t("widgetHomeMembers"),
    tasks: t("widgetTasks"),
    top3: t("widgetTop3"),
    "my-chores": t("widgetMyChores"),
    "home-chores": t("widgetHomeChores"),
    "chore-approvals": t("widgetChoreApprovals"),
    "chore-schedule": t("widgetChoreSchedule"),
    "home-vacation": t("widgetHomeVacation"),
    "weekly-points": t("widgetWeeklyPoints"),
    "points-leaderboard": t("widgetPointsLeaderboard"),
    "my-points": t("widgetMyPoints"),
    "household-balance": t("widgetHouseholdBalance"),
    "personal-points": t("widgetPersonalPoints"),
    recipes: t("widgetRecipes"),
    shopping: t("widgetShopping"),
    "meal-planner": t("widgetMealPlanner"),
    habits: t("widgetHabits"),
    "habit-insights": t("widgetHabitInsights"),
    "habit-progress": t("widgetHabitProgress"),
    goals: t("widgetGoals"),
    "goal-progress": t("widgetGoalProgress"),
    "progress-overview": t("widgetProgressOverview"),
    "mini-ring": t("widgetMiniRing"),
    "multi-ring": t("widgetMultiRing"),
    weather: t("widgetWeather"),
    "pet-care": t("widgetPetCare"),
    "upcoming-events": t("widgetUpcomingEvents"),
    photos: t("widgetPhotos"),
    ora: t("widgetOra"),
    spotify: t("widgetSpotify"),
  };
  const descriptions: { readonly [T in WidgetType]: string } = {
    welcome: t("widgetWelcomeDescription"),
    "quick-actions": t("widgetQuickActionsDescription"),
    notifications: t("widgetNotificationsDescription"),
    "home-members": t("widgetHomeMembersDescription"),
    tasks: t("widgetTasksDescription"),
    top3: t("widgetTop3Description"),
    "my-chores": t("widgetMyChoresDescription"),
    "home-chores": t("widgetHomeChoresDescription"),
    "chore-approvals": t("widgetChoreApprovalsDescription"),
    "chore-schedule": t("widgetChoreScheduleDescription"),
    "home-vacation": t("widgetHomeVacationDescription"),
    "weekly-points": t("widgetWeeklyPointsDescription"),
    "points-leaderboard": t("widgetPointsLeaderboardDescription"),
    "my-points": t("widgetMyPointsDescription"),
    "household-balance": t("widgetHouseholdBalanceDescription"),
    "personal-points": t("widgetPersonalPointsDescription"),
    recipes: t("widgetRecipesDescription"),
    shopping: t("widgetShoppingDescription"),
    "meal-planner": t("widgetMealPlannerDescription"),
    habits: t("widgetHabitsDescription"),
    "habit-insights": t("widgetHabitInsightsDescription"),
    "habit-progress": t("widgetHabitProgressDescription"),
    goals: t("widgetGoalsDescription"),
    "goal-progress": t("widgetGoalProgressDescription"),
    "progress-overview": t("widgetProgressOverviewDescription"),
    "mini-ring": t("widgetMiniRingDescription"),
    "multi-ring": t("widgetMultiRingDescription"),
    weather: t("widgetWeatherDescription"),
    "pet-care": t("widgetPetCareDescription"),
    "upcoming-events": t("widgetUpcomingEventsDescription"),
    photos: t("widgetPhotosDescription"),
    ora: t("widgetOraDescription"),
    spotify: t("widgetSpotifyDescription"),
  };
  const personalNames: { readonly [T in WidgetType]?: string } = {
    tasks: t("widgetPersonalTasks"),
    recipes: t("widgetPersonalRecipes"),
    shopping: t("widgetPersonalShopping"),
    "meal-planner": t("widgetPersonalMealPlanner"),
    habits: t("widgetPersonalHabits"),
    "habit-insights": t("widgetPersonalHabitInsights"),
    "habit-progress": t("widgetPersonalHabitProgress"),
    goals: t("widgetPersonalGoals"),
    "progress-overview": t("widgetPersonalProgressOverview"),
    "goal-progress": t("widgetPersonalGoalProgress"),
    "upcoming-events": t("widgetPersonalUpcomingEvents"),
    photos: t("widgetPersonalPhotos"),
  };
  return {
    name: (type) => names[type],
    personalName: (type) => personalNames[type] ?? names[type],
    description: (type) => descriptions[type],
  };
}
