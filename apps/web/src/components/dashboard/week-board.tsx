"use client";

import { useTranslations } from "next-intl";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

import { CalendarRequestError } from "@/calendar/api";
import { moveEventToDate } from "@/calendar/move-event";
import { CHORE_BULK_ENDPOINT, ChoreRequestError, sendChoreRequest } from "@/chores/api";
import type { BulkResponse } from "@/chores/api";
import { cx } from "@/components/ui/cx";
import { itemsOn, type DayItem } from "@/dashboard/day-items";
import { TASKS_ENDPOINT, TaskRequestError, sendTaskRequest } from "@/tasks/api";

export interface WeekDay {
  readonly date: string;
  /** "Mon 22" in the person's language, formatted on the server. */
  readonly label: string;
  /** Long form for assistive technology and the move menu. */
  readonly longLabel: string;
  readonly today: boolean;
}

export interface WeekBoardProps {
  readonly days: readonly WeekDay[];
  readonly items: readonly DayItem[];
  /** Times already formatted per item key (the person's clock format). */
  readonly times: Readonly<Record<string, string>>;
  readonly homeId: string | null;
}

type Notice = { readonly tone: "info" | "error"; readonly text: string } | null;

/**
 * The week timeline: a column per day with events, tasks and chores. Tasks and chores the person
 * may move can be dragged to another day, or moved with the "Move to" menu, which is the keyboard
 * and touch alternative to dragging. A move shows at once and is undone, with a message, when the
 * server refuses it (the database decides who may and rejects a stale change). A single-day event moves the same way.
 */
