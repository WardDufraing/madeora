"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useTranslations } from "next-intl";
import { useEffect, useState, type ReactNode } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { z } from "zod";

import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { FilterChip } from "@/components/ui/chip";
import { SelectField } from "@/components/ui/select-field";
import { TextArea } from "@/components/ui/text-area";
import { TextField } from "@/components/ui/text-field";
import { useHydrated } from "@/components/ui/use-hydrated";
import { normalizeName, offendingCharacters } from "@/names/visible-name";
import type { DateFormat } from "@/preferences/schema";
import { addDays } from "@/tasks/calendar";
import type { MemberOption } from "@/tasks/format";
import {
  dateOnlySchema,
  startOffsetOf,
  descriptionSchema,
  TASK_LIMITS,
  taskPriorities,
  taskTitleSchema,
  type TaskFieldError,
  type TaskPriority,
} from "@/tasks/schema";

import { LabelPicker, type LabelOption } from "./label-picker";
import { RepeatFields, repeatSchema, type RepeatError } from "./repeat-fields";

const optionalDate = z.union([z.literal(""), dateOnlySchema]).transform((value) => value || null);

const formSchema = z
  .object({
    title: taskTitleSchema,
    description: descriptionSchema,
    startDate: optionalDate,
    dueDate: optionalDate,
    priority: z.union([z.literal(""), z.enum(taskPriorities)]).transform((value) => value || null),
    labelIds: z.array(z.string()).max(TASK_LIMITS.labelsPerTask),
    listId: z.string(),
    assigneeIds: z.array(z.string()).max(TASK_LIMITS.assigneesPerTask),
    /** S19, creating only: the repeat schedule; its first date is the due date. */
    repeat: repeatSchema,
  })
  .refine(
    (task) => task.startDate === null || task.dueDate === null || task.startDate <= task.dueDate,
    { message: "dateOrder" satisfies TaskFieldError, path: ["dueDate"] },
  )
  .refine((task) => task.repeat === null || task.dueDate !== null, {
    message: "repeatNeedsDue" satisfies FormError,
    path: ["dueDate"],
  })
  .refine(
    (task) =>
      task.repeat === null ||
      task.dueDate === null ||
      (startOffsetOf(task.startDate, task.dueDate) ?? 0) <= TASK_LIMITS.startOffset,
    { message: "repeatOffset" satisfies FormError, path: ["startDate"] },
  )
  .refine(
    (task) =>
      task.repeat?.endsOn == null || task.dueDate === null || task.repeat.endsOn >= task.dueDate,
    { message: "endsOn" satisfies RepeatError, path: ["repeat", "endsOn"] },
  );
export type TaskFormInput = z.input<typeof formSchema>;
export type TaskFormOutput = z.output<typeof formSchema>;

export interface TaskFormProps {
  readonly mode: "create" | "edit";
  readonly defaults: TaskFormInput;
  readonly labels: readonly LabelOption[];
  /** Lists to choose from when creating (the active lists of this context). */
  readonly lists?: readonly { readonly id: string; readonly name: string }[];
  /** Members to assign when creating, only for task managers in a Home. */
  readonly members?: readonly MemberOption[];
  readonly busy: boolean;
  readonly onSubmit: (values: TaskFormOutput) => void;
  readonly onCancel?: () => void;
  readonly submitLabel: string;
  /** Moves focus to the title when the form appears (opening it, or after adding a task). */
  readonly focusTitle?: boolean;
  /** S19: offers the repeat fields (creating only); the date format is for their summary. */
  readonly repeatable?: boolean;
  readonly dateFormat?: DateFormat;
  /**
   * Redesign decision 55: start with the essentials (title, list, due date, priority) and a
   * "More options" button that reveals the rest. Values already typed are kept either way.
   */
  readonly quick?: boolean;
  /** Today in the context's timezone: with it, the due date offers Today / Tomorrow / Next week. */
  readonly today?: string;
  /** A field shown after the title, e.g. the name of the first list when there is none yet. */
  readonly extraField?: ReactNode;
}

type FormError = TaskFieldError | "repeatNeedsDue" | "repeatOffset";

