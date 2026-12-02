import { getTranslations } from "next-intl/server";
import { getHomeContext } from "@/homes/server";

/**
 * The document title for a page, such as "Instellingen · Madeora", in the interface language.
 * Every page sets its own full title: the root layout has none, so a not-found page, whose
 * metadata Next.js does not apply when a page calls notFound(), never shows a competing title.
 */
export async function pageTitle(page: string): Promise<string> {
  const t = await getTranslations("Metadata");
  return t("pageTitle", { page });
}

/**
 * The document title for a page inside one Home, "Pagina · Naam van het Huis · Madeora". Pages
 * whose own title already names the Home keep using pageTitle(); the rest use this one, so every
 * Home page names its Home the same way. Falls back to the plain title when the viewer is not a
 * member (the page itself then redirects or shows a not-found state).
 */
export async function homePageTitle(page: string, homeId: string): Promise<string> {
  const found = await getHomeContext(homeId);
  return pageTitle(found.status === "ok" ? `${page} · ${found.context.home.name}` : page);
}
