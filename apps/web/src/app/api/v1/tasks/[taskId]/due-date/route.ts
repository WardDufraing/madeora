import { z } from "zod";

import { createSupabaseServerClient } from "@/auth/supabase-server";
import { getTask } from "@/tasks/data";
import { databaseFailure, failure, outcomeAnswer, readTaskMutation } from "@/tasks/route-helpers";
import { rescheduleTaskSchema } from "@/tasks/schema";

interface TaskRouteContext {
  readonly params: Promise<{ readonly taskId: string }>;
}

const toTime = (date: string) => Date.parse(`${date}T00:00:00Z`);

/**
 * Moves a plain (not repeating) task to another due date, keeping everything else (the week
 * timeline's drag). The task is read with the person's own session, so one they cannot see answers
 * 404; the change goes through the same database function and checks as a task edit, which decides
 * who may and rejects a stale revision (409). A start date that would end up after the new due
 * date moves by the same distance.
 */
export async function PUT(request: Request, { params }: TaskRouteContext): Promise<Response> {
  const input = await readTaskMutation(request, rescheduleTaskSchema);
  if (!input.ok) return input.response;
  const id = z.uuid().safeParse((await params).taskId);
  if (!id.success) return failure(404, "not-found");
  const current = await getTask(id.data);
  if (current.status === "not-found") return failure(404, "not-found");
  if (current.status !== "ok") return failure(503, "failed");
  const task = current.value;
  if (task.series !== null) return failure(409, "failed");
  const { dueDate, expectedRevision } = input.data;
  let startDate = task.startDate;
  if (startDate !== null && startDate > dueDate) {
    const lead = task.dueDate !== null ? Math.max(toTime(task.dueDate) - toTime(startDate), 0) : 0;
    startDate = new Date(toTime(dueDate) - lead).toISOString().slice(0, 10);
    if (startDate > dueDate) startDate = dueDate;
  }
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc("update_task", {
    p_task_id: id.data,
    p_expected_revision: expectedRevision,
    p_title: task.title,
    p_label_ids: task.labels.map((label) => label.id),
    ...(task.description !== null ? { p_description: task.description } : {}),
    ...(startDate !== null ? { p_start_date: startDate } : {}),
    p_due_date: dueDate,
    ...(task.priority !== null ? { p_priority: task.priority } : {}),
  });
  if (error) return databaseFailure("tasks.reschedule_failed", error);
  const row = data[0];
  return outcomeAnswer(
    "tasks.reschedule_failed",
    row?.outcome,
    { revision: row?.revision },
    { revision: row?.revision },
  );
}
