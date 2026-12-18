import { verticalCompactor, type LayoutItem } from "react-grid-layout/core";

import { breakpointColumns, widgetRegistry, type Breakpoint, type WidgetType } from "./widgets";

/**
 * Grid arithmetic for dashboard layouts (S17, UX2b), shared by the server validator, the reader and
 * the editor. Desktop and tablet keep the gaps people leave and move only widgets that would
 * overlap (`reflow`); the editor's drag and resize use the same `reflow`, so a layout arranged with
 * the keyboard ends up exactly where the same drag would put it. The phone layout is two columns
 * of rows (`phoneRows`): each row holds one full-width widget or up to two half-width ones, in
 * reading order, with no gaps, exactly the rows normal view builds with CSS grid.
 */

/** Rows per breakpoint (the brief's limit; the server validator refuses a layout past it). */
export const MAX_ROWS = 200;

export interface Placement {
  readonly id: string;
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
}

export function overlaps(a: Placement, b: Placement): boolean {
  return a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
}

/** Whether any two placements share a cell. */
export function hasOverlap(placements: readonly Placement[]): boolean {
  for (let i = 0; i < placements.length; i += 1) {
    for (let j = i + 1; j < placements.length; j += 1) {
      const a = placements[i];
      const b = placements[j];
      if (a && b && overlaps(a, b)) return true;
    }
  }
  return false;
}

function toItems(placements: readonly Placement[]): LayoutItem[] {
  return placements.map(({ id, x, y, w, h }) => ({ i: id, x, y, w, h }));
}

function fromItems(items: readonly LayoutItem[], order: readonly Placement[]): Placement[] {
  const byId = new Map(items.map((item) => [item.i, item]));
  return order.flatMap((p) => {
    const item = byId.get(p.id);
    return item ? [{ id: p.id, x: item.x, y: item.y, w: item.w, h: item.h }] : [];
  });
}

/**
 * Moves every widget up as far as it goes without overlapping (React Grid Layout's default); on the
 * phone, packs the widgets into rows (`phoneRows`).
 */
export function compact(placements: readonly Placement[], breakpoint: Breakpoint): Placement[] {
  if (breakpoint === "sm") {
    const rows = new Map(phoneRows([...placements].sort(byPosition)).map((p) => [p.id, p]));
    return placements.map((p) => rows.get(p.id) ?? p);
  }
  return fromItems(
    verticalCompactor.compact(toItems(placements), breakpointColumns[breakpoint]),
    placements,
  );
}

/** Keeps a size inside the type's bounds and the grid. */
export function clampSize(
  type: WidgetType,
  breakpoint: Breakpoint,
  w: number,
  h: number,
): { readonly w: number; readonly h: number } {
  const bounds = widgetRegistry[type].sizes[breakpoint];
  const cols = breakpointColumns[breakpoint];
  return {
    w: Math.min(Math.max(w, bounds.minW), bounds.maxW, cols),
    h: Math.min(Math.max(h, bounds.minH), bounds.maxH),
  };
}

/** Whether every placement ends within `MAX_ROWS` (S17-L1). */
export function fitsRows(placements: readonly Placement[]): boolean {
  return placements.every((p) => p.y + p.h <= MAX_ROWS);
}

/**
 * Where a new widget of `type` goes: on the desktop and tablet grids the first free spot that fits,
 * scanning rows top to bottom and each row start to end (so it fills a gap beside related widgets
 * instead of landing alone at the bottom); on the phone list, below everything.
 */
export function placeNew(
  placements: readonly Placement[],
  id: string,
  type: WidgetType,
  breakpoint: Breakpoint,
): Placement[] {
  const bounds = widgetRegistry[type].sizes[breakpoint];
  const bottom = placements.reduce((max, p) => Math.max(max, p.y + p.h), 0);
  const size = clampSize(type, breakpoint, bounds.w, bounds.h);
  if (keepsGaps(breakpoint)) {
    const cols = breakpointColumns[breakpoint];
    for (let y = 0; y < bottom; y += 1) {
      for (let x = 0; x + size.w <= cols; x += 1) {
        const candidate = { id, x, y, ...size };
        if (!placements.some((p) => overlaps(p, candidate))) return [...placements, candidate];
      }
    }
  }
  return [...placements, { id, x: 0, y: bottom, ...size }];
}

export type MoveDirection = "up" | "down" | "left" | "right";
export type ResizeDirection = "wider" | "narrower" | "taller" | "shorter";

