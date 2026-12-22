import { z } from "zod";

import { createSupabaseServerClient } from "@/auth/supabase-server";
import { getEffectiveTimeZone } from "@/preferences/server";
import { databaseFailure, failure, outcomeAnswer, readTaskMutation } from "@/tasks/route-helpers";
import { focusSchema } from "@/tasks/schema";

interface TaskRouteContext {
  readonly params: Promise<{ readonly taskId: string }>;
}

/**
 * Pins or unpins a task as one of the viewer's three for today (Top 3). A private, per-person flag:
 * the database checks that the viewer can see the task, that it is open, and that fewer than three
 * are pinned today in the same Home (or the Personal space). The day is the Home's own, or the
 * viewer's time zone for the Personal space; the zone comes from the server, never from the client.
 * Pinning twice, or unpinning what is not pinned, changes nothing.
 */
export async function PUT(request: Request, { params }: TaskRouteContext): Promise<Response> {
  const input = await readTaskMutation(request, focusSchema);
  if (!input.ok) return input.response;
  const id = z.uuid().safeParse((await params).taskId);
  if (!id.success) return failure(404, "not-found");
  const supabase = await createSupabaseServerClient();
  const zone = await getEffectiveTimeZone();
  const { data, error } = await supabase.rpc("set_task_focus", {
    p_task_id: id.data,
    p_pinned: input.data.pinned,
    p_timezone: zone.timeZone,
  });
  if (error) return databaseFailure("tasks.focus_failed", error);
  return outcomeAnswer("tasks.focus_failed", data[0]?.outcome, { pinned: input.data.pinned });
}
