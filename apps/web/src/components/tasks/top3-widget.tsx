import "server-only";

import { getTranslations } from "next-intl/server";

import { ErrorState } from "@/components/ui/states";
import { advanceSeries, listTaskFocus, listTasks } from "@/tasks/data";
import { defaultTaskQuery } from "@/tasks/filters";

import { Top3List } from "./top3-list";

/** How many open tasks the picker offers; the full list stays on the Tasks page. */
const CANDIDATE_LIMIT = 50;

/**
 * The Top 3 widget: the viewer's pinned tasks for today in one context (the Personal space, or one
 * Home), read with the viewer's own session. The picker offers open tasks that are not pinned yet,
 * soonest due first as the Tasks page sorts them; nothing about the pins reaches anyone else.
 */
export async function Top3Widget({ homeId }: { readonly homeId: string | null }) {
  // Recurring series create their due occurrences before anything is read, as every task view does.
  await advanceSeries(homeId);
  const [t, focus, open] = await Promise.all([
    getTranslations("TaskWidgets"),
    listTaskFocus(homeId),
    listTasks(homeId, { ...defaultTaskQuery, status: "open", offset: 0 }, CANDIDATE_LIMIT),
  ]);
  if (focus.status !== "ok" || open.status !== "ok") {
    return <ErrorState title={t("top3FailedTitle")} description={t("failed")} />;
  }
  const pinned = new Set(focus.value.map((task) => task.id));
  return (
    <Top3List
      homeId={homeId}
      items={focus.value.map(({ id, title, completed, canComplete }) => ({
        id,
        title,
        completed,
        canComplete,
      }))}
      candidates={open.value.tasks
        .filter((task) => !pinned.has(task.id))
        .map(({ id, title }) => ({ id, title }))}
    />
  );
}
