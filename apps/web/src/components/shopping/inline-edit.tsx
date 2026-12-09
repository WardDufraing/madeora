"use client";

import { useLocale, useTranslations } from "next-intl";
import { useEffect, useRef, useState, type ReactNode } from "react";

import { parseShoppingLine, type ShoppingUnit } from "@madeora/domain/shopping";

import { sendShoppingRequest, shoppingItemEndpoint, type ShoppingItem } from "@/shopping/api";
import { quantityInput } from "@/shopping/format";
import { itemNameSchema } from "@/shopping/schema";

import { useFieldMessage } from "./field-message";
import { useShoppingFailure } from "./use-shopping-texts";
import { useShoppingMutation } from "./use-shopping-mutation";

/** The line an item is edited as: "2 milk", "1,5 kg potatoes", or just the name. */
export function editLine(item: ShoppingItem, locale: string): string {
  if (item.quantity === null) return item.name;
  const unit = item.unit && item.unit !== "piece" ? ` ${item.unit}` : "";
  return `${quantityInput(item.quantity, locale)}${unit} ${item.name}`;
}

/**
 * Reads an edited line back: a certain "quantity [unit] name" gives all three, anything else is
 * the whole name with no quantity. An item counted in pieces keeps that unit while it keeps a
 * quantity without a written unit.
 */
export function readLine(
  line: string,
  previousUnit: ShoppingUnit | null,
): { name: string; quantity: string | null; unit: ShoppingUnit | null } {
  const parsed = parseShoppingLine(line);
  if (parsed.quantity !== null && !parsed.uncertain) {
    return {
      name: parsed.name,
      quantity: parsed.quantity,
      unit: parsed.unit ?? (previousUnit === "piece" ? "piece" : null),
    };
  }
  return { name: parsed.original, quantity: null, unit: null };
}

/**
 * An item's text that turns into one input when pressed (rework: no dialog for the common edit).
 * Enter or leaving the field saves; Escape cancels. Details, category, notes and repeats stay in
 * the item's dialog and are sent back unchanged. Revision-checked like the dialog.
 */
export function InlineEdit({
  item,
  canEdit,
  children,
  label,
}: {
  readonly item: ShoppingItem;
  readonly canEdit: boolean;
  /** The read-only text of the item. */
  readonly children: ReactNode;
  readonly label: string;
}) {
  const t = useTranslations("Shopping");
  const locale = useLocale();
  const failure = useShoppingFailure();
  const message = useFieldMessage();
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState("");
  const [fieldError, setFieldError] = useState<string | undefined>(undefined);
  const input = useRef<HTMLInputElement>(null);
  const finished = useRef(false);

  const save = useShoppingMutation(
    `shopping-item:${item.id}`,
    (next: { name: string; quantity: string | null; unit: ShoppingUnit | null }) =>
      sendShoppingRequest<object>("PATCH", shoppingItemEndpoint(item.id), {
        revision: item.revision,
        ...next,
        packaging: item.packaging,
        notes: item.notes,
        categoryId: item.categoryId,
      }),
  );

  // Move focus into the field when it opens (the person just pressed the item's text).
  useEffect(() => {
    if (editing) input.current?.focus();
  }, [editing]);

  if (!canEdit) return <>{children}</>;

  const close = () => {
    finished.current = true;
    setEditing(false);
    setFieldError(undefined);
  };
  const commit = () => {
    if (finished.current) return;
    const next = readLine(value, item.unit);
    const parsed = itemNameSchema.safeParse(next.name);
    if (!parsed.success) {
      setFieldError(message(parsed.error.issues[0]?.message));
      input.current?.focus();
      return;
    }
    const unchanged =
      parsed.data === item.name && next.quantity === item.quantity && next.unit === item.unit;
    close();
    if (!unchanged) save.mutate({ ...next, name: parsed.data });
  };

  if (editing) {
    return (
      <span className="flex min-w-0 flex-1 flex-col">
        <input
          ref={input}
          type="text"
          autoComplete="off"
          enterKeyHint="done"
          aria-label={t("inlineEditField", { name: item.name })}
          aria-invalid={fieldError ? true : undefined}
          className="min-h-9 w-full rounded-control border border-accent bg-surface px-2 text-body text-fg"
          value={value}
          onChange={(event) => {
            setValue(event.currentTarget.value);
            setFieldError(undefined);
          }}
          onFocus={(event) => {
            event.currentTarget.select();
          }}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              event.preventDefault();
              commit();
            } else if (event.key === "Escape") {
              event.preventDefault();
              close();
            }
          }}
          onBlur={commit}
          data-testid="shopping-item-inline-input"
        />
        {fieldError ? (
          <span className="text-helper text-danger" role="alert">
            {fieldError}
          </span>
        ) : null}
      </span>
    );
  }
  return (
    <>
      <button
        type="button"
        className="min-w-0 flex-1 cursor-text rounded-control py-1 text-start hover:bg-surface-sunken focus-visible:outline-2"
        aria-label={label}
        onClick={() => {
          finished.current = false;
          setValue(editLine(item, locale));
          setEditing(true);
        }}
        data-testid="shopping-item-text"
      >
        {children}
      </button>
      {save.error ? (
        <span className="w-full text-helper text-danger" role="alert">
          {failure(save.error.failure)}
        </span>
      ) : null}
    </>
  );
}
