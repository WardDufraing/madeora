import { BellIcon } from "@madeora/icons";
import { habitWeekOf } from "@madeora/domain/habits";
import { notificationPath } from "@madeora/domain/notifications";
import { getLocale, getTranslations } from "next-intl/server";
import Link from "next/link";

import { EmptyState } from "@/components/ui/states";
import { HabitReminderActions } from "@/components/habits/habit-reminder-actions";
import { formatDateTime, isolate, type DateTimeFormats } from "@/invitations/format";
import type { NotificationView } from "@/notifications/types";
import { isPresetUnit, unitMessageKey } from "@/habits/numeric-keys";
import { petCareCategories, type PetCareCategory } from "@/pets/care-schema";
import { formatTaskDate } from "@/tasks/format";

import { MarkAllReadButton, MarkReadButton } from "./mark-read-buttons";

/** YYYY-MM-DD of `instant` in `timeZone`. */
function localDay(instant: Date, timeZone: string): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(instant);
}

/**
 * The message for a notification: its kind names the event for one kind of reader, the words
 * come from the reader's language. A kind this build does not know still reads as a sentence.
 */
const kindMessage = {
  "account.recovery_code_used": "kindAccountRecoveryCodeUsed",
  "account.recovery_codes_regenerated": "kindAccountRecoveryCodesRegenerated",
  "account.session_reported": "kindAccountSessionReported",
  "account.signed_out_everywhere": "kindAccountSignedOutEverywhere",
  "account.device_trusted": "kindAccountDeviceTrusted",
  "account.backup_email_changed": "kindAccountBackupEmailChanged",
  "account.backup_email_removed": "kindAccountBackupEmailRemoved",
  "account.account_recovery_codes_created": "kindAccountRecoveryCodesCreated",
  "account.recovery_started": "kindAccountRecoveryStarted",
  "account.recovered": "kindAccountRecovered",
  "account.new_device_sign_in": "kindAccountNewDeviceSignIn",
  "account.unfinished_sign_in": "kindAccountUnfinishedSignIn",
  "account.deactivated": "kindAccountDeactivated",
  "account.reactivated": "kindAccountReactivated",
  "account.inactivity_reminder": "kindAccountInactivityReminder",
  "account.signed_in": "kindAccountSignedIn",
  "account.security_report_ready": "kindAccountSecurityReportReady",
  "account.data_export_ready": "kindAccountDataExportReady",
  "account.data_export_failed": "kindAccountDataExportFailed",
  "account.data_export_expiring": "kindAccountDataExportExpiring",
  "account.deletion_requested": "kindAccountDeletionRequested",
  "account.deletion_canceled": "kindAccountDeletionCanceled",
  "home.deletion_started": "kindHomeDeletionStarted",
  "home.restored": "kindHomeRestored",
  "recovery.owner_requested": "kindRecoveryOwnerRequested",
  "recovery.owner_review_started": "kindRecoveryOwnerReviewStarted",
  "recovery.owner_approved": "kindRecoveryOwnerApproved",
  "recovery.claimant_review_started": "kindRecoveryClaimantReviewStarted",
  "recovery.claimant_approved": "kindRecoveryClaimantApproved",
  "recovery.claimant_paused": "kindRecoveryClaimantPaused",
  "recovery.claimant_resumed": "kindRecoveryClaimantResumed",
  "recovery.claimant_rejected": "kindRecoveryClaimantRejected",
  "recovery.claimant_ended_owner_access": "kindRecoveryClaimantEndedOwnerAccess",
  "recovery.claimant_invalid": "kindRecoveryClaimantInvalid",
  "recovery.claimant_completed": "kindRecoveryClaimantCompleted",
  "recovery.claimant_ready": "kindRecoveryClaimantReady",
  "recovery.member_requested": "kindRecoveryMemberRequested",
  "recovery.member_objection_open": "kindRecoveryMemberObjectionOpen",
  "recovery.member_ended": "kindRecoveryMemberEnded",
  "recovery.member_completed": "kindRecoveryMemberCompleted",
  "recovery.former_owner_completed": "kindRecoveryFormerOwnerCompleted",
  "recovery.former_owner_completed_removed": "kindRecoveryFormerOwnerCompletedRemoved",
  "join_request.received": "kindJoinRequestReceived",
  "storage.personal_warning": "kindStoragePersonalWarning",
  "storage.personal_critical": "kindStoragePersonalCritical",
  "google_calendar.authorization_expired": "kindGoogleCalendarExpired",
  "storage.home_warning": "kindStorageHomeWarning",
  "storage.home_critical": "kindStorageHomeCritical",
  "chore.approval_requested": "kindChoreApprovalRequested",
  "chore.claim_released": "kindChoreClaimReleased",
  "chore.reassignment_requested": "kindChoreReassignmentRequested",
  "chore.reassignment_answered": "kindChoreReassignmentAnswered",
  "chore.reassignment_confirmation_needed": "kindChoreReassignmentConfirmationNeeded",
  "chore.reassignment_decided": "kindChoreReassignmentDecided",
  "chore.reassignment_invalidated": "kindChoreReassignmentInvalidated",
  "chore.proposal_decided": "kindChoreProposalDecided",
  "chore.volunteer_invited": "kindChoreVolunteerInvited",
  "chore.volunteer_accepted": "kindChoreVolunteerAccepted",
  "chore.assignment_corrected": "kindChoreAssignmentCorrected",
  "chore.reminder": "kindChoreReminder",
  "habit.contribution_corrected": "kindHabitContributionCorrected",
  "chore.manager_summary": "kindChoreManagerSummary",
  "vacation.invited": "kindVacationInvited",
  "vacation.dates_proposed": "kindVacationDatesProposed",
  "vacation.reminder": "kindVacationReminder",
  "points.awarded": "kindPointsAwarded",
  "points.reversed": "kindPointsReversed",
  "points.bonus": "kindPointsBonus",
  "points.corrected": "kindPointsCorrected",
  "points.adjustment_reversed": "kindPointsAdjustmentReversed",
  "reward.requested": "kindRewardRequested",
  "reward.approved": "kindRewardApproved",
  "reward.rejected": "kindRewardRejected",
  "reward.cancelled": "kindRewardCancelled",
  "reward.fulfilled": "kindRewardFulfilled",
  "reward.unable": "kindRewardUnable",
  "reward.refunded": "kindRewardRefunded",
  "reward.replacement": "kindRewardReplacement",
  "home_copy.approval_requested": "kindHomeCopyApprovalRequested",
  "child.transition_started": "kindChildTransitionStarted",
  "child.transition_completed": "kindChildTransitionCompleted",
  "home_copy.approved": "kindHomeCopyApproved",
  "home_copy.rejected": "kindHomeCopyRejected",
  "home_copy.completed": "kindHomeCopyCompleted",
  "home_copy.failed": "kindHomeCopyFailed",
} as const;

