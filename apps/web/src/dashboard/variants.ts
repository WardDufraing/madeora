import { fitsRows, setSize } from "./geometry";
import type { DashboardLayout } from "./layout";
import { breakpoints, type Breakpoint, type WidgetType } from "./widgets";

/**
 * Widget layout variants: one widget per topic (Goals, Weather), with a layout picked in the
 * widget's own settings instead of one widget type per look. A type that declares variants stores
 * the chosen id in its config under `layout`; each variant has the size it wants, which the editor
 * applies when the layout is changed (the person can still resize the widget afterwards). Client-safe
 * and framework-free, like the registry.
 *
 * To adopt this for another widget: add a `layout` enum with a default (the old look) to its config
 * schema, add an entry here, render by `config.layout`, and add the `variantLabel` messages.
 */
export interface VariantSize {
  readonly lg: { readonly w: number; readonly h: number };
  readonly md: { readonly w: number; readonly h: number };
  /** On the two-column phone grid: half (1) or full (2) width; left out, the width is kept. */
  readonly sm: { readonly w?: 1 | 2; readonly h: number };
}

export interface WidgetVariants {
  /** The variant a widget without a saved choice has: how it looked before variants existed. */
  readonly defaultId: string;
  readonly options: { readonly [id: string]: VariantSize };
}

export const widgetVariants: { readonly [T in WidgetType]?: WidgetVariants } = {
  weather: {
    defaultId: "week",
    options: {
      // Sized to the fixed ratio each layout keeps (see the weather widget), so the card has little
      // empty space around it.
      // Compact fits half the phone's width; the week needs the whole width for its seven days.
      compact: { lg: { w: 4, h: 2 }, md: { w: 3, h: 2 }, sm: { w: 1, h: 2 } },
      today: { lg: { w: 4, h: 3 }, md: { w: 3, h: 3 }, sm: { h: 3 } },
      week: { lg: { w: 6, h: 2 }, md: { w: 6, h: 2 }, sm: { w: 2, h: 3 } },
    },
  },
  "upcoming-events": {
    defaultId: "agenda",
    options: {
      agenda: { lg: { w: 4, h: 4 }, md: { w: 3, h: 4 }, sm: { h: 4 } },
      compact: { lg: { w: 4, h: 2 }, md: { w: 3, h: 2 }, sm: { h: 3 } },
    },
  },
  goals: {
    defaultId: "list",
    options: {
      list: { lg: { w: 4, h: 4 }, md: { w: 3, h: 4 }, sm: { h: 5 } },
      rings: { lg: { w: 4, h: 3 }, md: { w: 3, h: 3 }, sm: { h: 3 } },
      compact: { lg: { w: 4, h: 2 }, md: { w: 3, h: 2 }, sm: { h: 3 } },
    },
  },
};

/**
 * Smallest size a layout can be resized to in the editor, where that is tighter than the type's own
 * bounds (the type bounds stay the saved-layout limits, so nothing saved earlier becomes invalid).
 * The week forecast needs a long row: seven days side by side.
 */
const variantMinimums: {
  readonly [T in WidgetType]?: {
    readonly [id: string]: {
      readonly [B in Breakpoint]?: { readonly w?: number; readonly h?: number };
    };
  };
} = {
  weather: { week: { lg: { w: 5, h: 2 }, md: { w: 4, h: 2 }, sm: { w: 2, h: 2 } } },
  // The full list and the rings need room for at least one whole goal (with its button or ring and
  // the "All goals" link); only the one-line rows may be as short as two rows.
  goals: {
    list: { lg: { h: 3 }, md: { h: 3 }, sm: { h: 3 } },
    rings: { lg: { h: 3 }, md: { h: 3 }, sm: { h: 3 } },
  },
};

/** The editor's minimum size for a widget's chosen layout at a breakpoint (null: the type's own). */
export function variantMinimum(
  type: WidgetType,
  config: unknown,
  breakpoint: Breakpoint,
): { readonly w?: number; readonly h?: number } | null {
  const id = variantOf(type, config);
  return (id !== null && variantMinimums[type]?.[id]?.[breakpoint]) || null;
}

/** The layout ids a type offers, or an empty list when it has no variants. */
export function variantIds(type: WidgetType): readonly string[] {
  const variants = widgetVariants[type];
  return variants ? Object.keys(variants.options) : [];
}

/** The layout a saved config selects (the type's default when it has none or an unknown one). */
export function variantOf(type: WidgetType, config: unknown): string | null {
  const variants = widgetVariants[type];
  if (!variants) return null;
  const layout =
    typeof config === "object" && config !== null && "layout" in config ? config.layout : undefined;
  return typeof layout === "string" && layout in variants.options ? layout : variants.defaultId;
}

/** The size a layout wants at a breakpoint, or null when the type or layout is unknown. */
export function variantSize(
  type: WidgetType,
  id: string,
  breakpoint: Breakpoint,
): { readonly w: number | null; readonly h: number } | null {
  const size = widgetVariants[type]?.options[id];
  if (!size) return null;
  return breakpoint === "sm" ? { w: size.sm.w ?? null, h: size.sm.h } : size[breakpoint];
}

/** The Dashboard message key naming a layout in the picker. */
export function variantLabelKey(type: WidgetType, id: string): "variant_weather_compact" {
  // The keys are checked by the messages test (every declared layout has one in each language);
  // the cast keeps the dynamic lookup type-safe without listing every key here.
  return `variant_${type}_${id}` as "variant_weather_compact";
}

/**
 * The layout with one widget's settings replaced. When that changes the widget's layout variant it
 * also gets the size the new variant wants at every breakpoint where that fits the grid; the
 * person can resize it afterwards. Nothing else in the layout moves except what the resize pushes.
 */
export function withWidgetConfig(
  layout: DashboardLayout,
  widgetId: string,
  config: Record<string, unknown>,
): DashboardLayout {
  const widget = layout.widgets.find((candidate) => candidate.id === widgetId);
  if (!widget) return layout;
  const next: DashboardLayout = {
    ...layout,
    widgets: layout.widgets.map((candidate) =>
      candidate.id === widgetId ? { ...candidate, config } : candidate,
    ),
  };
  const before = variantOf(widget.type, widget.config);
  const after = variantOf(widget.type, config);
  if (after === null || before === after) return next;
  const placements = { ...layout.placements };
  for (const at of breakpoints) {
    const size = variantSize(widget.type, after, at);
    const target = placements[at].find((p) => p.id === widgetId);
    if (!size || !target) continue;
    const resized = setSize(placements[at], widgetId, widget.type, size.w ?? target.w, size.h, at);
    if (fitsRows(resized)) placements[at] = resized;
  }
  return { ...next, placements };
}