/**
 * Whether a breakpoint keeps the gaps people leave (UX2b; Ward, 2026-11-25: "keep gaps"). The
 * desktop and tablet grids keep every widget where it was put; only widgets that would overlap move.
 * The phone layout is packed into rows (`phoneRows`), so it never has gaps.
 */
export function keepsGaps(breakpoint: Breakpoint): boolean {
  return breakpoint !== "sm";
}

function byPosition(a: Placement, b: Placement): number {
  return a.y - b.y || a.x - b.x || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
}

/**
 * Smart reflow (UX2b; redesign decision 5). `fixed` are placed exactly as given (they must not
 * overlap each other); every other widget keeps its position unless it overlaps something already
 * placed, in which case it moves straight down just far enough, which may in turn move what is
 * under it. Widgets are settled top to bottom (then start to end, then by id), so the same action
 * always gives the same result, nothing overlaps, and nothing that does not have to move moves.
 */
export function reflow(placements: readonly Placement[], fixed: readonly Placement[]): Placement[] {
  const fixedIds = new Set(fixed.map((p) => p.id));
  const placed: Placement[] = [...fixed];
  const rest = placements.filter((p) => !fixedIds.has(p.id)).sort(byPosition);
  for (const p of rest) {
    let candidate = p;
    for (;;) {
      const hits = placed.filter((other) => overlaps(candidate, other));
      if (hits.length === 0) break;
      const below = hits.reduce((max, other) => Math.max(max, other.y + other.h), 0);
      candidate = { ...candidate, y: below };
    }
    placed.push(candidate);
  }
  // The caller's order, so a reflow never reorders the stored array.
  const result = new Map(placed.map((p) => [p.id, p]));
  return placements.flatMap((p) => {
    const next = result.get(p.id);
    return next ? [next] : [];
  });
}

/**
 * The placements after one widget is put at `rect`: on the desktop and tablet grids, a reflow;
 * on the phone, the same move followed by compaction (the phone layout is a stacked list).
 */
export function placeWidget(
  placements: readonly Placement[],
  rect: Placement,
  breakpoint: Breakpoint,
): Placement[] {
  const cols = breakpointColumns[breakpoint];
  const w = Math.min(rect.w, cols);
  const clamped = {
    ...rect,
    w,
    x: Math.min(Math.max(rect.x, 0), cols - w),
    y: Math.max(rect.y, 0),
  };
  const next = reflow(placements, [clamped]);
  return keepsGaps(breakpoint) ? next : compact(next, breakpoint);
}

/**
 * The phone layout in a new reading order, packed the way `packPhone` flows widgets: half-width
 * widgets fill a row two at a time (so two side by side swap columns when they swap places), a
 * full-width one starts a new row. Widths and heights are kept.
 */
function restack(placements: readonly Placement[], order: readonly string[]): Placement[] {
  const byId = new Map(placements.map((p) => [p.id, p]));
  const items = order.flatMap((id) => {
    const p = byId.get(id);
    return p ? [p] : [];
  });
  const result = new Map(packPhone(items).map((p) => [p.id, p]));
  return placements.map((p) => result.get(p.id) ?? p);
}

/**
 * The phone's rows for widgets given in reading order, the way normal view's CSS grid places them
 * (each widget in its own column, rows as they come): a full-width widget has a row of its own; a
 * half-width one joins the current row when its column comes after the last one used there, and
 * otherwise starts the next row. Each row starts where the tallest widget of the row above ends,
 * so there are no gaps and nothing overlaps. Widths are kept within the two columns.
 */
export function phoneRows(items: readonly Placement[]): Placement[] {
  const cols = breakpointColumns.sm;
  const result: Placement[] = [];
  let rowY = 0;
  let rowH = 0;
  let lastX = -1;
  for (const item of items) {
    const w = Math.min(Math.max(item.w, 1), cols);
    const x = Math.min(Math.max(item.x, 0), cols - w);
    if (rowH > 0 && x <= lastX) {
      rowY += rowH;
      rowH = 0;
      lastX = -1;
    }
    result.push({ id: item.id, x, y: rowY, w, h: item.h });
    rowH = Math.max(rowH, item.h);
    lastX = x + w - 1;
  }
  return result;
}

