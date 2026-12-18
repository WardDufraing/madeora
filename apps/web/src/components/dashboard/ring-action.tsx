"use client";

import { CheckIcon, PlusIcon } from "@madeora/icons";
import { thousandthsToDecimal, toThousandths, type HabitUnitKind } from "@madeora/domain/habits";
import { useTranslations } from "next-intl";
import { useEffect, type ReactNode } from "react";

import { useAddProgress } from "@/components/goals/goal-progress";
import { useGoalMutation } from "@/components/goals/use-goal-mutation";
import { useGoalTexts } from "@/components/goals/use-goal-texts";
import { useHabitCheckins } from "@/components/habits/use-habit-checkins";
import { useHabitContributions } from "@/components/habits/use-habit-contributions";
import { useNumericTexts } from "@/components/habits/use-numeric-texts";
import { useToast } from "@/components/ui/toast";
import { useHydrated } from "@/components/ui/use-hydrated";
import { goalEndpoint, goalEntryEndpoint, sendGoalRequest } from "@/goals/api";
import { newId as newGoalId } from "@/goals/format";
import { newId } from "@/habits/format";

/**
 * What a ring can do for its goal or habit (decided on the server from what the viewer may do
 * now; the database checks it again). A goal with a number adds one to its total, once a day (the next tap
 * that day takes it back), a goal without
 * one is marked achieved, a habit with a daily amount adds its first quick amount (or its whole
 * target), and a habit completed once is completed for today.
 */
export type RingAction =
  | {
      readonly kind: "goal-add";
      readonly goalId: string;
      readonly name: string;
      readonly unit: string | null;
      readonly unitKind: HabitUnitKind | null;
    }
  | {
      /** The goal was already checked today from a ring: tapping again takes that check back. */
      readonly kind: "goal-checked";
      readonly goalId: string;
      readonly name: string;
      readonly entryId: string;
    }
  | {
      readonly kind: "goal-achieve";
      readonly goalId: string;
      readonly name: string;
      readonly revision: number;
    }
  | {
      readonly kind: "habit-add";
      readonly habitId: string;
      readonly name: string;
      readonly revision: number;
      readonly amount: number;
      readonly unit: string;
      readonly unitKind: HabitUnitKind;
    }
  | {
      readonly kind: "habit-check";
      readonly habitId: string;
      readonly name: string;
      readonly today: string;
    };

