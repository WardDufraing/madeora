import { z } from "zod";

import {
  closeUp,
  compact,
  fitsRows,
  hasOverlap,
  keepsGaps,
  MAX_ROWS,
  packPhone,
  placeInSlot,
  placeNew,
  settle,
  type Placement,
  type Slot,
} from "./geometry";
import {
  breakpointColumns,
  breakpoints,
  defaultConfig,
  isWidgetType,
  parseConfig,
  surfaceFor,
  widgetRegistry,
  type Breakpoint,
  type DashboardKind,
  type WidgetType,
} from "./widgets";

/**
 * The dashboard layout contract, schema version 1 (S17; architecture.md §15). Client-safe, and
 * stable for later mobile clients. The server checks every saved layout with `checkLayout`; the
 * database checks only its outer shape and size, so readers use `readLayout`, which keeps what it
 * recognises and drops the rest instead of failing the whole dashboard.
 */

export const LAYOUT_VERSION = 1;
/** Same limits as the brief: widgets per dashboard, rows per breakpoint. */
export const MAX_WIDGETS = 40;
export { MAX_ROWS };

export interface DashboardWidget {
  readonly id: string;
  readonly type: WidgetType;
  /** Hidden widgets keep their place and settings, and show only in edit mode. */
  readonly hidden: boolean;
  readonly config: Readonly<Record<string, unknown>>;
  /** Only on the personal dashboard: the Home this widget shows (spec: selected Home widgets). */
  readonly source?: { readonly homeId: string };
}

/**
 * Marks a layout whose phone placements are on the two-column phone grid (half or full width).
 * Layouts saved before it have a one-column phone list; `upgradePhone` turns that into the same
 * half/full arrangement the phone showed then, so nothing changes on screen. Additive within
 * schema version 1: the database checks only the outer shape and accepts the extra key.
 */
export const PHONE_COLUMNS = 2;

export interface DashboardLayout {
  readonly version: typeof LAYOUT_VERSION;
  readonly phoneColumns: typeof PHONE_COLUMNS;
  readonly widgets: readonly DashboardWidget[];
  readonly placements: { readonly [B in Breakpoint]: readonly Placement[] };
}

const placementSchema = z.strictObject({
  id: z.uuid(),
  x: z.int().min(0),
  y: z.int().min(0).max(MAX_ROWS),
  w: z.int().min(1),
  h: z.int().min(1),
});

const widgetSchema = z.strictObject({
  id: z.uuid(),
  type: z.string().max(64),
  hidden: z.boolean(),
  config: z.record(z.string().max(64), z.unknown()),
  source: z.strictObject({ homeId: z.uuid() }).optional(),
});

/** The outer shape; `checkLayout` adds every rule that needs the registry or the context. */
export const layoutShapeSchema = z.strictObject({
  version: z.literal(LAYOUT_VERSION),
  phoneColumns: z.literal(PHONE_COLUMNS).optional(),
  widgets: z.array(widgetSchema).max(MAX_WIDGETS),
  placements: z.strictObject({
    lg: z.array(placementSchema).max(MAX_WIDGETS),
    md: z.array(placementSchema).max(MAX_WIDGETS),
    sm: z.array(placementSchema).max(MAX_WIDGETS),
  }),
});

export interface LayoutContext {
  readonly dashboard: DashboardKind;
  /**
   * Homes a personal widget may be bound to: the person's current memberships, plus any Home already
   * bound in their saved layout (so a widget whose Home they left can stay until they remove it,
   * shown as unavailable). Ignored for Home dashboards, which never carry a source.
   */
  readonly allowedSourceHomeIds: ReadonlySet<string>;
}

export type LayoutIssue =
  | "shape"
  | "duplicate-id"
  | "unknown-type"
  | "surface"
  | "source"
  | "config"
  | "placement-missing"
  | "placement-unknown"
  | "bounds"
  | "size"
  | "overlap";

export type LayoutCheck =
  | { readonly ok: true; readonly layout: DashboardLayout }
  | { readonly ok: false; readonly issue: LayoutIssue };

/**
 * Widgets the phone always showed at full width before the phone grid had two columns (dense,
 * week-wide content). Only used to upgrade such layouts; the registry's phone bounds decide now.
 */
const LEGACY_PHONE_WIDE: ReadonlySet<string> = new Set([
  "habits",
  "habit-insights",
  "habit-progress",
  "weather",
  "multi-ring",
]);