/**
 * Packs phone widgets given in reading order into rows, filling each row from the start: half-width
 * widgets two to a row, a full-width widget on a row of its own. Used for a phone layout saved
 * before the phone had two columns (it was shown exactly like this) and for reordering.
 */
export function packPhone(
  items: readonly { readonly id: string; readonly w: number; readonly h: number }[],
): Placement[] {
  const cols = breakpointColumns.sm;
  let x = 0;
  const flowed = items.map((item) => {
    const w = Math.min(Math.max(item.w, 1), cols);
    if (x + w > cols) x = 0;
    const placed = { id: item.id, x, y: 0, w, h: item.h };
    x = (x + w) % cols;
    return placed;
  });
  return phoneRows(flowed);
}

/** The phone list's order: top to bottom. */
export function stackOrder(placements: readonly Placement[]): string[] {
  return [...placements].sort(byPosition).map((p) => p.id);
}

/** Moves a widget one place up or down in the phone list (decision 30's list editing). */
export function moveInStack(
  placements: readonly Placement[],
  id: string,
  direction: "up" | "down",
): Placement[] {
  const order = stackOrder(placements);
  const index = order.indexOf(id);
  const other = direction === "up" ? index - 1 : index + 1;
  if (index < 0 || other < 0 || other >= order.length) return [...placements];
  const next = [...order];
  next[index] = order[other] ?? id;
  next[other] = id;
  return restack(placements, next);
}

/** Whether no other widget covers any column of `columns` (x, w) on `row`. */
function rowFree(
  placements: readonly Placement[],
  id: string,
  row: number,
  x: number,
  w: number,
): boolean {
  return !placements.some(
    (p) => p.id !== id && p.y <= row && row < p.y + p.h && p.x < x + w && x < p.x + p.w,
  );
}

/**
 * Moves one widget a step with the keyboard or the move buttons. Left and right shift one column.
 * Up and down move one row while that row is free; when a widget is directly in the way, they swap
 * places with it (and with any other widget on that row in the same columns), so a step always
 * changes the order. Anything else moves only if it would overlap (decision 5). On the phone the
 * layout stays stacked; up and down change the order, left and right switch a half-width widget's
 * column.
 */
export function moveWidget(
  placements: readonly Placement[],
  id: string,
  direction: MoveDirection,
  breakpoint: Breakpoint,
): Placement[] {
  const cols = breakpointColumns[breakpoint];
  const target = placements.find((p) => p.id === id);
  if (!target) return [...placements];
  const { x, y, w, h } = target;
  // The phone stays stacked: up and down change the reading order; left and right move a
  // half-width widget to the other column (handled below like the other grids, then compacted).
  if (!keepsGaps(breakpoint) && (direction === "up" || direction === "down")) {
    return moveInStack(placements, id, direction);
  }
  if (direction === "left" || direction === "right") {
    const nx = direction === "left" ? Math.max(0, x - 1) : Math.min(cols - w, x + 1);
    if (nx === x) return [...placements];
    return placeWidget(placements, { ...target, x: nx }, breakpoint);
  }
  if (direction === "up") {
    if (y === 0) return [...placements];
    if (rowFree(placements, id, y - 1, x, w)) {
      return placeWidget(placements, { ...target, y: y - 1 }, breakpoint);
    }
    // Swap with what is directly above: go to its top; it is pushed below.
    const above = placements.filter(
      (p) => p.id !== id && p.y < y && y - 1 < p.y + p.h && p.x < x + w && x < p.x + p.w,
    );
    if (above.length === 0) return [...placements];
    const top = above.reduce((min, p) => Math.min(min, p.y), Infinity);
    return placeWidget(placements, { ...target, y: top }, breakpoint);
  }
  // Down.
  const below = placements.filter(
    (p) => p.id !== id && p.y <= y + h && y + h < p.y + p.h && p.x < x + w && x < p.x + p.w,
  );
  if (below.length === 0) return placeWidget(placements, { ...target, y: y + 1 }, breakpoint);
  // Swap: what is directly below moves up into this widget's place, this widget goes under it.
  const tallest = below.reduce((max, p) => Math.max(max, p.h), 0);
  const raised = below.map((p) => ({ ...p, y: p.y - h }));
  return reflow(placements, [...raised, { ...target, y: y + tallest }]);
}

/**
 * Resizes one widget a step within its bounds. A widget that grows pushes only what it would now
 * overlap; a widget that shrinks leaves the space free (decision 5 and "keep gaps"). Growing past
 * the right edge moves the widget left instead.
 */