/** A pet-care category's name in the Pets messages. */
const careCategoryKey = {
  feeding: "careFeeding",
  medication: "careMedication",
  grooming: "careGrooming",
  vet_appointment: "careVetAppointment",
  other: "careOther",
} as const satisfies Record<PetCareCategory, string>;

function isPetCareCategory(value: string | null): value is PetCareCategory {
  return value !== null && (petCareCategories as readonly string[]).includes(value);
}

/** Chore notices whose words follow their outcome (S21). */
const choreOutcomeMessage = {
  "chore.claim_released": {
    auto: "kindChoreClaimReleasedAuto",
    manager: "kindChoreClaimReleasedManager",
  },
  "chore.reassignment_answered": {
    accepted: "kindChoreReassignmentAccepted",
    declined: "kindChoreReassignmentDeclined",
    awaiting_manager: "kindChoreReassignmentAwaitingManager",
  },
  "chore.reassignment_decided": {
    confirmed: "kindChoreReassignmentConfirmed",
    refused: "kindChoreReassignmentRefused",
  },
  "chore.proposal_decided": {
    approved: "kindChoreProposalApproved",
    rejected: "kindChoreProposalRejected",
  },
} as const;

type OutcomeKey<T> = T[keyof T];

type MessageKey =
  | (typeof kindMessage)[keyof typeof kindMessage]
  | OutcomeKey<(typeof choreOutcomeMessage)["chore.claim_released"]>
  | OutcomeKey<(typeof choreOutcomeMessage)["chore.reassignment_answered"]>
  | OutcomeKey<(typeof choreOutcomeMessage)["chore.reassignment_decided"]>
  | OutcomeKey<(typeof choreOutcomeMessage)["chore.proposal_decided"]>
  | "kindJoinRequestApproved"
  | "kindJoinRequestDeclined"
  | "kindTaskReminder"
  | "kindTaskReminderDue"
  | "kindHabitReminder"
  | "kindHabitReminderWeekly"
  | "kindHabitPaused"
  | "kindHabitPausedOpen"
  | "kindHabitResumed"
  | "kindHabitPauseEnded"
  | "kindHabitReminderProgress"
  | "kindGoalReminderLead"
  | "kindGoalReminderOverdue"
  | "kindPetCareReminder"
  | "kindCalendarReminder"
  | "kindGoogleCalendarExpired"
  | "kindVacationReminderPetCare"
  | "kindUnknown";