/**
 * The phone placements of a layout on the two-column phone grid. A layout saved before that grid
 * existed (no `phoneColumns`) had a one-column list on the phone, shown with a widget at most half
 * as wide as the tablet layout (3 of 6 columns) at half width and the rest at full width; this
 * gives every widget exactly that width, in the same order, so the phone looks as it did. Widths
 * are kept within the type's phone bounds when the type is known.
 */
export function upgradePhone(input: {
  readonly phoneColumns?: typeof PHONE_COLUMNS | undefined;
  readonly widgets: readonly { readonly id: string; readonly type: string }[];
  readonly placements: {
    readonly md: readonly Placement[];
    readonly sm: readonly Placement[];
  };
}): Placement[] {
  if (input.phoneColumns === PHONE_COLUMNS) return [...input.placements.sm];
  const types = new Map(input.widgets.map((w) => [w.id, w.type]));
  const mdWidth = new Map(input.placements.md.map((p) => [p.id, p.w]));
  // The tablet width the phone was shown by, as the reader settled it: clamped to the type's
  // tablet bounds, or the default size of a widget the tablet layout was missing.
  const tabletWidth = (id: string, type: string | undefined): number => {
    const bounds = type !== undefined && isWidgetType(type) ? widgetRegistry[type].sizes.md : null;
    const stored = mdWidth.get(id);
    if (!bounds) return stored ?? breakpointColumns.md;
    return Math.min(Math.max(stored ?? bounds.w, bounds.minW), bounds.maxW, breakpointColumns.md);
  };
  const order = [...input.placements.sm].sort((a, b) => a.y - b.y || a.x - b.x);
  return packPhone(
    order.map((p) => {
      const type = types.get(p.id);
      const half =
        tabletWidth(p.id, type) <= 3 && !(type !== undefined && LEGACY_PHONE_WIDE.has(type));
      const bounds =
        type !== undefined && isWidgetType(type) ? widgetRegistry[type].sizes.sm : null;
      const w = bounds ? Math.min(Math.max(half ? 1 : 2, bounds.minW), bounds.maxW) : half ? 1 : 2;
      return { id: p.id, w, h: p.h };
    }),
  );
}

/**
 * A layout written with a one-column phone list (the built-in layouts describe the phone as a
 * reading order), on the two-column phone grid: each widget gets the phone width `upgradePhone`
 * gives it.
 */
export function withPhoneGrid(layout: Omit<DashboardLayout, "phoneColumns">): DashboardLayout {
  return {
    ...layout,
    phoneColumns: PHONE_COLUMNS,
    placements: { ...layout.placements, sm: upgradePhone(layout) },
  };
}

/** Every rule a saved layout must meet. The first broken rule is reported. */
export function checkLayout(input: unknown, context: LayoutContext): LayoutCheck {
  const parsed = layoutShapeSchema.safeParse(input);
  if (!parsed.success) return { ok: false, issue: "shape" };
  const seen = new Set<string>();
  const widgets: DashboardWidget[] = [];
  for (const widget of parsed.data.widgets) {
    if (seen.has(widget.id)) return { ok: false, issue: "duplicate-id" };
    seen.add(widget.id);
    if (!isWidgetType(widget.type)) return { ok: false, issue: "unknown-type" };
    if (!surfaceFor(widget.type, context.dashboard, widget.source !== undefined)) {
      return { ok: false, issue: "surface" };
    }
    if (widget.source && !context.allowedSourceHomeIds.has(widget.source.homeId)) {
      return { ok: false, issue: "source" };
    }
    const config = parseConfig(widget.type, widget.config);
    if (!config) return { ok: false, issue: "config" };
    widgets.push({
      id: widget.id,
      type: widget.type,
      hidden: widget.hidden,
      config,
      ...(widget.source ? { source: { homeId: widget.source.homeId } } : {}),
    });
  }
  const types = new Map(widgets.map((w) => [w.id, w.type]));
  // A layout from a client that predates the two-column phone grid is upgraded first; its phone
  // list must then be the one-column list such clients sent.
  if (
    parsed.data.phoneColumns === undefined &&
    parsed.data.placements.sm.some((p) => p.x !== 0 || p.w !== 1)
  ) {
    return { ok: false, issue: "bounds" };
  }
  const phone = upgradePhone(parsed.data);
  const all = { ...parsed.data.placements, sm: phone };
  for (const breakpoint of breakpoints) {
    const placements = all[breakpoint];
    const placed = new Set<string>();
    for (const p of placements) {
      const type = types.get(p.id);
      if (!type) return { ok: false, issue: "placement-unknown" };
      if (placed.has(p.id)) return { ok: false, issue: "duplicate-id" };
      placed.add(p.id);
      if (p.x + p.w > breakpointColumns[breakpoint] || p.y + p.h > MAX_ROWS) {
        return { ok: false, issue: "bounds" };
      }
      const bounds = widgetRegistry[type].sizes[breakpoint];
      if (p.w < bounds.minW || p.w > bounds.maxW || p.h < bounds.minH || p.h > bounds.maxH) {
        return { ok: false, issue: "size" };
      }
    }
    if (placed.size !== widgets.length) return { ok: false, issue: "placement-missing" };
    if (hasOverlap(placements)) return { ok: false, issue: "overlap" };
  }
  return {
    ok: true,
    layout: {
      version: LAYOUT_VERSION,
      phoneColumns: PHONE_COLUMNS,
      widgets,
      placements: {
        lg: parsed.data.placements.lg,
        md: parsed.data.placements.md,
        sm: phone,
      },
    },
  };
}

