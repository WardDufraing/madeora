"use client";

import { useTranslations } from "next-intl";
import Link from "next/link";
import { useId, useState } from "react";

import { progressFraction, thousandthsToDecimal, toThousandths } from "@madeora/domain/habits";

import { FormAlert } from "@/components/auth/form-alert";
import { cx } from "@/components/ui/cx";
import { useHydrated } from "@/components/ui/use-hydrated";
import type { HabitDetail } from "@/habits/api";
import { habitsPath, newId } from "@/habits/format";
import type { HabitLook } from "@/habits/looks";

import { useHabitContributions } from "./use-habit-contributions";
import { useNumericTexts } from "./use-numeric-texts";

/** At most this many dots; a bigger target shows ten dots that stand for equal parts of it. */
const MAX_DOTS = 10;

/** A glass that fills from the bottom with the day's progress. Decorative: the figures are text. */
function GlassArt({ fraction }: { readonly fraction: number }) {
  const clipId = useId();
  const top = 8;
  const height = 56;
  const filled = Math.round(height * fraction);
  return (
    <svg viewBox="0 0 48 72" className="h-20 w-14 shrink-0" aria-hidden="true" focusable="false">
      <defs>
        <clipPath id={clipId}>
          <path d="M6 8h36l-4 56a4 4 0 0 1-4 4H14a4 4 0 0 1-4-4z" />
        </clipPath>
      </defs>
      <rect
        x="0"
        y={top + height - filled}
        width="48"
        height={filled}
        className="fill-accent transition-all motion-reduce:transition-none"
        clipPath={`url(#${clipId})`}
      />
      <path
        d="M6 8h36l-4 56a4 4 0 0 1-4 4H14a4 4 0 0 1-4-4z"
        className="fill-none stroke-line-control"
        strokeWidth="2.5"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** An open book whose right page fills with ruled lines as pages are read. */
function BookArt({ fraction }: { readonly fraction: number }) {
  const lines = Math.round(5 * fraction);
  return (
    <svg viewBox="0 0 64 48" className="h-16 w-20 shrink-0" aria-hidden="true" focusable="false">
      <path
        d="M32 8C26 4 14 4 6 8v34c8-4 20-4 26 0 6-4 18-4 26 0V8c-8-4-20-4-26 0zM32 8v34"
        className="fill-none stroke-line-control"
        strokeWidth="2.5"
        strokeLinejoin="round"
      />
      {Array.from({ length: 5 }, (_, index) => (
        <path
          key={index}
          d={`M38 ${String(16 + index * 5.5)}h14`}
          strokeWidth="2.5"
          strokeLinecap="round"
          className={index < lines ? "stroke-accent" : "stroke-track"}
        />
      ))}
    </svg>
  );
}

/**
 * A numeric habit's own widget, for a habit with a look (glass: water, book: reading): the picture,
 * the day as "4 /8", a row of dots, and minus and plus buttons. Plus adds the habit's first quick-add
 * (one when it has none), more quick-adds follow as small buttons. Minus takes back the last amount
 * this person added here (the same Undo the confirmation offers); it is off when there is none, as
 * progress is only ever removed by undoing a contribution.
 */
export function HabitLookWidget({
  habit,
  look,
}: {
  readonly habit: HabitDetail;
  readonly look: Exclude<HabitLook, "plain">;
}) {
  const t = useTranslations("HabitsNumeric");
  const texts = useNumericTexts();
  const hydrated = useHydrated();
  const contributions = useHabitContributions(`habit:${habit.id}`);
  const [last, setLast] = useState<readonly { id: string }[]>([]);
  const { unit, unitKind } = habit.tracking;
  const progress = habit.progress;
  if (unit === null || unitKind === null) return null;
  const may = habit.access !== "view" && habit.contributionBlock === null;
  const total = progress?.total ?? 0;
  const target = progress?.target ?? habit.tracking.target ?? 0;
  const fraction = target > 0 ? progressFraction(total, target) : 0;
  const steps = habit.tracking.quickAdds.length > 0 ? habit.tracking.quickAdds : [1];
  const [first = 1, ...more] = steps;
  const dotCount = Math.min(Math.max(Math.ceil(target), 1), MAX_DOTS);
  const lit = Math.round(fraction * dotCount);
  const numbers = new Intl.NumberFormat(texts.locale);
  const summary = texts.progress(total, target, unit, unitKind);
  const add = (amount: number) => {
    const label = texts.amount(amount, unit, unitKind);
    contributions.reset();
    contributions.add.mutate(
      {
        id: newId(),
        habitId: habit.id,
        name: habit.name,
        quantity: thousandthsToDecimal(toThousandths(amount)),
        label,
        onDate: null,
        enteredUnit: null,
        source: "widget",
        revision: habit.revision,
      },
      {
        onSuccess: (result) => {
          if (result.contributionId) {
            const contributionId = result.contributionId;
            setLast((rows) => [...rows, { id: contributionId }]);
          }
        },
      },
    );
  };
  const takeBack = () => {
    const row = last.at(-1);
    if (!row) return;
    contributions.reset();
    contributions.update.mutate(
      { contributionId: row.id, name: habit.name, action: "undo" },
      {
        onSuccess: () => {
          setLast((rows) => rows.filter((entry) => entry.id !== row.id));
        },
        // Already undone elsewhere (the confirmation's Undo): nothing is left to take back.
        onError: () => {
          setLast((rows) => rows.filter((entry) => entry.id !== row.id));
        },
      },
    );
  };
  const busy = contributions.add.busy || contributions.update.busy;
  const round =
    "inline-flex size-9 shrink-0 items-center justify-center rounded-full border border-line-control text-body font-semibold text-fg press-feedback disabled:cursor-not-allowed disabled:opacity-50";
  return (
    <div className="flex flex-col gap-2" data-testid="habit-look-widget" data-look={look}>
      <div className="flex items-center gap-3">
        {look === "glass" ? <GlassArt fraction={fraction} /> : <BookArt fraction={fraction} />}
        <div className="flex min-w-0 flex-1 flex-col gap-1.5">
          <Link
            href={habitsPath(habit.homeId, habit.id)}
            className="truncate text-body font-medium text-fg underline-offset-4 hover:underline"
          >
            <bdi>{habit.name}</bdi>
          </Link>
          <p className="text-section-title font-semibold text-fg" aria-hidden="true">
            {numbers.format(total)}
            <span className="text-body font-normal text-fg-muted"> /{numbers.format(target)}</span>
          </p>
          <p className="text-helper text-fg-muted" data-testid="habit-progress-text">
            {summary}
          </p>
          <span
            role="progressbar"
            aria-label={t("progressBarLabel", { habit: habit.name })}
            aria-valuemin={0}
            aria-valuemax={target}
            aria-valuenow={Math.min(total, target)}
            aria-valuetext={summary}
            className="flex items-center gap-1"
          >
            {Array.from({ length: dotCount }, (_, index) => (
              <span
                key={index}
                aria-hidden="true"
                className={cx(
                  "size-2.5 rounded-full border",
                  index < lit ? "border-accent-edge bg-accent" : "border-line-control bg-track",
                )}
              />
            ))}
          </span>
        </div>
      </div>
      {may ? (
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            className={round}
            disabled={!hydrated || busy || last.length === 0}
            aria-label={t("lookTakeBack", { habit: habit.name })}
            onClick={takeBack}
            data-testid="habit-look-minus"
          >
            −
          </button>
          <button
            type="button"
            className={cx(round, "border-accent bg-accent text-on-accent")}
            disabled={!hydrated || busy}
            aria-label={t("quickAddButtonLabel", {
              amount: texts.amount(first, unit, unitKind),
              habit: habit.name,
            })}
            onClick={() => {
              add(first);
            }}
            data-testid="habit-look-plus"
          >
            +
          </button>
          {more.map((amount) => (
            <button
              key={amount}
              type="button"
              className="inline-flex min-h-9 items-center rounded-full border border-line-control px-3 text-helper font-medium text-fg press-feedback disabled:cursor-not-allowed disabled:opacity-50"
              disabled={!hydrated || busy}
              aria-label={t("quickAddButtonLabel", {
                amount: texts.amount(amount, unit, unitKind),
                habit: habit.name,
              })}
              onClick={() => {
                add(amount);
              }}
              data-testid="habit-look-more"
            >
              {`+${numbers.format(amount)}`}
            </button>
          ))}
        </div>
      ) : progress === null && habit.contributionBlock ? (
        <p className="text-helper text-fg-muted">{texts.block(habit.contributionBlock)}</p>
      ) : null}
      {contributions.failureText ? (
        <FormAlert tone="error" announce>
          {contributions.failureText}
        </FormAlert>
      ) : null}
      {may ? (
        <Link href={habitsPath(habit.homeId, habit.id)} className="text-helper link-action">
          {t("widgetAddOther")}
        </Link>
      ) : null}
    </div>
  );
}
