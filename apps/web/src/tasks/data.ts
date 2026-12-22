import "server-only";

import { z } from "zod";

import { createSupabaseServerClient } from "@/auth/supabase-server";
import { isoDate } from "@/preferences/regional";
import { getEffectiveTimeZone } from "@/preferences/server";

import { type IsoWeekday, recurrenceFrequencies } from "@madeora/domain/tasks";

import type {
  CommentPage,
  OccurrencePage,
  OccurrenceStatus,
  TaskDetail,
  TaskLabel,
  TaskListSummary,
  TaskCalendar,
  TaskPage,
  TaskRow,
} from "./api";
import { logTasks } from "./log";
import {
  type CalendarQuery,
  dateOnlySchema,
  isLabelColor,
  type OccurrenceFilter,
  TASK_LIMITS,
  taskPriorities,
  type TaskQuery,
} from "./schema";

/**
 * Server reads of tasks (S18), always with the signed-in person's own Supabase session: the database
 * answers only what they may see now, so a Home they left or a task that is not theirs is simply not
 * there. Nothing here is cached across requests (personalized data, architecture.md §9).
 */

export type Read<T> =
  | { readonly status: "ok"; readonly value: T }
  /** Not a Home the person belongs to (or none such), or not theirs to see. */
  | { readonly status: "not-found" }
  | { readonly status: "unavailable" };

/** Widens a value to include null, because the generated database types do not. */
function nullable<T>(value: T): T | null {
  return value;
}

function failed<T>(event: string, error: { readonly code?: string }): Read<T> {
  if (error.code === "42501") return { status: "not-found" };
  logTasks(event, error.code);
  return { status: "unavailable" };
}

const homeArg = (homeId: string | null) => (homeId ? { p_home_id: homeId } : {});

/** The person's "today" for their Personal space, in their effective timezone (a Home uses its own). */
export async function personalToday(): Promise<string> {
  const zone = await getEffectiveTimeZone();
  return isoDate(new Date(), zone.timeZone);
}

/**
 * How many tasks of the context were completed on each of the last seven days, oldest first and
 * today last (a Home's own days; the person's for Personal). Only counts, never tasks.
 */
export async function countTasksDoneByDay(homeId: string | null): Promise<Read<number[]>> {
  const supabase = await createSupabaseServerClient();
  const zone = await getEffectiveTimeZone();
  const { data, error } = await supabase.rpc("count_tasks_done_by_day", {
    ...homeArg(homeId),
    ...(homeId ? {} : { p_timezone: zone.timeZone }),
    p_days: 7,
  });
  if (error) return failed("tasks.done_by_day_failed", error);
  if (data.length !== 7) return { status: "unavailable" };
  return { status: "ok", value: data };
}

/** One of the person's pinned tasks for today (Top 3). */
export interface FocusTask {
  readonly id: string;
  readonly title: string;
  readonly completed: boolean;
  /** Whether the viewer may complete or reopen it (the database decides again on every change). */
  readonly canComplete: boolean;
  readonly dueDate: string | null;
  readonly priority: TaskRow["priority"];
}

/**
 * The viewer's own Top 3 for today in the context: the tasks they pinned, oldest pin first. Only
 * the viewer's session can read them; nobody else sees what someone pinned.
 */
export async function listTaskFocus(homeId: string | null): Promise<Read<readonly FocusTask[]>> {
  const supabase = await createSupabaseServerClient();
  const zone = await getEffectiveTimeZone();
  const { data, error } = await supabase.rpc("list_task_focus", {
    ...homeArg(homeId),
    ...(homeId ? {} : { p_timezone: zone.timeZone }),
  });
  if (error) return failed("tasks.focus_list_failed", error);
  return {
    status: "ok",
    value: data.map((row) => ({
      id: row.task_id,
      title: row.title,
      completed: row.completed,
      canComplete: row.can_complete,
      dueDate: nullable(row.due_date),
      priority: priorityOf(nullable(row.priority)),
    })),
  };
}

/**
 * Creates the occurrences of the context's recurring series that are due by now (S19): every date
 * up to today plus the next upcoming one. Generation is lazy, so task pages call this before they
 * read; it is idempotent and safe to run from two page loads at once. A failure is logged and the
 * page still shows what exists.
 */
