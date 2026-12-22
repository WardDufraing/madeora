"use client";

import { useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import Link from "next/link";

import { FormAlert } from "@/components/auth/form-alert";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { SelectField } from "@/components/ui/select-field";
import { useAnnouncer } from "@/components/ui/use-announcer";
import { isolate } from "@/invitations/format";
import { sendTaskRequest, TASKS_ENDPOINT, type TaskFailure } from "@/tasks/api";
import { tasksPath } from "@/tasks/format";

import { useTaskMutation } from "./use-task-mutation";

/** The most tasks a person can pin for one day (the database enforces it again). */
export const TOP3_SLOTS = 3;

export interface Top3Item {
  readonly id: string;
  readonly title: string;
  readonly completed: boolean;
  readonly canComplete: boolean;
}

export interface Top3ListProps {
  readonly homeId: string | null;
  readonly items: readonly Top3Item[];
  /** Open tasks that can still be pinned, newest decisions first as the server sorted them. */
  readonly candidates: readonly { readonly id: string; readonly title: string }[];
}

const failureKey = {
  limitReached: "top3ErrorLimit",
  taskCompleted: "top3ErrorCompleted",
  listUnavailable: "top3ErrorListUnavailable",
  notFound: "top3ErrorGone",
  signedOut: "top3ErrorSignedOut",
  network: "top3ErrorNetwork",
} as const satisfies Partial<Record<TaskFailure, string>>;

/**
 * A person's Top 3 for today (spec: tasks stay the one source; this only marks which ones the
 * person chose to focus on). Up to three pinned tasks with the completion box, a counter of how
 * many are done, and a labelled picker for the next one. Every change goes through the API and the
 * page refreshes afterwards, so the list always shows the database's state.
 */
export function Top3List({ homeId, items, candidates }: Top3ListProps) {
  const t = useTranslations("TaskWidgets");
  const [choice, setChoice] = useState("");
  const { announce, region } = useAnnouncer();
  const scope = `top3:${homeId ?? "personal"}`;

  const completion = useTaskMutation(
    `${scope}:completion`,
    ({ task, completed }: { readonly task: Top3Item; readonly completed: boolean }) =>
      sendTaskRequest("PUT", `${TASKS_ENDPOINT}/${task.id}/completion`, { completed }),
    (_result, { task, completed }) => {
      announce(
        completed
          ? t("top3AnnounceDone", { task: isolate(task.title) })
          : t("top3AnnounceReopened", { task: isolate(task.title) }),
      );
    },
  );
  const pin = useTaskMutation(
    `${scope}:pin`,
    ({
      taskId,
      pinned,
    }: {
      readonly taskId: string;
      readonly pinned: boolean;
      readonly title: string;
    }) => sendTaskRequest("PUT", `${TASKS_ENDPOINT}/${taskId}/focus`, { pinned }),
    (_result, { pinned, title }) => {
      if (pinned) setChoice("");
      announce(
        pinned
          ? t("top3AnnouncePinned", { task: isolate(title) })
          : t("top3AnnounceUnpinned", { task: isolate(title) }),
      );
    },
  );

  const done = items.filter((item) => item.completed).length;
  const free = TOP3_SLOTS - items.length;
  const options = useMemo(
    () => [
      { value: "", label: t("top3Choose") },
      ...candidates.map((task) => ({ value: task.id, label: task.title })),
    ],
    [candidates, t],
  );
  const error = completion.error ?? pin.error;
  const failure = error?.failure;
  const message = failure
    ? t(failure in failureKey ? failureKey[failure as keyof typeof failureKey] : "top3ErrorFailed")
    : null;

  return (
    <div className="flex flex-col gap-3" data-testid="top3-widget">
      {region}
      <p className="flex items-baseline gap-2" data-testid="top3-counter">
        <span className="sr-only">{t("top3Progress", { done, total: items.length })}</span>
        <span aria-hidden="true" className="text-3xl leading-none font-bold text-fg tabular-nums">
          {done}
          <span className="text-fg-muted">/{TOP3_SLOTS}</span>
        </span>
        <span aria-hidden="true" className="text-helper text-fg-muted">
          {t("top3Done")}
        </span>
      </p>
      {message ? (
        <FormAlert tone="error" announce>
          {message}
        </FormAlert>
      ) : null}
      {items.length > 0 ? (
        <ul className="flex flex-col gap-2">
          {items.map((task) => (
            <li key={task.id} className="flex items-start gap-3" data-testid="top3-item">
              {task.canComplete ? (
                <Checkbox
                  label={t("top3Complete", { task: task.title })}
                  className="mt-0.5 [&_label]:sr-only"
                  checked={task.completed}
                  disabled={completion.busy}
                  onChange={(event) => {
                    completion.mutate({ task, completed: event.target.checked });
                  }}
                />
              ) : (
                <span className="mt-0.5 text-helper text-fg-muted">
                  {task.completed ? t("top3StatusDone") : t("top3StatusOpen")}
                </span>
              )}
              <Link
                href={`${tasksPath(homeId)}/${task.id}`}
                className={`min-w-0 flex-1 font-medium text-fg underline-offset-2 hover:underline ${task.completed ? "line-through" : ""}`}
              >
                <bdi>{task.title}</bdi>
              </Link>
              <Button
                variant="ghost"
                size="sm"
                disabled={pin.busy}
                aria-label={t("top3Remove", { task: task.title })}
                onClick={() => {
                  pin.mutate({ taskId: task.id, pinned: false, title: task.title });
                }}
              >
                {t("top3RemoveShort")}
              </Button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-helper text-fg-muted" data-testid="top3-empty">
          {t("top3Empty")}
        </p>
      )}
      {free > 0 ? (
        candidates.length > 0 ? (
          <form
            className="flex flex-wrap items-end gap-2"
            onSubmit={(event) => {
              event.preventDefault();
              const task = candidates.find((candidate) => candidate.id === choice);
              if (task) pin.mutate({ taskId: task.id, pinned: true, title: task.title });
            }}
          >
            <SelectField
              className="min-w-0 flex-1"
              label={t("top3Add", { count: free })}
              value={choice}
              options={options}
              onChange={(event) => {
                setChoice(event.target.value);
              }}
            />
            <Button type="submit" variant="secondary" disabled={choice === "" || pin.busy}>
              {t("top3AddButton")}
            </Button>
          </form>
        ) : (
          <p className="text-helper text-fg-muted" data-testid="top3-no-candidates">
            {t("top3NoCandidates")}
          </p>
        )
      ) : null}
    </div>
  );
}