export function resizeWidget(
  placements: readonly Placement[],
  id: string,
  type: WidgetType,
  direction: ResizeDirection,
  breakpoint: Breakpoint,
): Placement[] {
  const target = placements.find((p) => p.id === id);
  if (!target) return [...placements];
  const dw = direction === "wider" ? 1 : direction === "narrower" ? -1 : 0;
  const dh = direction === "taller" ? 1 : direction === "shorter" ? -1 : 0;
  return setSize(placements, id, type, target.w + dw, target.h + dh, breakpoint);
}

/** Gives one widget a size (clamped to its bounds and the grid), reflowing as `resizeWidget`. */
export function setSize(
  placements: readonly Placement[],
  id: string,
  type: WidgetType,
  w: number,
  h: number,
  breakpoint: Breakpoint,
): Placement[] {
  const cols = breakpointColumns[breakpoint];
  const target = placements.find((p) => p.id === id);
  if (!target) return [...placements];
  const size = clampSize(type, breakpoint, w, h);
  if (size.w === target.w && size.h === target.h) return [...placements];
  const x = Math.min(target.x, cols - size.w);
  return placeWidget(placements, { ...target, x, ...size }, breakpoint);
}

/**
 * Overlaps resolved without closing gaps on the desktop and tablet grids (each widget keeps its
 * position unless it overlaps one above it), compacted on the phone. Used by the reader, so a stored
 * layout keeps the arrangement its owner chose.
 */
/**
 * Closes the space that `removed` widgets leave (hidden in normal view, or dropped when a saved
 * layout is read), so an existing layout renders as it did before "keep gaps" (UX2b). A widget
 * moves up one row at a time while that row is empty across its columns and at least one of those
 * cells was freed (by a removed widget, or by a widget that moved up). A gap the person left on
 * purpose was never freed, so it stays.
 */
export function closeUp(
  placements: readonly Placement[],
  removed: readonly Placement[],
): Placement[] {
  const key = (x: number, y: number) => `${String(x)}:${String(y)}`;
  const freed = new Set<string>();
  const free = (p: Placement, fromY: number, toY: number) => {
    for (let y = fromY; y < toY; y++) for (let x = p.x; x < p.x + p.w; x++) freed.add(key(x, y));
  };
  for (const p of removed) free(p, p.y, p.y + p.h);
  if (freed.size === 0) return [...placements];
  const placed: Placement[] = [];
  for (const p of [...placements].sort(byPosition)) {
    let y = p.y;
    for (;;) {
      if (y === 0) break;
      const row = { ...p, y: y - 1, h: 1 };
      if (placed.some((other) => overlaps(row, other))) break;
      let anyFreed = false;
      for (let x = p.x; x < p.x + p.w; x++) if (freed.has(key(x, y - 1))) anyFreed = true;
      if (!anyFreed) break;
      y -= 1;
    }
    if (y < p.y) free(p, Math.max(y + p.h, p.y), p.y + p.h);
    placed.push({ ...p, y });
  }
  const order = new Map(placements.map((p, index) => [p.id, index]));
  return placed.sort((a, b) => (order.get(a.id) ?? 0) - (order.get(b.id) ?? 0));
}

export function settle(placements: readonly Placement[], breakpoint: Breakpoint): Placement[] {
  return keepsGaps(breakpoint) ? reflow(placements, []) : compact(placements, breakpoint);
}

export type SizePresetId = "small" | "medium" | "large" | "wide";

export interface SizePreset {
  readonly id: SizePresetId;
  readonly w: number;
  readonly h: number;
}

/**
 * Named sizes a widget type offers at a breakpoint (redesign decision 4), derived from its bounds:
 * Small (its minimum), Medium (its default), Large (half as wide again and two rows taller, within
 * bounds) and Wide (the full width the type allows, default height). Sizes that coincide are
 * offered once, under the first name; the phone has no Wide, and its presets change only the
 * height (half or full width is chosen separately).
 */
