import { getTranslations } from "next-intl/server";
import Link from "next/link";

import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { SelectField } from "@/components/ui/select-field";
import { TextField } from "@/components/ui/text-field";
import type { RecipeTag } from "@/recipes/api";
import {
  RECIPE_FIELD_LIMITS,
  recipeSorts,
  type RecipeQuery,
  type RecipeSort,
} from "@/recipes/schema";

export interface RecipeFiltersProps {
  readonly action: string;
  readonly query: RecipeQuery;
  readonly tags: readonly RecipeTag[];
  readonly filtered: boolean;
}

const sortKey = {
  name_asc: "sortNameAsc",
  name_desc: "sortNameDesc",
  added_desc: "sortAddedDesc",
  added_asc: "sortAddedAsc",
  updated_desc: "sortUpdatedDesc",
  updated_asc: "sortUpdatedAsc",
} as const;

/**
 * The library's search, tag filter (recipes with every selected tag), Favorites and sort (S24). A
 * plain GET form: it works without JavaScript, lives in the URL and changes only this person's view.
 */
export async function RecipeFilters({ action, query, tags, filtered }: RecipeFiltersProps) {
  const t = await getTranslations("Recipes");
  return (
    <form
      method="get"
      action={action}
      role="search"
      aria-label={t("filtersLabel")}
      className="flex flex-col gap-4 rounded-card border border-line bg-surface p-widget-padding shadow-raised"
      data-testid="recipe-filters"
    >
      <TextField
        type="search"
        name="q"
        label={t("searchLabel")}
        description={t("searchHelp")}
        defaultValue={query.q}
        maxLength={RECIPE_FIELD_LIMITS.query}
        autoComplete="off"
      />
      {/* Sort, tags and Favorites fold away so the recipes come first, mostly on a phone; open
          while any of them is in use, so a chosen filter is never hidden. */}
      <details
        open={query.sort !== "name_asc" || query.tags.length > 0 || query.favorites}
        className="group"
        data-testid="recipe-more-filters"
      >
        <summary className="inline-flex min-h-11 cursor-pointer list-none items-center gap-2 rounded-control text-body font-medium text-fg [&::-webkit-details-marker]:hidden">
          <span
            aria-hidden="true"
            className="inline-block transition-transform group-open:rotate-90 motion-reduce:transition-none"
          >
            {"\u{203A}"}
          </span>
          {t("moreFilters")}
        </summary>
        <div className="mt-3 flex flex-col gap-4">
          <SelectField
            label={t("sortLabel")}
            name="sort"
            defaultValue={query.sort}
            options={recipeSorts.map((sort) => {
              const key: (typeof sortKey)[RecipeSort] = sortKey[sort];
              return { value: sort, label: t(key) };
            })}
          />
          {tags.length > 0 ? (
            <fieldset className="flex flex-col gap-2">
              <legend className="text-body font-medium text-fg">{t("tagFilterLabel")}</legend>
              <p className="text-helper text-fg-muted">{t("tagFilterHelp")}</p>
              <div className="flex flex-wrap gap-x-4 gap-y-2">
                {tags.map((tag) => (
                  <Checkbox
                    key={tag.tag}
                    name="tag"
                    value={tag.tag}
                    label={t("tagWithCount", { tag: tag.tag, count: tag.count })}
                    defaultChecked={query.tags.includes(tag.tag)}
                  />
                ))}
              </div>
            </fieldset>
          ) : null}
          <Checkbox
            name="favorites"
            value="1"
            label={t("favoritesOnly")}
            defaultChecked={query.favorites}
          />
        </div>
      </details>
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" variant="secondary">
          {t("applyFilters")}
        </Button>
        {filtered ? (
          <Link href={action} className="text-body link-action">
            {t("clearFilters")}
          </Link>
        ) : null}
      </div>
    </form>
  );
}