export async function advanceSeries(homeId: string | null): Promise<void> {
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.rpc("advance_task_series", {
    ...homeArg(homeId),
    p_today: await personalToday(),
  });
  if (error && error.code !== "42501") logTasks("tasks.series_advance_failed", error.code);
}

export interface TaskContextInfo {
  readonly canManage: boolean;
  readonly today: string;
}

export async function getTaskContext(homeId: string | null): Promise<Read<TaskContextInfo>> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc("get_task_context", {
    ...homeArg(homeId),
    p_today: await personalToday(),
  });
  if (error) return failed("tasks.context_failed", error);
  const row = data[0];
  if (!row) return { status: "unavailable" };
  return { status: "ok", value: { canManage: row.can_manage, today: row.today } };
}

export async function listTaskLists(
  homeId: string | null,
  includeArchived: boolean,
): Promise<Read<readonly TaskListSummary[]>> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc("list_task_lists", {
    ...homeArg(homeId),
    p_include_archived: includeArchived,
  });
  if (error) return failed("tasks.lists_failed", error);
  return {
    status: "ok",
    value: data.map((row) => ({
      id: row.id,
      name: row.name,
      position: row.position,
      archived: row.archived,
      revision: row.revision,
      openTasks: row.open_tasks,
      activeTasks: row.active_tasks,
    })),
  };
}

const colorOf = (value: string | null): TaskLabel["color"] => (isLabelColor(value) ? value : null);
const priorityOf = (value: string | null) =>
  (taskPriorities as readonly string[]).includes(value ?? "")
    ? (value as TaskRow["priority"])
    : null;

export async function listTaskLabels(homeId: string | null): Promise<Read<readonly TaskLabel[]>> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc("list_task_labels", homeArg(homeId));
  if (error) return failed("tasks.labels_failed", error);
  return {
    status: "ok",
    value: data.map((row) => ({
      id: row.id,
      name: row.name,
      color: colorOf(nullable(row.color)),
      revision: row.revision,
      taskCount: row.task_count,
    })),
  };
}

/** One page of tasks for the filters; `pageSize` at most 50. */
export async function listTasks(
  homeId: string | null,
  query: TaskQuery,
  pageSize: number = TASK_LIMITS.page,
): Promise<Read<TaskPage>> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc("list_tasks", {
    ...homeArg(homeId),
    ...(query.list ? { p_list_id: query.list } : {}),
    p_today: await personalToday(),
    p_status: query.status,
    p_when: query.when,
    p_hide_future: query.hideFuture === "1",
    ...(query.priority.length > 0 ? { p_priorities: query.priority } : {}),
    ...(query.label.length > 0 ? { p_label_ids: query.label } : {}),
    p_assignee: query.assignee === "member" && !query.member ? "any" : query.assignee,
    ...(query.assignee === "member" && query.member ? { p_assignee_member: query.member } : {}),
    p_sort: query.sort,
    p_limit: pageSize,
    p_offset: query.offset,
  });
  if (error) {
    // A filter naming something malformed reads as "nothing matches", not as a failure; it is
    // still logged, so a defect in how the page builds filters does not go unnoticed.
    if (error.code === "22023") {
      logTasks("tasks.list_invalid_filter", error.code);
      return { status: "ok", value: { tasks: [], total: 0 } };
    }
    return failed("tasks.list_failed", error);
  }
  return {
    status: "ok",
    value: {
      total: data[0]?.total_count ?? 0,
      tasks: data.map((row): TaskRow => ({
        id: row.id,
        listId: row.list_id,
        listName: row.list_name,
        title: row.title,
        startDate: nullable(row.start_date),
        dueDate: nullable(row.due_date),
        priority: priorityOf(nullable(row.priority)),
        completed: nullable(row.completed_at) !== null,
        needsReassignment: row.needs_reassignment,
        overdue: row.overdue,
        upcoming: row.upcoming,
        subtasksDone: row.subtasks_done,
        subtasksTotal: row.subtasks_total,
        commentCount: row.comment_count,
        labelIds: row.label_ids,
        assigneeIds: row.assignee_member_ids,
        assignedToMe: row.assigned_to_me,
        canComplete: row.can_complete,
        revision: row.revision,
        recurring: row.recurring,
      })),
    },
  };
}