export function sizePresets(type: WidgetType, breakpoint: Breakpoint): SizePreset[] {
  const bounds = widgetRegistry[type].sizes[breakpoint];
  const cols = breakpointColumns[breakpoint];
  // On the phone the width is a separate choice (half or full), so its presets differ in height
  // only; the editor keeps the widget's width when it applies one.
  const phone = !keepsGaps(breakpoint);
  const candidates: SizePreset[] = [
    { id: "small", ...clampSize(type, breakpoint, phone ? bounds.w : bounds.minW, bounds.minH) },
    { id: "medium", ...clampSize(type, breakpoint, bounds.w, bounds.h) },
    {
      id: "large",
      ...clampSize(type, breakpoint, phone ? bounds.w : Math.ceil(bounds.w * 1.5), bounds.h + 2),
    },
  ];
  if (cols > 1 && !phone) {
    candidates.push({ id: "wide", ...clampSize(type, breakpoint, cols, bounds.h) });
  }
  const seen = new Set<string>();
  return candidates.filter((preset) => {
    const key = `${String(preset.w)}x${String(preset.h)}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

export interface Slot {
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
}

/**
 * Free areas inside the arrangement where "Add widget here" is offered in edit mode (decision 3):
 * gaps above the lowest widget, at least `minWidth` columns wide, each as wide and tall as the gap
 * allows from its top-left cell (scanned top to bottom, start to end, never overlapping another
 * slot). The phone layout has no gaps.
 */
export function emptySlots(
  placements: readonly Placement[],
  breakpoint: Breakpoint,
  minWidth = 2,
): Slot[] {
  if (!keepsGaps(breakpoint)) return [];
  const cols = breakpointColumns[breakpoint];
  const bottom = placements.reduce((max, p) => Math.max(max, p.y + p.h), 0);
  const taken = (x: number, y: number, slots: readonly Slot[]) =>
    placements.some((p) => p.x <= x && x < p.x + p.w && p.y <= y && y < p.y + p.h) ||
    slots.some((s) => s.x <= x && x < s.x + s.w && s.y <= y && y < s.y + s.h);
  const slots: Slot[] = [];
  for (let y = 0; y < bottom; y += 1) {
    for (let x = 0; x < cols; x += 1) {
      if (taken(x, y, slots)) continue;
      let w = 0;
      while (x + w < cols && !taken(x + w, y, slots)) w += 1;
      if (w < minWidth) {
        x += w;
        continue;
      }
      let h = 1;
      while (y + h < bottom) {
        let rowOpen = true;
        for (let dx = 0; dx < w; dx += 1) {
          if (taken(x + dx, y + h, slots)) rowOpen = false;
        }
        if (!rowOpen) break;
        h += 1;
      }
      slots.push({ x, y, w, h });
      x += w - 1;
    }
  }
  return slots;
}

/**
 * Where a widget of `type` goes when added at a free slot: its default size, as narrow as the slot
 * when it can be (never below its minimum), at the slot's top-left; whatever it then overlaps moves
 * down (decision 5).
 */
export function placeInSlot(
  placements: readonly Placement[],
  id: string,
  type: WidgetType,
  slot: Slot,
  breakpoint: Breakpoint,
): Placement[] {
  const bounds = widgetRegistry[type].sizes[breakpoint];
  const size = clampSize(type, breakpoint, Math.min(bounds.w, slot.w), bounds.h);
  return placeWidget(
    [...placements, { id, x: slot.x, y: slot.y, ...size }],
    {
      id,
      x: slot.x,
      y: slot.y,
      ...size,
    },
    breakpoint,
  );
}

/** What a step would do, for disabling buttons that would change nothing. */
export function canMove(
  placements: readonly Placement[],
  id: string,
  direction: MoveDirection,
  breakpoint: Breakpoint,
): boolean {
  const before = placements.find((p) => p.id === id);
  const next = moveWidget(placements, id, direction, breakpoint);
  const after = next.find((p) => p.id === id);
  return !!before && !!after && (before.x !== after.x || before.y !== after.y) && fitsRows(next);
}

export function canResize(
  placements: readonly Placement[],
  id: string,
  type: WidgetType,
  direction: ResizeDirection,
  breakpoint: Breakpoint,
): boolean {
  const target = placements.find((p) => p.id === id);
  if (!target) return false;
  const dw = direction === "wider" ? 1 : direction === "narrower" ? -1 : 0;
  const dh = direction === "taller" ? 1 : direction === "shorter" ? -1 : 0;
  const size = clampSize(type, breakpoint, target.w + dw, target.h + dh);
  if (size.w === target.w && size.h === target.h) return false;
  // A step that would push something past the last row is refused, like the server does.
  return fitsRows(resizeWidget(placements, id, type, direction, breakpoint));
}