/**
 * A stored layout as the dashboard can show it. Widgets of an unknown type, on the wrong surface or
 * with broken settings are dropped (settings that no longer parse fall back to defaults); missing or
 * out-of-bounds placements are rebuilt; overlaps are resolved by moving only the overlapping widget
 * down, so the gaps the owner left on desktop and tablet stay (UX2b); the phone list is compacted.
 * `dropped` says whether anything had to be left out, so the page can say so instead of hiding it.
 */
export function readLayout(
  input: unknown,
  dashboard: DashboardKind,
): { readonly layout: DashboardLayout; readonly dropped: boolean } {
  const parsed = layoutShapeSchema.safeParse(input);
  if (!parsed.success) return { layout: emptyLayout(), dropped: true };
  let dropped = false;
  const seen = new Set<string>();
  const widgets: DashboardWidget[] = [];
  for (const widget of parsed.data.widgets) {
    if (
      seen.has(widget.id) ||
      !isWidgetType(widget.type) ||
      !surfaceFor(widget.type, dashboard, widget.source !== undefined)
    ) {
      dropped = true;
      continue;
    }
    seen.add(widget.id);
    widgets.push({
      id: widget.id,
      type: widget.type,
      hidden: widget.hidden,
      config: parseConfig(widget.type, widget.config) ?? defaultConfig(widget.type),
      ...(widget.source ? { source: { homeId: widget.source.homeId } } : {}),
    });
  }
  const types = new Map(widgets.map((w) => [w.id, w.type]));
  const stored = { ...parsed.data.placements, sm: upgradePhone(parsed.data) };
  const placements = Object.fromEntries(
    breakpoints.map((breakpoint) => {
      const cols = breakpointColumns[breakpoint];
      const kept: Placement[] = [];
      const lost: Placement[] = [];
      const placed = new Set<string>();
      for (const p of stored[breakpoint]) {
        const type = types.get(p.id);
        if (!type) lost.push(p);
        if (!type || placed.has(p.id)) continue;
        const bounds = widgetRegistry[type].sizes[breakpoint];
        const w = Math.min(Math.max(p.w, bounds.minW), bounds.maxW, cols);
        const h = Math.min(Math.max(p.h, bounds.minH), bounds.maxH);
        kept.push({ id: p.id, x: Math.min(p.x, cols - w), y: p.y, w, h });
        placed.add(p.id);
      }
      // A dropped widget's space closes, as it always did; gaps the person left stay.
      let result = settle(closeUp(settle(kept, breakpoint), lost), breakpoint);
      for (const widget of widgets) {
        if (!placed.has(widget.id)) result = placeNew(result, widget.id, widget.type, breakpoint);
      }
      return [breakpoint, settle(result, breakpoint)];
    }),
  ) as { [B in Breakpoint]: Placement[] };
  return {
    layout: { version: LAYOUT_VERSION, phoneColumns: PHONE_COLUMNS, widgets, placements },
    dropped,
  };
}

