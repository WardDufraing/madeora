"use client";

import { useTranslations } from "next-intl";
import { createContext, useContext, type ReactNode } from "react";

import { useUndo } from "@/components/ui/use-undo";
import { sendTaskRequest, TASKS_ENDPOINT, type CompletionResponse } from "@/tasks/api";

import { useTaskMutation } from "./use-task-mutation";
import { useTaskTexts } from "./use-task-texts";
import { noMembers } from "@/tasks/format";

type OfferUndo = (task: { readonly id: string; readonly title: string }) => void;

const UndoContext = createContext<OfferUndo | null>(null);

/** The task list's way to offer an Undo after a tick; null where no Undo is shown (a calendar day). */
export function useTaskUndo(): OfferUndo | null {
  return useContext(UndoContext);
}

/**
 * Keeps the Undo of a ticked task alive around the widget's list: when the tick empties the list
 * the list is replaced by the empty state, but this stays mounted, so the Undo is still there. The
 * Undo sends its own reopen request (the same endpoint as unticking the box).
 */
export function TaskWidgetUndo({ children }: { readonly children: ReactNode }) {
  const t = useTranslations("QuickActions");
  const texts = useTaskTexts(noMembers);
  const undo = useUndo();
  const reopen = useTaskMutation("task-widget-undo", (task: { id: string }) =>
    sendTaskRequest<CompletionResponse>("PUT", `${TASKS_ENDPOINT}/${task.id}/completion`, {
      completed: false,
    }),
  );
  const offer: OfferUndo = (task) => {
    undo.offer(t("taskDone", { task: task.title }), () => {
      reopen.mutate(task);
    });
  };
  return (
    <UndoContext value={offer}>
      <div className="flex h-full min-h-0 flex-col gap-2" data-testid="task-widget-undo">
        <div className="min-h-0 flex-1">{children}</div>
        <div className="shrink-0 empty:hidden">{undo.region}</div>
        {reopen.error ? (
          <p className="text-helper text-danger" role="alert">
            {texts.failure(reopen.error.failure)}
          </p>
        ) : null}
      </div>
    </UndoContext>
  );
}
