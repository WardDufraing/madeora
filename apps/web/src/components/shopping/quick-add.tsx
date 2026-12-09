"use client";

import { useTranslations } from "next-intl";
import { useId, useRef, useState } from "react";

import { parseShoppingLine } from "@madeora/domain/shopping";

import { FormAlert } from "@/components/auth/form-alert";
import { Button } from "@/components/ui/button";
import {
  sendShoppingRequest,
  ShoppingRequestError,
  shoppingListEndpoint,
  type ShoppingAddResult,
} from "@/shopping/api";
import { itemNameSchema } from "@/shopping/schema";

import { useFieldMessage } from "./field-message";
import { useShoppingFailure, useShoppingTexts } from "./use-shopping-texts";
import { useShoppingMutation } from "./use-shopping-mutation";

/** Sends rows to a list's items endpoint and answers with the per-row results. */
export async function addShoppingItems(
  listId: string,
  items: readonly object[],
): Promise<readonly ShoppingAddResult[]> {
  const answer = await sendShoppingRequest<{ results: readonly ShoppingAddResult[] }>(
    "POST",
    shoppingListEndpoint(listId, "items"),
    { items },
  );
  return answer.results;
}

const refusal = {
  invalid: "invalid",
  limit_reached: "limitReached",
  not_found: "notFound",
  not_permitted: "notPermitted",
  id_taken: "failed",
} as const;

type AddOutcome = ShoppingAddResult["outcome"];

/** An item as typed and validated: what is sent, and what to give back to the fields on failure. */
interface Pending {
  readonly value: string;
  readonly extra: { quantity?: string; unit?: string; categoryId?: string };
  /** The line as typed, given back to the field when the add fails. */
  readonly raw: string;
}

/**
 * Quick add (rework): one always-visible line. "2 milk", "500 g pasta" and "1,5 l juice" are read
 * for a quantity (and unit) when the reading is unambiguous; anything else is the name. Enter
 * adds; the field stays focused for the next item. A category chosen for one item is kept for the
 * next. The item's id is kept until it is saved, so Try again after a lost answer never adds it
 * twice. An active item with the same name (ignoring case and accents) asks first: Add anyway or
 * Cancel; nothing is merged.
 */