/** The message key for a notification (exported for tests). */
export function messageKeyFor(
  item: Pick<NotificationView, "kind" | "decision"> &
    Partial<
      Pick<
        NotificationView,
        | "dueDate"
        | "reason"
        | "weekly"
        | "resumesOn"
        | "automatic"
        | "progress"
        | "goalReminder"
        | "petCare"
      >
    >,
): MessageKey {
  const outcomes: Readonly<Record<string, MessageKey>> | undefined = (
    choreOutcomeMessage as Readonly<Record<string, Readonly<Record<string, MessageKey>>>>
  )[item.kind];
  const outcome = item.kind === "chore.claim_released" ? item.reason : item.decision;
  if (outcomes && outcome && outcomes[outcome]) return outcomes[outcome];
  if (item.kind === "task.reminder")
    return item.dueDate ? "kindTaskReminderDue" : "kindTaskReminder";
  // S28: a weekly reminder is about the week, a pause notice says until when.
  if (item.kind === "habit.reminder") {
    if (item.weekly) return "kindHabitReminderWeekly";
    return item.progress ? "kindHabitReminderProgress" : "kindHabitReminder";
  }
  if (item.kind === "habit.paused") {
    return item.resumesOn ? "kindHabitPaused" : "kindHabitPausedOpen";
  }
  if (item.kind === "habit.resumed") {
    return item.automatic ? "kindHabitPauseEnded" : "kindHabitResumed";
  }
  // S30: an advance reminder before the deadline, or an overdue one after it.
  if (item.kind === "goal.reminder") {
    return item.goalReminder === "overdue" ? "kindGoalReminderOverdue" : "kindGoalReminderLead";
  }
  // S31: a pet-care reminder; a vacation reminder also names the pet care it does not pause.
  if (item.kind === "pet_care.reminder") return "kindPetCareReminder";
  // S32: an event reminder, with the title only while the reader may see the event.
  if (item.kind === "calendar.reminder") return "kindCalendarReminder";
  if (item.kind === "vacation.reminder" && (item.petCare ?? 0) > 0) {
    return "kindVacationReminderPetCare";
  }
  if (item.kind === "join_request.decided") {
    return item.decision === "declined" ? "kindJoinRequestDeclined" : "kindJoinRequestApproved";
  }
  return (kindMessage as Readonly<Record<string, MessageKey>>)[item.kind] ?? "kindUnknown";
}

/**
 * The person's notifications, newest first, with where each came from (its source Home), when it
 * arrived, whether it is unread and whether it arrived during their quiet hours. Server-rendered
 * from rows the database already limited to this person and their current Homes.
 */