const fieldErrorKey = {
  required: "fieldRequired",
  tooLong: "fieldTooLong",
  invalidCharacters: "fieldInvalidCharacters",
  dateOrder: "fieldDateOrder",
  invalid: "fieldInvalid",
  repeatNeedsDue: "repeatErrorNeedsDue",
  repeatOffset: "repeatErrorOffset",
} as const satisfies Record<FormError, string>;

/**
 * A task's fields (S18): title, plain-text description, optional start and due dates (calendar dates
 * in the context's timezone, either can be cleared), optional priority (unset is distinct from
 * Normal), labels, and when creating the list and, for task managers in a Home, the assignees. The
 * server validates everything again.
 */
export function TaskForm({
  mode,
  defaults,
  labels,
  lists = [],
  members = [],
  busy,
  onSubmit,
  onCancel,
  submitLabel,
  focusTitle = false,
  repeatable = false,
  dateFormat = "ymd-dash",
  quick = false,
  today,
  extraField,
}: TaskFormProps) {
  const t = useTranslations("Tasks");
  const [showAll, setShowAll] = useState(!quick);
  const [revealed, setRevealed] = useState(false);
  const hydrated = useHydrated();
  const form = useForm<TaskFormInput, unknown, TaskFormOutput>({
    resolver: zodResolver(formSchema),
    defaultValues: defaults,
  });
  const errors = form.formState.errors;
  const dueDate = useWatch({ control: form.control, name: "dueDate" });
  useEffect(() => {
    if (!focusTitle) return;
    // One frame later: inside a dialog, the browser focuses its first control when the dialog opens,
    // which happens after this form has mounted.
    const frame = requestAnimationFrame(() => {
      form.setFocus("title");
    });
    return () => {
      cancelAnimationFrame(frame);
    };
  }, [focusTitle, form]);
  // "More options" removes its button: focus moves to the first field it reveals.
  useEffect(() => {
    if (revealed) form.setFocus("description");
  }, [revealed, form]);
  const message = (error: { readonly message?: string | undefined } | undefined) => {
    const key = error?.message as FormError | undefined;
    return key && key in fieldErrorKey ? t(fieldErrorKey[key]) : undefined;
  };
  // The title's errors say what is wrong: the limit and the count, or the characters that are
  // refused (P2 UI review #4, #5).
  const titleValue = useWatch({ control: form.control, name: "title" });
  const titleMessage = () => {
    const key = errors.title?.message as FormError | undefined;
    if (key === "tooLong") {
      return t("fieldTooLongMax", {
        max: TASK_LIMITS.title,
        count: Array.from(normalizeName(titleValue)).length,
      });
    }
    if (key === "invalidCharacters") {
      const characters = offendingCharacters(normalizeName(titleValue));
      if (characters.length > 0) {
        return t("fieldInvalidCharactersNamed", { characters: characters.join(", ") });
      }
    }
    return message(errors.title);
  };
  // A list that is not (or no longer) among the choices, for example after the first list was just
  // made, falls back to the first one instead of showing an empty select (#6).
  const listChoice = useWatch({ control: form.control, name: "listId" });
  const firstListId = lists[0]?.id;
  useEffect(() => {
    if (mode !== "create" || firstListId === undefined) return;
    if (!lists.some((list) => list.id === listChoice)) form.setValue("listId", firstListId);
  }, [mode, lists, listChoice, firstListId, form]);

  const priority = (
    <SelectField
      label={t("fieldPriority")}
      options={[
        { value: "", label: t("priorityUnset") },
        ...taskPriorities.map((value: TaskPriority) => ({
          value,
          label: t(
            (
              {
                low: "priorityLow",
                normal: "priorityNormal",
                high: "priorityHigh",
                urgent: "priorityUrgent",
              } as const
            )[value],
          ),
        })),
      ]}
      {...form.register("priority")}
    />
  );

  return (
    <form
      noValidate
      onSubmit={(event) => {
        void form.handleSubmit(onSubmit)(event);
      }}
      className="flex flex-col gap-4"
      data-testid={mode === "create" ? "new-task-form" : "task-edit-form"}
    >
      <TextField
        label={t("fieldTitle")}
        required
        autoComplete="off"
        maxLength={TASK_LIMITS.title * 2}
        counterLimit={TASK_LIMITS.title}
        reserveError
        error={titleMessage()}
        {...form.register("title")}
      />
      {extraField}
      {mode === "create" && lists.length > 0 ? (
        <SelectField
          label={t("fieldList")}
          {...(showAll ? { description: t("fieldListHelp") } : {})}
          options={lists.map((list) => ({ value: list.id, label: list.name }))}
          {...form.register("listId")}
        />
      ) : null}
      {showAll ? (
        <TextArea
          label={t("fieldDescription")}
          rows={3}
          error={message(errors.description)}
          {...form.register("description")}
        />
      ) : null}
      <div className="grid gap-4 sm:grid-cols-2">
        {showAll ? (
          <TextField
            type="date"
            label={t("fieldStartDate")}
            description={t("fieldStartDateHelp")}
            error={message(errors.startDate)}
            {...form.register("startDate")}
          />
        ) : null}
        <div className="flex flex-col gap-2">
          <TextField
            type="date"
            label={t("fieldDueDate")}
            {...(showAll ? { description: t("fieldDueDateHelp") } : {})}
            error={message(errors.dueDate)}
            {...form.register("dueDate")}
          />
          {today ? (
            <div
              role="group"
              aria-label={t("dueChipsLabel")}
              className="flex flex-wrap gap-2"
              data-testid="due-chips"
            >
              {(
                [
                  ["dueChipToday", 0],
                  ["dueChipTomorrow", 1],
                  ["dueChipNextWeek", 7],
                ] as const
              ).map(([key, offset]) => {
                const date = addDays(today, offset);
                return (
                  <FilterChip
                    key={key}
                    selected={dueDate === date}
                    onToggle={() => {
                      form.setValue("dueDate", dueDate === date ? "" : date, {
                        shouldDirty: true,
                        shouldValidate: form.formState.isSubmitted,
                      });
                    }}
                  >
                    {t(key)}
                  </FilterChip>
                );
              })}
            </div>
          ) : null}
        </div>
        {priority}
      </div>
      {!showAll ? (
        <div>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              setShowAll(true);
              setRevealed(true);
            }}
            data-testid="task-more-options"
          >
            {t("moreOptions")}
          </Button>
        </div>
      ) : null}
      {showAll ? (
        <Controller
          control={form.control}
          name="labelIds"
          render={({ field }) => (
            <LabelPicker labels={labels} value={field.value} onChange={field.onChange} />
          )}
        />
      ) : null}
      {showAll && mode === "create" && repeatable ? (
        <Controller
          control={form.control}
          name="repeat"
          render={({ field }) => {
            const repeatErrors = errors.repeat;
            return (
              <RepeatFields
                value={field.value}
                onChange={field.onChange}
                startsOn={dueDate || null}
                errors={{
                  interval: repeatErrors?.interval?.message,
                  weekdays:
                    repeatErrors?.weekdays?.message ?? repeatErrors?.weekdays?.root?.message,
                  endsOn: repeatErrors?.endsOn?.message,
                  count: repeatErrors?.count?.message,
                }}
                dateFormat={dateFormat}
                allowNone
              />
            );
          }}
        />
      ) : null}
      {showAll && mode === "create" && members.length > 0 ? (
        <Controller
          control={form.control}
          name="assigneeIds"
          render={({ field }) => (
            <fieldset className="flex flex-col gap-2">
              <legend className="text-body font-medium text-fg">{t("fieldAssignees")}</legend>
              <p className="text-helper text-fg-muted">{t("fieldAssigneesHelp")}</p>
              {members.map((member) => (
                <Checkbox
                  key={member.id}
                  label={member.isSelf ? t("personYou") : (member.name ?? t("personUnnamed"))}
                  checked={field.value.includes(member.id)}
                  onChange={(event) => {
                    field.onChange(
                      event.target.checked
                        ? [...field.value, member.id]
                        : field.value.filter((id) => id !== member.id),
                    );
                  }}
                />
              ))}
            </fieldset>
          )}
        />
      ) : null}
      <div className="flex flex-wrap gap-2">
        <Button type="submit" disabled={!hydrated} loading={busy}>
          {submitLabel}
        </Button>
        {onCancel ? (
          <Button variant="secondary" onClick={onCancel} disabled={busy}>
            {t("cancel")}
          </Button>
        ) : null}
      </div>
    </form>
  );
}