const calendarPriority = z.enum(taskPriorities).nullable().catch(null);
const calendarBase = {
  date: dateOnlySchema,
  listId: z.uuid(),
  listName: z.string(),
  title: z.string(),
  priority: calendarPriority,
  needsReassignment: z.boolean(),
  labelIds: z.array(z.uuid()),
  assigneeIds: z.array(z.uuid()),
};
const calendarSchema = z.object({
  today: dateOnlySchema,
  truncated: z.boolean(),
  undated: z.number().int().min(0),
  entries: z.array(
    z.discriminatedUnion("kind", [
      z.object({
        ...calendarBase,
        kind: z.literal("task"),
        role: z.enum(["due", "start"]),
        taskId: z.uuid(),
        startDate: dateOnlySchema.nullable(),
        dueDate: dateOnlySchema.nullable(),
        completed: z.boolean(),
        overdue: z.boolean(),
        recurring: z.boolean(),
        subtasksDone: z.number().int(),
        subtasksTotal: z.number().int(),
        canComplete: z.boolean(),
        revision: z.number().int(),
      }),
      z.object({
        ...calendarBase,
        kind: z.literal("planned"),
        role: z.literal("due"),
        taskId: z.uuid().nullable(),
        recurring: z.literal(true),
      }),
    ]),
  ),
});

/** The context's task calendar from `from` to `to` (at most 42 days, S19c). */
export async function listTaskCalendar(
  homeId: string | null,
  range: { readonly from: string; readonly to: string },
  query: Pick<CalendarQuery, "list" | "status" | "priority" | "label" | "assignee" | "member">,
): Promise<Read<TaskCalendar>> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc("list_task_calendar", {
    ...homeArg(homeId),
    p_from: range.from,
    p_to: range.to,
    p_today: await personalToday(),
    ...(query.list ? { p_list_id: query.list } : {}),
    p_status: query.status,
    ...(query.priority.length > 0 ? { p_priorities: query.priority } : {}),
    ...(query.label.length > 0 ? { p_label_ids: query.label } : {}),
    p_assignee: query.assignee === "member" && !query.member ? "any" : query.assignee,
    ...(query.assignee === "member" && query.member ? { p_assignee_member: query.member } : {}),
  });
  if (error) return failed("tasks.calendar_failed", error);
  const parsed = calendarSchema.safeParse(data);
  if (!parsed.success) {
    logTasks("tasks.calendar_unexpected", undefined);
    return { status: "unavailable" };
  }
  return { status: "ok", value: parsed.data };
}

const person = z.object({ me: z.boolean(), member: z.uuid().nullable() });
const detailSchema = z.object({
  id: z.uuid(),
  homeId: z.uuid().nullable(),
  list: z.object({ id: z.uuid(), name: z.string(), archived: z.boolean() }),
  title: z.string(),
  description: z.string().nullable(),
  startDate: z.string().nullable(),
  dueDate: z.string().nullable(),
  priority: z.enum(taskPriorities).nullable(),
  revision: z.int(),
  needsReassignment: z.boolean(),
  overdue: z.boolean(),
  upcoming: z.boolean(),
  createdAt: z.string(),
  createdBy: person,
  updatedAt: z.string(),
  updatedBy: person,
  completedAt: z.string().nullable(),
  completedBy: person.nullable(),
  reopenedAt: z.string().nullable(),
  reopenedBy: person.nullable(),
  assignees: z.array(z.uuid()),
  labels: z.array(
    z.object({
      id: z.uuid(),
      name: z.string(),
      color: z
        .string()
        .nullable()
        .transform((value) => (isLabelColor(value) ? value : null)),
    }),
  ),
  subtasks: z.array(
    z.object({ id: z.uuid(), title: z.string(), completed: z.boolean(), revision: z.int() }),
  ),
  commentCount: z.int(),
  occurrenceDate: z.string().nullable(),
  series: z
    .object({
      revision: z.int(),
      frequency: z.enum(recurrenceFrequencies),
      interval: z.int(),
      weekdays: z
        .array(z.int().min(1).max(7))
        .transform((days) => days as IsoWeekday[])
        .nullable(),
      startsOn: z.string(),
      endsOn: z.string().nullable(),
      count: z.int().nullable(),
      startOffset: z.int().nullable(),
      listId: z.uuid().nullable(),
      paused: z.boolean(),
      ended: z.boolean(),
      nextDate: z.string().nullable(),
      inHead: z.boolean(),
      detached: z.boolean(),
      needsReassignment: z.boolean(),
      assignees: z.array(z.uuid()),
      checklistSize: z.int(),
      can: z.object({ edit: z.boolean(), assign: z.boolean(), delete: z.boolean() }),
    })
    .nullable(),
  can: z.object({
    edit: z.boolean(),
    complete: z.boolean(),
    assign: z.boolean(),
    delete: z.boolean(),
    comment: z.boolean(),
  }),
});

