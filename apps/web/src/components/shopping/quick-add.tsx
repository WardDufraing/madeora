"use client";

import { useTranslations } from "next-intl";
import { useRef, useState } from "react";

import { parseShoppingQuantity, shoppingUnits } from "@madeora/domain/shopping";

import { FormAlert } from "@/components/auth/form-alert";
import { Button } from "@/components/ui/button";
import { SelectField } from "@/components/ui/select-field";
import { TextField } from "@/components/ui/text-field";
import {
  sendShoppingRequest,
  ShoppingRequestError,
  shoppingListEndpoint,
  type ShoppingAddResult,
} from "@/shopping/api";
import { itemNameSchema, unitSchema } from "@/shopping/schema";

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
  readonly rawQuantity: string;
  readonly rawUnit: string;
}

/**
 * Quick add (S26): only a name; details are edited afterwards. The item's id is kept until it is
 * saved, so Try again after a lost answer never adds it twice. An active item with the same name
 * (ignoring case and accents) asks first: Add anyway or Cancel; nothing is merged.
 */
export function QuickAdd({
  listId,
  categories = [],
  onAdded,
}: {
  readonly listId: string;
  /** The list's categories, offered under Details when there are any. */
  readonly categories?: readonly { readonly id: string; readonly name: string }[];
  readonly onAdded?: (name: string) => void;
}) {
  const t = useTranslations("Shopping");
  const failure = useShoppingFailure();
  const message = useFieldMessage();
  const input = useRef<HTMLInputElement>(null);
  const [name, setName] = useState("");
  const [fieldError, setFieldError] = useState<string | undefined>(undefined);
  // Ids of adds that failed or asked about a duplicate, by what was sent: a retry of the same item
  // reuses its id, so a lost answer never adds it twice, while changed details get a new one.
  const retryIds = useRef(new Map<string, string>());
  const [duplicate, setDuplicate] = useState<Pending | null>(null);
  const texts = useShoppingTexts({ byId: new Map(), selfId: null });
  // Optional details (quantity, unit, category) stay hidden until asked for; the default entry is
  // only a name. A category chosen for one item is kept for the next, as list context.
  const [details, setDetails] = useState(false);
  const [quantity, setQuantity] = useState("");
  const [unit, setUnit] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [quantityError, setQuantityError] = useState<string | undefined>(undefined);

  // The fields were cleared when the add started; give back what was typed, unless the person has
  // already started on the next item.
  const restore = (pending: Pending) => {
    setName((current) => (current === "" ? pending.value : current));
    setQuantity((current) => (current === "" ? pending.rawQuantity : current));
    setUnit((current) => (current === "" ? pending.rawUnit : current));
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
    // Clear the fields at once, so the next item typed while this one saves cannot run into it.
    setName("");
    setQuantity("");
    setUnit("");
    add.mutate({ pending, allowDuplicate });
    input.current?.focus();
  };

  const submit = () => {
    const parsed = itemNameSchema.safeParse(name);
    if (!parsed.success) {
      setFieldError(message(parsed.error.issues[0]?.message));
      input.current?.focus();
      return;
    }
    setFieldError(undefined);
    const extra: { quantity?: string; unit?: string; categoryId?: string } = {};
    if (details) {
      if (quantity.trim() !== "") {
        const parsedQuantity = parseShoppingQuantity(quantity);
        if (parsedQuantity === null) {
          setQuantityError(message("invalidQuantity"));
          return;
        }
        extra.quantity = parsedQuantity;
      }
      const parsedUnit = unitSchema.safeParse(unit);
      if (parsedUnit.success) {
        if (extra.quantity === undefined) {
          setQuantityError(message("unitNeedsQuantity"));
          return;
        }
        extra.unit = parsedUnit.data;
      }
      if (categoryId !== "") extra.categoryId = categoryId;
    }
    setQuantityError(undefined);
    setDuplicate(null);
    send({ value: parsed.data, extra, rawQuantity: quantity, rawUnit: unit }, false);
  };

  return (
    <form
      noValidate
      className="flex flex-col gap-2"
      aria-label={t("quickAddLabel")}
      onSubmit={(event) => {
        event.preventDefault();
        submit();
      }}
    >
      <div className="flex flex-wrap items-end gap-2">
        <TextField
          ref={input}
          label={t("quickAddField")}
          className="min-w-0 flex-1"
          autoComplete="off"
          value={name}
          error={fieldError}
          aria-busy={add.busy}
          onChange={(event) => {
            setName(event.currentTarget.value);
            setDuplicate(null);
          }}
          data-testid="shopping-quick-add"
        />
        <Button type="submit" data-testid="shopping-quick-add-submit">
          {t("add")}
        </Button>
      </div>
      <div>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          aria-expanded={details}
          onClick={() => {
            setDetails((open) => !open);
          }}
          data-testid="shopping-quick-add-details"
        >
          {details ? t("quickAddHideDetails") : t("quickAddShowDetails")}
        </Button>
      </div>
      {details ? (
        <div className="grid gap-3 sm:grid-cols-3" data-testid="shopping-quick-add-extra">
          <TextField
            label={t("fieldQuantity")}
            inputMode="decimal"
            autoComplete="off"
            value={quantity}
            error={quantityError}
            onChange={(event) => {
              setQuantity(event.currentTarget.value);
            }}
            data-testid="shopping-quick-add-quantity"
          />
          <SelectField
            label={t("fieldUnit")}
            value={unit}
            options={[
              { value: "", label: t("unitNone") },
              ...shoppingUnits.map((value) => ({ value, label: texts.unit(value) })),
            ]}
            onChange={(event) => {
              setUnit(event.currentTarget.value);
            }}
            data-testid="shopping-quick-add-unit"
          />
          {categories.length > 0 ? (
            <SelectField
              label={t("fieldCategory")}
              value={categoryId}
              options={[
                { value: "", label: t("uncategorized") },
                ...categories.map((category) => ({ value: category.id, label: category.name })),
              ]}
              onChange={(event) => {
                setCategoryId(event.currentTarget.value);
              }}
              data-testid="shopping-quick-add-category"
            />
          ) : null}
        </div>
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