export function WeekBoard({ days, items: initial, times, homeId }: WeekBoardProps) {
  const t = useTranslations("DashboardWeek");
  const router = useRouter();
  const [items, setItems] = useState(initial);
  const [notice, setNotice] = useState<Notice>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [over, setOver] = useState<string | null>(null);
  // Another move waits until the fresh read (with new revisions) is in, so none sends a stale one.
  const [refreshing, startRefresh] = useTransition();

  // A fresh read from the server replaces what is shown.
  const [seen, setSeen] = useState(initial);
  if (seen !== initial) {
    setSeen(initial);
    setItems(initial);
  }

  async function move(item: DayItem, date: string) {
    const target = item.move;
    if (!target || item.date === date || busy || refreshing) return;
    const before = items;
    setBusy(item.key);
    setNotice(null);
    setItems(items.map((entry) => (entry.key === item.key ? { ...entry, date } : entry)));
    try {
      if (target.kind === "event") {
        await moveEventToDate(
          { eventId: target.id, title: item.title, on: target.on, date: item.date },
          homeId,
          date,
        );
      } else if (target.kind === "task") {
        await sendTaskRequest("PUT", `${TASKS_ENDPOINT}/${target.id}/due-date`, {
          expectedRevision: target.revision,
          dueDate: date,
        });
      } else if (homeId) {
        const answer = await sendChoreRequest<BulkResponse>("POST", CHORE_BULK_ENDPOINT, {
          homeId,
          action: "due_date",
          items: [{ id: target.id, revision: target.revision }],
          dryRun: false,
          dueDate: date,
        });
        if (answer.results[0]?.outcome !== "saved") throw new ChoreRequestError("conflict");
      }
      const day = days.find((entry) => entry.date === date);
      setNotice({
        tone: "info",
        text: t("moved", { title: item.title, day: day?.longLabel ?? date }),
      });
      startRefresh(() => {
        router.refresh();
      });
      // The item is in a new column now: keep the keyboard where it was.
      requestAnimationFrame(() => {
        document.getElementById(`week-item-title-${item.key}`)?.focus();
      });
    } catch (failure) {
      setItems(before);
      const stale =
        ((failure instanceof TaskRequestError || failure instanceof ChoreRequestError) &&
          failure.failure === "conflict") ||
        (failure instanceof CalendarRequestError && failure.failure === "stale");
      setNotice({ tone: "error", text: stale ? t("moveConflict") : t("moveFailed") });
    } finally {
      setBusy(null);
    }
  }

  const movable = items.some((item) => item.move);

  return (
    <div className="flex flex-col gap-3" data-testid="dashboard-week">
      {movable ? <p className="text-helper text-fg-muted">{t("hint")}</p> : null}
      <div role="status" aria-live="polite" className={cx(!notice && "sr-only")}>
        {notice ? (
          <p
            className={cx(
              "m-0 rounded-control border px-3 py-2 text-body",
              notice.tone === "error" ? "border-danger text-danger" : "border-border text-fg",
            )}
          >
            {notice.text}
          </p>
        ) : null}
      </div>
      <ol className="m-0 grid list-none grid-cols-1 gap-3 p-0 sm:grid-cols-2 lg:grid-cols-7">
        {days.map((day) => {
          const column = itemsOn(items, day.date);
          return (
            <li
              key={day.date}
              aria-labelledby={`week-day-${day.date}`}
              data-testid={`week-day-${day.date}`}
              className={cx(
                "rounded-card border bg-surface",
                day.today ? "border-accent-edge ring-1 ring-accent-edge" : "border-border",
                over === day.date && "bg-accent-subtle",
              )}
            >
              <div
                role="presentation"
                className="flex min-h-32 flex-col gap-2 p-3"
                onDragOver={(event) => {
                  if (event.dataTransfer.types.includes("text/x-madeora-item")) {
                    event.preventDefault();
                    setOver(day.date);
                  }
                }}
                onDragLeave={() => {
                  setOver((current) => (current === day.date ? null : current));
                }}
                onDrop={(event) => {
                  event.preventDefault();
                  setOver(null);
                  const key = event.dataTransfer.getData("text/x-madeora-item");
                  const item = items.find((entry) => entry.key === key);
                  if (item) void move(item, day.date);
                }}
              >
                <h3
                  id={`week-day-${day.date}`}
                  className="m-0 text-body font-medium"
                  aria-current={day.today ? "date" : undefined}
                >
                  {day.label}
                </h3>
                {column.length === 0 ? (
                  <p className="m-0 text-helper text-fg-muted">{t("empty")}</p>
                ) : (
                  <ul className="m-0 flex list-none flex-col gap-2 p-0">
                    {column.map((item) => (
                      <WeekItem
                        key={item.key}
                        item={item}
                        time={times[item.key]}
                        days={days}
                        busy={busy === item.key}
                        refreshing={refreshing}
                        onMove={(date) => void move(item, date)}
                      />
                    ))}
                  </ul>
                )}
              </div>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

function WeekItem({
  item,
  time,
  days,
  busy,
  refreshing,
  onMove,
}: {
  readonly item: DayItem;
  readonly time: string | undefined;
  readonly days: readonly WeekDay[];
  readonly busy: boolean;
  readonly refreshing: boolean;
  readonly onMove: (date: string) => void;
}) {
  const t = useTranslations("DashboardWeek");
  const kinds = { event: t("kind.event"), task: t("kind.task"), chore: t("kind.chore") };
  const kind = kinds[item.kind];
  const state = item.done ? t("done") : item.overdue ? t("overdue") : null;
  return (
    <li aria-busy={busy} data-testid={`week-item-${item.key}`}>
      <div
        role="presentation"
        draggable={item.move !== null && !busy}
        onDragStart={(event) => {
          event.dataTransfer.setData("text/x-madeora-item", item.key);
          event.dataTransfer.effectAllowed = "move";
        }}
        className={cx(
          "flex flex-col gap-1 rounded-control border border-border px-2 py-1.5",
          item.move && "cursor-grab",
          busy && "opacity-60",
        )}
      >
        <p className="m-0 text-helper text-fg-muted">
          {time ? `${time} · ` : ""}
          {kind}
          {state ? ` · ${state}` : ""}
        </p>
        {item.href ? (
          <Link
            href={item.href}
            className={cx("text-body text-fg hover:underline", item.done && "line-through")}
          >
            {item.title}
          </Link>
        ) : (
          <span
            id={`week-item-title-${item.key}`}
            tabIndex={-1}
            className={cx("text-body", item.done && "line-through")}
          >
            {item.title}
          </span>
        )}
        {item.move ? (
          <label className="flex items-center gap-2 text-helper text-fg-muted">
            <span className="sr-only">{t("moveLabel", { title: item.title })}</span>
            <span aria-hidden>{t("moveTo")}</span>
            <select
              className="min-h-8 rounded-control border border-border bg-surface px-1 text-helper text-fg"
              value=""
              disabled={busy || refreshing}
              onChange={(event) => {
                if (event.target.value) onMove(event.target.value);
              }}
            >
              <option value="">{t("chooseDay")}</option>
              {days
                .filter((day) => day.date !== item.date)
                .map((day) => (
                  <option key={day.date} value={day.date}>
                    {day.longLabel}
                  </option>
                ))}
            </select>
          </label>
        ) : null}
      </div>
    </li>
  );
}