export function QuickAdd({
  listId,
  categories = [],
  suggestions = [],
  onAdded,
}: {
  readonly listId: string;
  /** The list's categories, offered next to the field when there are any. */
  readonly categories?: readonly { readonly id: string; readonly name: string }[];
  /** Names to offer while typing (recently bought items not on the list now). */
  readonly suggestions?: readonly string[];
  readonly onAdded?: (name: string) => void;
}) {
  const t = useTranslations("Shopping");
  const failure = useShoppingFailure();
  const message = useFieldMessage();
  const input = useRef<HTMLInputElement>(null);
  const datalistId = useId();
  const [name, setName] = useState("");
  const [fieldError, setFieldError] = useState<string | undefined>(undefined);
  // Ids of adds that failed or asked about a duplicate, by what was sent: a retry of the same item
  // reuses its id, so a lost answer never adds it twice, while changed details get a new one.
  const retryIds = useRef(new Map<string, string>());
  const [duplicate, setDuplicate] = useState<Pending | null>(null);
  const texts = useShoppingTexts({ byId: new Map(), selfId: null });
  const [categoryId, setCategoryId] = useState("");

  // The field was cleared when the add started; give back what was typed, unless the person has
  // already started on the next item.
  const restore = (pending: Pending) => {
    setName((current) => (current === "" ? pending.raw : current));
  };

  const add = useShoppingMutation(
    `shopping-add:${listId}`,
    async ({ pending, allowDuplicate }: { pending: Pending; allowDuplicate: boolean }) => {
      const key = JSON.stringify([pending.value, pending.extra]);
      const id = retryIds.current.get(key) ?? crypto.randomUUID();
      let outcome: AddOutcome;
      try {
        const [result] = await addShoppingItems(listId, [
          { id, name: pending.value, allowDuplicate, ...pending.extra },
        ]);
        outcome = result?.outcome ?? "invalid";
      } catch (error) {
        retryIds.current.set(key, id);
        restore(pending);
        throw error;
      }
      if (outcome === "created" || outcome === "exists") {
        retryIds.current.delete(key);
        return { pending, outcome };
      }
      retryIds.current.set(key, id);
      if (outcome === "duplicate") return { pending, outcome };
      restore(pending);
      throw new ShoppingRequestError(refusal[outcome]);
    },
    ({ pending, outcome }) => {
      if (outcome === "duplicate") {
        // Add anyway is the same add, with the same details and id.
        setDuplicate(pending);
        restore(pending);
        return;
      }
      setDuplicate(null);
      onAdded?.(pending.value);
      input.current?.focus();
    },
  );

  const send = (pending: Pending, allowDuplicate: boolean) => {
    // Clear the field at once, so the next item typed while this one saves cannot run into it.
    setName("");
    add.mutate({ pending, allowDuplicate });
    input.current?.focus();
  };

  const submit = () => {
    const line = parseShoppingLine(name);
    // A certain reading gives quantity (and unit) and name; otherwise the whole line is the name.
    const read = line.quantity !== null && !line.uncertain ? line : null;
    const parsed = itemNameSchema.safeParse(read?.name ?? name);
    if (!parsed.success) {
      setFieldError(message(parsed.error.issues[0]?.message));
      input.current?.focus();
      return;
    }
    setFieldError(undefined);
    const extra: { quantity?: string; unit?: string; categoryId?: string } = {};
    if (read?.quantity) {
      extra.quantity = read.quantity;
      if (read.unit) extra.unit = read.unit;
    }
    if (categoryId !== "") extra.categoryId = categoryId;
    setDuplicate(null);
    send({ value: parsed.data, extra, raw: name }, false);
  };

  // What the line will become, shown while typing a quantity so "2 milk" is never a surprise.
  const preview = (() => {
    const line = parseShoppingLine(name);
    if (line.quantity === null || line.uncertain) return null;
    const amount = texts.amount(line.quantity, line.unit);
    return amount === null ? null : `${amount} ${line.name}`;
  })();

  return (
    <form
      noValidate
      className="flex flex-col gap-1"
      aria-label={t("quickAddLabel")}
      onSubmit={(event) => {
        event.preventDefault();
        submit();
      }}
    >
      <div className="flex items-center gap-2">
        <input
          ref={input}
          type="text"
          aria-label={t("quickAddField")}
          placeholder={t("quickAddPlaceholder")}
          className="min-h-11 min-w-0 flex-1 rounded-control border border-line bg-surface px-3 text-body text-fg placeholder:text-fg-muted"
          autoComplete="off"
          enterKeyHint="done"
          list={suggestions.length > 0 ? datalistId : undefined}
          value={name}
          aria-invalid={fieldError ? true : undefined}
          aria-busy={add.busy}
          onChange={(event) => {
            setName(event.currentTarget.value);
            setFieldError(undefined);
            setDuplicate(null);
          }}
          data-testid="shopping-quick-add"
        />
        {categories.length > 0 ? (
          <select
            aria-label={t("fieldCategory")}
            className="min-h-11 max-w-[40%] rounded-control border border-line bg-surface px-2 text-body text-fg"
            value={categoryId}
            onChange={(event) => {
              setCategoryId(event.currentTarget.value);
            }}
            data-testid="shopping-quick-add-category"
          >
            <option value="">{t("uncategorized")}</option>
            {categories.map((category) => (
              <option key={category.id} value={category.id}>
                {category.name}
              </option>
            ))}
          </select>
        ) : null}
        <Button type="submit" data-testid="shopping-quick-add-submit">
          {t("add")}
        </Button>
      </div>
      {suggestions.length > 0 ? (
        <datalist id={datalistId}>
          {suggestions.map((suggestion) => (
            <option key={suggestion} value={suggestion} />
          ))}
        </datalist>
      ) : null}
      {fieldError ? (
        <p className="text-helper text-danger" role="alert">
          {fieldError}
        </p>
      ) : preview ? (
        <p className="text-helper text-fg-muted" data-testid="shopping-quick-add-preview">
          {t("quickAddPreview", { item: preview })}
        </p>
      ) : null}
      {duplicate !== null ? (
        <FormAlert tone="info" announce>
          <span className="flex flex-col gap-2">
            <span>{t("duplicateQuestion", { name: duplicate.value })}</span>
            <span className="flex flex-wrap gap-2">
              <Button
                size="sm"
                onClick={() => {
                  setDuplicate(null);
                  send(duplicate, true);
                }}
                data-testid="shopping-add-anyway"
              >
                {t("addAnyway")}
              </Button>
              <Button
                size="sm"
                variant="secondary"
                onClick={() => {
                  setDuplicate(null);
                  input.current?.focus();
                }}
              >
                {t("cancel")}
              </Button>
            </span>
          </span>
        </FormAlert>
      ) : null}
      {add.error ? (
        <FormAlert tone="error" announce>
          {failure(add.error.failure)}
          {add.error.failure === "network" ? ` ${t("tryAgainHint")}` : null}
        </FormAlert>
      ) : null}
    </form>
  );
}