export function emptyLayout(): DashboardLayout {
  return {
    version: LAYOUT_VERSION,
    phoneColumns: PHONE_COLUMNS,
    widgets: [],
    placements: { lg: [], md: [], sm: [] },
  };
}

/**
 * Adds a widget at the bottom of every breakpoint, or, with `at`, into that free slot of one
 * breakpoint ("Add widget here", decision 3; only what it would overlap moves). The other
 * breakpoints always get it at the bottom, so membership stays the same everywhere while each
 * screen size keeps its own arrangement (decision 25).
 */
export function addWidget(
  layout: DashboardLayout,
  widget: DashboardWidget,
  at?: { readonly breakpoint: Breakpoint; readonly slot: Slot },
): DashboardLayout {
  const place = (breakpoint: Breakpoint) =>
    at?.breakpoint === breakpoint
      ? placeInSlot(layout.placements[breakpoint], widget.id, widget.type, at.slot, breakpoint)
      : placeNew(layout.placements[breakpoint], widget.id, widget.type, breakpoint);
  return {
    ...layout,
    widgets: [...layout.widgets, widget],
    placements: { lg: place("lg"), md: place("md"), sm: place("sm") },
  };
}

/** Whether a widget of `type` still fits below every breakpoint's last row (S17-L1). */
export function canAddWidget(layout: DashboardLayout, type: WidgetType): boolean {
  return breakpoints.every((breakpoint) =>
    fitsRows(placeNew(layout.placements[breakpoint], "new", type, breakpoint)),
  );
}

/**
 * Removes a widget everywhere. Desktop and tablet keep the space it leaves (Ward: "keep gaps"; edit
 * mode offers "Add widget here" there); the phone list closes up.
 */
export function removeWidget(layout: DashboardLayout, id: string): DashboardLayout {
  const without = (breakpoint: Breakpoint) => {
    const rest = layout.placements[breakpoint].filter((p) => p.id !== id);
    return keepsGaps(breakpoint) ? rest : compact(rest, breakpoint);
  };
  return {
    ...layout,
    widgets: layout.widgets.filter((w) => w.id !== id),
    placements: { lg: without("lg"), md: without("md"), sm: without("sm") },
  };
}

/**
 * The visible widgets' placements for normal use: hidden widgets are left out and the space they
 * take closes, as before UX2b, so a saved layout with a hidden widget renders unchanged. On desktop
 * and tablet a gap the person left on purpose stays (Ward: "keep gaps"); the phone list closes up.
 */
export function visiblePlacements(layout: DashboardLayout, breakpoint: Breakpoint): Placement[] {
  const visible = new Set(layout.widgets.filter((w) => !w.hidden).map((w) => w.id));
  const all = layout.placements[breakpoint];
  const shown = all.filter((p) => visible.has(p.id));
  if (!keepsGaps(breakpoint)) return compact(shown, breakpoint);
  return closeUp(
    shown,
    all.filter((p) => !visible.has(p.id)),
  );
}

/** Home ids bound by personal widgets. */
export function sourceHomeIds(layout: DashboardLayout): Set<string> {
  return new Set(layout.widgets.flatMap((w) => (w.source ? [w.source.homeId] : [])));
}

/**
 * A template's copy of a layout for a dashboard of `kind`: new widget ids (a template applied twice
 * never shares ids), and, for personal templates, no Home-bound widgets (a template must not carry a
 * binding to a Home the next person may not belong to).
 */
export function templateCopy(
  layout: DashboardLayout,
  newId: () => string,
): { readonly layout: DashboardLayout; readonly dropped: number } {
  let result = emptyLayout();
  const ids = new Map<string, string>();
  let dropped = 0;
  for (const widget of layout.widgets) {
    if (widget.source) {
      dropped += 1;
      continue;
    }
    const id = newId();
    ids.set(widget.id, id);
    result = { ...result, widgets: [...result.widgets, { ...widget, id }] };
  }
  const remap = (breakpoint: Breakpoint) =>
    layout.placements[breakpoint].flatMap((p) => {
      const id = ids.get(p.id);
      return id ? [{ ...p, id }] : [];
    });
  result = {
    ...result,
    placements: {
      lg: compact(remap("lg"), "lg"),
      md: compact(remap("md"), "md"),
      sm: compact(remap("sm"), "sm"),
    },
  };
  return { layout: result, dropped };
}