/** Says a failed change out loud: the pill itself has no room for a message. */
function useFailureToast(text: string | null): void {
  const toast = useToast();
  useEffect(() => {
    if (text) toast.show({ title: text, tone: "error" });
    // Only a new failure text should toast, not a new toast object.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [text]);
}

/**
 * The pill that progresses a ring. With a mouse it appears over the ring while it is hovered or
 * focused (so the number stays readable); on a touch screen it is always there. It names what it
 * adds, so the amount is never a surprise, and reports failures through the shared messages.
 */
function Pill({
  label,
  name,
  icon,
  busy,
  onPress,
  testId,
}: {
  readonly label: ReactNode;
  readonly name: string;
  readonly icon: ReactNode;
  readonly busy: boolean;
  readonly onPress: () => void;
  readonly testId: string;
}) {
  const hydrated = useHydrated();
  return (
    <button
      type="button"
      aria-label={name}
      aria-busy={busy}
      disabled={!hydrated}
      onClick={() => {
        if (!busy) onPress();
      }}
      // On touch screens the pill sits under the ring, in the flow, so it never covers the ring's
      // number or the name below; with a mouse it floats over the ring's centre on hover or focus.
      className="z-10 mt-1 inline-flex max-w-full cursor-pointer items-center gap-0.5 overflow-hidden rounded-full border border-accent bg-accent px-2 py-1 text-helper font-semibold whitespace-nowrap text-on-accent shadow-raised press-feedback focus-visible:opacity-100 disabled:cursor-not-allowed disabled:opacity-60 [@media(hover:hover)_and_(pointer:fine)]:absolute [@media(hover:hover)_and_(pointer:fine)]:start-1/2 [@media(hover:hover)_and_(pointer:fine)]:top-1/2 [@media(hover:hover)_and_(pointer:fine)]:mt-0 [@media(hover:hover)_and_(pointer:fine)]:-translate-x-1/2 [@media(hover:hover)_and_(pointer:fine)]:-translate-y-1/2 [@media(hover:hover)_and_(pointer:fine)]:rtl:translate-x-1/2 [@media(hover:hover)_and_(pointer:fine)]:opacity-0 [@media(hover:hover)_and_(pointer:fine)]:group-focus-within/ring:opacity-100 [@media(hover:hover)_and_(pointer:fine)]:group-hover/ring:opacity-100"
      data-testid={testId}
    >
      {icon}
      {label}
    </button>
  );
}

function GoalAdd({ action }: { readonly action: Extract<RingAction, { kind: "goal-add" }> }) {
  const t = useTranslations("Dashboard");
  const texts = useGoalTexts();
  const add = useAddProgress(
    { id: action.goalId, title: action.name, unit: action.unit, unitKind: action.unitKind },
    "ring",
  );
  const amount = texts.amount(1, action.unit, action.unitKind);
  useFailureToast(add.error ? texts.failure(add.error.failure) : null);
  return (
    <Pill
      testId="ring-goal-add"
      name={t("ringGoalAdd", { amount, name: action.name })}
      icon={<PlusIcon aria-hidden="true" className="size-4" />}
      label={amount}
      busy={add.busy}
      onPress={() => {
        add.reset();
        add.mutate({ id: newGoalId(), quantity: "1", note: null });
      }}
    />
  );
}

function GoalChecked({
  action,
}: {
  readonly action: Extract<RingAction, { kind: "goal-checked" }>;
}) {
  const t = useTranslations("Dashboard");
  const texts = useGoalTexts();
  const undo = useGoalMutation(`goal:${action.goalId}:undo`, () =>
    sendGoalRequest("PATCH", goalEntryEndpoint(action.entryId), { action: "reverse" }),
  );
  useFailureToast(undo.error ? texts.failure(undo.error.failure) : null);
  return (
    <Pill
      testId="ring-goal-checked"
      name={t("ringGoalChecked", { name: action.name })}
      icon={<CheckIcon aria-hidden="true" className="size-4" />}
      label={null}
      busy={undo.busy}
      onPress={() => {
        undo.reset();
        undo.mutate(undefined);
      }}
    />
  );
}

function GoalAchieve({
  action,
}: {
  readonly action: Extract<RingAction, { kind: "goal-achieve" }>;
}) {
  const t = useTranslations("Dashboard");
  const texts = useGoalTexts();
  const toast = useToast();
  const achieve = useGoalMutation(
    `goal:${action.goalId}`,
    () =>
      sendGoalRequest("POST", goalEndpoint(action.goalId, "achievement"), {
        revision: action.revision,
        achieved: true,
      }),
    () => {
      toast.show({ title: t("ringGoalAchievedToast", { name: action.name }), tone: "success" });
    },
  );
  useFailureToast(achieve.error ? texts.failure(achieve.error.failure) : null);
  return (
    <Pill
      testId="ring-goal-achieve"
      name={t("ringGoalAchieve", { name: action.name })}
      icon={<CheckIcon aria-hidden="true" className="size-4" />}
      label={null}
      busy={achieve.busy}
      onPress={() => {
        achieve.mutate(undefined);
      }}
    />
  );
}

function HabitAdd({ action }: { readonly action: Extract<RingAction, { kind: "habit-add" }> }) {
  const t = useTranslations("Dashboard");
  const texts = useNumericTexts();
  const contributions = useHabitContributions(`habit:${action.habitId}`);
  const label = texts.amount(action.amount, action.unit, action.unitKind);
  useFailureToast(contributions.failureText);
  return (
    <Pill
      testId="ring-habit-add"
      name={t("ringHabitAdd", { amount: label, name: action.name })}
      icon={<PlusIcon aria-hidden="true" className="size-4" />}
      label={label}
      busy={contributions.add.busy}
      onPress={() => {
        contributions.reset();
        contributions.add.mutate({
          id: newId(),
          habitId: action.habitId,
          name: action.name,
          quantity: thousandthsToDecimal(toThousandths(action.amount)),
          label,
          onDate: null,
          enteredUnit: null,
          source: "widget",
          revision: action.revision,
        });
      }}
    />
  );
}

function HabitCheck({ action }: { readonly action: Extract<RingAction, { kind: "habit-check" }> }) {
  const t = useTranslations("Dashboard");
  const checkins = useHabitCheckins(`habit:${action.habitId}`);
  useFailureToast(checkins.failureText);
  return (
    <Pill
      testId="ring-habit-check"
      name={t("ringHabitCheck", { name: action.name })}
      icon={<CheckIcon aria-hidden="true" className="size-4" />}
      label={null}
      busy={checkins.complete.busy}
      onPress={() => {
        checkins.reset();
        checkins.complete.mutate({
          habitId: action.habitId,
          name: action.name,
          onDate: action.today,
          source: "widget",
        });
      }}
    />
  );
}

export function RingActionButton({ action }: { readonly action: RingAction }) {
  switch (action.kind) {
    case "goal-add":
      return <GoalAdd action={action} />;
    case "goal-checked":
      return <GoalChecked action={action} />;
    case "goal-achieve":
      return <GoalAchieve action={action} />;
    case "habit-add":
      return <HabitAdd action={action} />;
    case "habit-check":
      return <HabitCheck action={action} />;
  }
}
