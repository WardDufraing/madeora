"use client";

import { useTranslations } from "next-intl";
import { WidgetLayout, WidgetPinned, WidgetScroll } from "@/components/dashboard/widget-layout";
import { WidgetStat } from "@/components/dashboard/widget-stat";
import Link from "next/link";

import type { HomeCare } from "@/pets/care-shapes";
import { careActivityPath, petPath, petsPath } from "@/pets/format";

import {
  CareStatus,
  CompleteButton,
  useCareNames,
  useOccurrenceWhen,
  type CareMember,
} from "./care-parts";
import { usePetTexts } from "./use-pet-texts";

/**
 * The Pet care widget's rows: per occurrence the pet, the care (its category only when concealed),
 * when, its status and who is responsible, with Done for any member. Overdue care comes first.
 */
export function PetCareWidgetBody({
  homeId,
  care,
  members,
  days,
}: {
  readonly homeId: string;
  readonly care: HomeCare;
  readonly members: readonly CareMember[];
  readonly days: 1 | 3 | 7;
}) {
  const t = useTranslations("Pets");
  const texts = usePetTexts();
  const names = useCareNames(members);
  const when = useOccurrenceWhen(care.today);
  if (care.rows.length === 0) {
    return (
      <p className="text-body text-fg-muted" data-testid="pet-care-widget-empty">
        {t("widgetCareNone", { days })}
      </p>
    );
  }
  const overdue = care.rows.filter((row) => row.status === "overdue").length;
  const dueNow = care.rows.filter((row) => row.status === "due").length;
  return (
    <WidgetLayout data-testid="pet-care-widget">
      {overdue + dueNow > 0 ? (
        <WidgetPinned>
          <WidgetStat
            value={`${String(overdue > 0 ? overdue : dueNow)}${care.hasMore ? "+" : ""}`}
            label={
              overdue > 0
                ? t("widgetCareOverdue", { count: overdue })
                : t("widgetCareDue", { count: dueNow })
            }
            href={petsPath(homeId)}
            data-testid="pet-care-widget-stat"
          />
        </WidgetPinned>
      ) : null}
      <WidgetScroll>
        <ul className="flex flex-col gap-2">
          {care.rows.map((row) => {
            const title = texts.careTitle(row.activity);
            return (
              <li
                key={row.id}
                className="flex flex-wrap items-start justify-between gap-2 rounded-card border border-line bg-surface p-3"
                data-testid="pet-care-widget-row"
              >
                <div className="flex min-w-0 flex-col gap-1">
                  <p className="text-body text-fg">
                    <Link
                      href={careActivityPath(homeId, row.petId, row.activityId)}
                      className="link-action"
                    >
                      {title}
                    </Link>
                    {" · "}
                    <Link href={petPath(homeId, row.petId)} className="link-action">
                      {row.petName}
                    </Link>
                  </p>
                  <p className="flex flex-wrap items-center gap-2 text-helper text-fg-muted">
                    <span>{when(row)}</span>
                    <CareStatus status={row.status} />
                    <span>{names.list(row.members)}</span>
                  </p>
                </div>
                <CompleteButton
                  occurrence={row}
                  label={t("careCompleteLabel", { title, pet: row.petName })}
                />
              </li>
            );
          })}
        </ul>
      </WidgetScroll>
      {care.hasMore ? (
        <WidgetPinned>
          <Link href={petsPath(homeId)} className="text-body widget-link">
            {t("widgetCareMore")}
          </Link>
        </WidgetPinned>
      ) : null}
    </WidgetLayout>
  );
}