export async function NotificationList({
  items,
  formats,
  now = new Date(),
}: {
  readonly items: readonly NotificationView[];
  readonly formats: DateTimeFormats;
  /** The current instant; tests pass a fixed one. */
  readonly now?: Date;
}) {
  const today = localDay(now, formats.timeZone);
  /**
   * An old habit reminder keeps its Open link but loses Complete and Snooze (S28-L5): a daily one
   * for a day before today would backdate a check-in, and a weekly one from an earlier habit week
   * would complete this week instead. The week is the habit's own (its week start and its today);
   * without it, a weekly reminder offers no actions.
   */
  const reminderCurrent = (item: NotificationView) => {
    if (!item.weekly) return item.onDate === null || item.onDate >= today;
    const week = item.habitWeek;
    return (
      week !== null &&
      item.onDate !== null &&
      habitWeekOf(item.onDate, week.weekStart) === habitWeekOf(week.today, week.weekStart)
    );
  };
  const [t, tn, tp, locale] = await Promise.all([
    getTranslations("Notifications"),
    getTranslations("HabitsNumeric"),
    getTranslations("Pets"),
    getLocale(),
  ]);
  /** The care's title, or its category when the title is concealed from the reader. */
  const careName = (item: NotificationView) =>
    item.careTitle
      ? isolate(item.careTitle)
      : isPetCareCategory(item.careCategory)
        ? tp(careCategoryKey[item.careCategory])
        : t("petCareFallback");
  const number = new Intl.NumberFormat(locale, { maximumFractionDigits: 3 });
  /** "500 / 2,000 mL": the day's point-in-time progress when the reminder was sent. */
  const progressText = (progress: NonNullable<NotificationView["progress"]>) =>
    tn("progressText", {
      total: number.format(progress.total),
      target: number.format(progress.target),
      unit:
        progress.unitKind === "preset" && isPresetUnit(progress.unit)
          ? tn(unitMessageKey(progress.unit, progress.target, locale))
          : isolate(progress.unit),
    });
  if (items.length === 0) {
    return (
      <div data-testid="notifications-empty">
        <EmptyState
          icon={<BellIcon size="lg" />}
          title={t("empty")}
          description={t("emptyHint")}
          action={
            <Link href="/settings/notifications" className="text-body link-action">
              {t("settingsLink")}
            </Link>
          }
        />
      </div>
    );
  }
  const unread = items.some((item) => item.readAt === null);
  const renderItem = (item: NotificationView) => {
    const text = t(messageKeyFor(item), {
      home: item.homeName ? isolate(item.homeName) : t("homeFallback"),
      date: item.objectionEndsAt
        ? formatDateTime(item.objectionEndsAt, formats)
        : item.purgeAt
          ? formatDateTime(item.purgeAt, formats)
          : item.dueDate
            ? formatTaskDate(item.dueDate, formats)
            : item.kind === "habit.paused" && item.resumesOn
              ? formatTaskDate(item.resumesOn, formats)
              : item.kind === "goal.reminder" && item.deadline
                ? formatTaskDate(item.deadline, formats)
                : item.onDate
                  ? formatTaskDate(item.onDate, formats)
                  : "",
      task: item.taskTitle ? isolate(item.taskTitle) : t("taskFallback"),
      habit: item.habitName ? isolate(item.habitName) : t("habitFallback"),
      goal: item.goalName ? isolate(item.goalName) : t("goalFallback"),
      progress: item.progress ? progressText(item.progress) : "",
      pet: item.petName ? isolate(item.petName) : t("petFallback"),
      care: careName(item),
      event: item.eventTitle ? isolate(item.eventTitle) : t("eventFallback"),
      count: item.petCare,
      unassigned: item.petCareUnassigned,
    });
    const href = notificationPath(
      item.kind,
      item.homeId,
      item.kind === "pet_care.reminder"
        ? { petId: item.petId, activityId: item.careActivityId }
        : item.kind === "calendar.reminder"
          ? { eventId: item.eventId, on: item.eventOn }
          : item.taskId
            ? { taskId: item.taskId }
            : item.habitId
              ? { habitId: item.habitId }
              : item.goalId
                ? { goalId: item.goalId }
                : item.occurrenceId
                  ? { occurrenceId: item.occurrenceId }
                  : {},
    );
    const isUnread = item.readAt === null;
    return (
      <li
        key={item.id}
        id={`notification-${item.id}`}
        tabIndex={-1}
        data-testid="notification"
        data-unread={isUnread ? "true" : "false"}
        className={
          isUnread
            ? "flex flex-col gap-2 rounded-card border border-accent-edge bg-accent-subtle p-4"
            : "flex flex-col gap-2 rounded-card border border-line bg-surface p-4"
        }
      >
        <p className="text-body text-fg">
          {isUnread ? (
            <span className="me-2 font-semibold text-accent-fg">{t("unread")}.</span>
          ) : null}
          {text}
        </p>
        <p className={isUnread ? "text-helper text-fg" : "text-helper text-fg-muted"}>
          {item.homeName ? `${t("fromHome", { home: isolate(item.homeName) })} · ` : ""}
          <time dateTime={item.createdAt}>{formatDateTime(item.createdAt, formats)}</time>
          {item.duringQuietHours ? ` · ${t("quietMarker")}` : ""}
        </p>
        {item.kind === "habit.reminder" &&
        item.habitId &&
        item.habitName &&
        reminderCurrent(item) ? (
          <HabitReminderActions
            notificationId={item.id}
            habitId={item.habitId}
            habitName={item.habitName}
            onDate={item.weekly ? null : item.onDate}
            numeric={item.progress !== null}
            href={href}
          />
        ) : null}
        <div className="flex flex-wrap items-start gap-3">
          <Link href={href} className="text-body link-action">
            {t("open")}
          </Link>
          {isUnread ? (
            <MarkReadButton id={item.id} text={text} rowId={`notification-${item.id}`} />
          ) : null}
        </div>
      </li>
    );
  };

  // Grouped by the reader's local day: today's first, everything earlier after it (UI review).
  const todays = items.filter(
    (item) => localDay(new Date(item.createdAt), formats.timeZone) === today,
  );
  const earlier = items.filter(
    (item) => localDay(new Date(item.createdAt), formats.timeZone) !== today,
  );
  const groups = [
    { id: "today", title: t("groupToday"), items: todays },
    { id: "earlier", title: t("groupEarlier"), items: earlier },
  ].filter((group) => group.items.length > 0);

  return (
    <div className="flex max-w-reading flex-col gap-4">
      {unread ? <MarkAllReadButton /> : null}
      {groups.map((group) => (
        <section
          key={group.id}
          aria-labelledby={`notifications-${group.id}`}
          data-testid={`notifications-group-${group.id}`}
          className="flex flex-col gap-3"
        >
          <h2 id={`notifications-${group.id}`} className="text-section-title font-semibold text-fg">
            {group.title}
          </h2>
          <ol className="flex flex-col gap-3">{group.items.map(renderItem)}</ol>
        </section>
      ))}
    </div>
  );
}
