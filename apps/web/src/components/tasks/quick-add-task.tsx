"use client";

import { useTranslations } from "next-intl";
import { useRef, useState } from "react";

import { FormAlert } from "@/components/auth/form-alert";
import { PlusIcon } from "@madeora/icons";
import { RoundButton } from "@/components/ui/round-button";
import { useAnnouncer } from "@/components/ui/use-announcer";
import { sendTaskRequest, TASKS_ENDPOINT, type RevisionResponse } from "@/tasks/api";
import { noMembers } from "@/tasks/format";
import { taskTitleSchema } from "@/tasks/schema";

import { HydrationGate } from "./hydration-gate";
import { useTaskMutation } from "./use-task-mutation";
import { useTaskTexts } from "./use-task-texts";

/**
 * "Add a task" as one always-visible line inside a task widget (reel brief, proposal A): a title
 * only (no due date, priority or assignee; the full form stays one click away on the Tasks page).
 * Enter adds and the field keeps focus for the next one. The task's id is kept until it is saved,
 * so a retry after a lost answer never adds it twice. The server checks the title, the list and
 * the viewer's right to create again.
 */
export function QuickAddTask({
  homeId,
  listId,
}: {
  readonly homeId: string | null;
  readonly listId: string;
}) {
  const t = useTranslations("QuickActions");
  const texts = useTaskTexts(noMembers);
  const { announce, region } = useAnnouncer();
  const input = useRef<HTMLInputElement>(null);
  const [title, setTitle] = useState("");
  const [fieldError, setFieldError] = useState(false);
  const draftId = useRef(crypto.randomUUID());

  const mutation = useTaskMutation(
    `quick-task-create:${listId}`,
    (value: { id: string; title: string }) =>
      sendTaskRequest<RevisionResponse>("POST", TASKS_ENDPOINT, {
        id: value.id,
        homeId,
        listId,
        title: value.title,
        description: null,
        startDate: null,
        dueDate: null,
        priority: null,
        labelIds: [],
        assigneeIds: [],
        recurrence: null,
      }),
    () => {
      announce(t("taskAdded"));
      draftId.current = crypto.randomUUID();
      setTitle("");
      input.current?.focus();
    },
  );

  function submit() {
    if (mutation.busy) return;
    const parsed = taskTitleSchema.safeParse(title);
    if (!parsed.success) {
      setFieldError(true);
      return;
    }
    setFieldError(false);
    mutation.mutate({ id: draftId.current, title: parsed.data });
  }

  return (
    <HydrationGate>
      {region}
      <form
        className="flex shrink-0 items-center gap-2"
        data-testid="quick-add-task"
        onSubmit={(event) => {
          event.preventDefault();
          submit();
        }}
      >
        <input
          ref={input}
          type="text"
          value={title}
          autoComplete="off"
          aria-label={t("addTaskLabel")}
          aria-invalid={fieldError}
          placeholder={t("addTaskPlaceholder")}
          className="min-h-10 min-w-0 flex-1 rounded-control border border-line-control bg-surface px-3 text-body text-fg placeholder:text-fg-muted"
          onChange={(event) => {
            setTitle(event.target.value);
            if (fieldError) setFieldError(false);
          }}
        />
        <RoundButton type="submit" tone="solid" label={t("addTaskButton")} disabled={mutation.busy}>
          <PlusIcon size="sm" />
        </RoundButton>
      </form>
      {mutation.error ? (
        <FormAlert tone="error" announce>
          {texts.failure(mutation.error.failure, mutation.error.detail)}
        </FormAlert>
      ) : null}
    </HydrationGate>
  );
}
