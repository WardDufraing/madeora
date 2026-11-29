import { describe, expect, it } from "vitest";

import { habitUnits } from "@madeora/domain/habits";

import { createHabitSchema } from "./schema";
import { habitTemplateGroups, habitTemplates } from "./templates";
import {
  defaultTrackingDraft,
  localizedDecimal,
  trackingFromDraft,
  withUnit,
} from "./tracking-draft";

const startsOn = "2026-11-29";

describe("habit templates", () => {
  it("has unique ids, every group used, and only known preset units", () => {
    expect(new Set(habitTemplates.map((template) => template.id)).size).toBe(habitTemplates.length);
    for (const group of habitTemplateGroups) {
      expect(habitTemplates.some((template) => template.group === group)).toBe(true);
    }
    const codes = habitUnits.map((unit) => unit.code);
    for (const template of habitTemplates) {
      if (template.tracking) expect(codes).toContain(template.tracking.unit);
    }
  });

  it.each(["en", "nl"])("every template makes a valid create-habit body in %s", (locale) => {
    for (const template of habitTemplates) {
      const blank = defaultTrackingDraft(locale);
      const draft = template.tracking
        ? {
            ...withUnit(blank, template.tracking.unit, "", locale),
            numeric: true,
            target: localizedDecimal(template.tracking.target * 1000, locale),
          }
        : blank;
      const reading = trackingFromDraft(draft, locale);
      expect(reading.ok, template.id).toBe(true);
      if (!reading.ok) continue;
      const parsed = createHabitSchema.safeParse({
        id: "6f8f8f4e-2a8b-4c52-9a73-1d8f6c7b9a10",
        homeId: null,
        name: template.id,
        description: "",
        schedule: {
          kind: template.schedule.kind,
          weekdays:
            template.schedule.kind === "weekdays" ? [...(template.schedule.weekdays ?? [])] : null,
          target: template.schedule.kind === "weekly" ? (template.schedule.target ?? null) : null,
        },
        startsOn,
        weekStart: "monday",
        tracking: reading.tracking,
      });
      expect(parsed.success, `${template.id}: ${JSON.stringify(parsed.error?.issues)}`).toBe(true);
    }
  });

  it("never combines a weekly schedule with a quantity", () => {
    for (const template of habitTemplates) {
      if (template.schedule.kind === "weekly") expect(template.tracking).toBeUndefined();
    }
  });
});