/** One task's details, or not-found when it is missing, deleted or not the person's to see. */
export async function getTask(taskId: string): Promise<Read<TaskDetail>> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc("get_task", {
    p_task_id: taskId,
    p_today: await personalToday(),
  });
  if (error) {
    if (error.code === "22023" || error.code === "22P02") return { status: "not-found" };
    return failed("tasks.get_failed", error);
  }
  if (data === null) return { status: "not-found" };
  const parsed = detailSchema.safeParse(data);
  if (!parsed.success) {
    logTasks("tasks.get_unexpected_shape", "shape");
    return { status: "unavailable" };
  }
  return { status: "ok", value: parsed.data };
}

export async function listTaskComments(taskId: string, offset: number): Promise<Read<CommentPage>> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc("list_task_comments", {
    p_task_id: taskId,
    p_offset: offset,
    p_limit: TASK_LIMITS.commentsPage,
  });
  if (error) {
    if (error.code === "22023") return { status: "not-found" };
    return failed("tasks.comments_failed", error);
  }
  return {
    status: "ok",
    value: {
      total: data[0]?.total_count ?? 0,
      comments: data.map((row) => ({
        id: row.id,
        body: row.body,
        createdAt: row.created_at,
        editedAt: nullable(row.edited_at),
        revision: row.revision,
        author: { me: row.author_me, member: nullable(row.author_member) },
      })),
    },
  };
}

const occurrenceStatuses: readonly OccurrenceStatus[] = [
  "completed",
  "completed_late",
  "missed",
  "open",
];

/**
 * One page of a series' history (S19), newest first: each occurrence's scheduled date, status and
 * who actually completed it. Completed late and missed are judged in the person's effective
 * timezone for Personal series (a Home uses its own).
 */
export async function listTaskOccurrences(
  taskId: string,
  filter: OccurrenceFilter,
  offset: number,
): Promise<Read<OccurrencePage>> {
  const supabase = await createSupabaseServerClient();
  const [today, zone] = await Promise.all([personalToday(), getEffectiveTimeZone()]);
  const { data, error } = await supabase.rpc("list_task_occurrences", {
    p_task_id: taskId,
    p_filter: filter,
    p_offset: offset,
    p_limit: TASK_LIMITS.historyPage,
    p_today: today,
    p_time_zone: zone.timeZone,
  });
  if (error) {
    if (error.code === "22023") return { status: "not-found" };
    return failed("tasks.occurrences_failed", error);
  }
  return {
    status: "ok",
    value: {
      filter,
      total: data[0]?.total_count ?? 0,
      occurrences: data.map((row) => {
        const completedAt = nullable(row.completed_at);
        return {
          id: row.id,
          occurrenceDate: row.occurrence_date,
          dueDate: nullable(row.due_date),
          status: occurrenceStatuses.includes(row.status as OccurrenceStatus)
            ? (row.status as OccurrenceStatus)
            : "open",
          completedAt,
          completedBy:
            completedAt === null
              ? null
              : { me: row.completed_by_me, member: nullable(row.completed_by_member) },
          current: row.is_current,
        };
      }),
    },
  };
}

export interface TaskMember {
  /** Membership id: how tasks name people (never an account id). */
  readonly id: string;
  readonly name: string | null;
  readonly isSelf: boolean;
}

/** The Home's current members for assignee pickers and names (public.home_directory). */
export async function listTaskMembers(homeId: string): Promise<Read<readonly TaskMember[]>> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc("home_directory", { p_home_id: homeId });
  if (error) return failed("tasks.members_failed", error);
  return {
    status: "ok",
    value: data.map((row) => ({
      id: row.membership_id,
      name: nullable(row.name),
      isSelf: row.is_self,
    })),
  };
}
