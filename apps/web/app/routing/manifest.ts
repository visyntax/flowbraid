import { defaultLocale, type Locale, supportedLocales } from "../i18n/locales";

/**
 * Pages of the app. Each one is registered and prerendered once per locale. The share page and the
 * page that copies a shared document into the workspace read their document from the link: they
 * are neither in the header nor given hreflang links.
 */
export const pages = [
  { id: "home", segment: "", file: "routes/home.tsx" },
  { id: "workspace", segment: "app", file: "routes/workspace.tsx" },
  { id: "samples", segment: "samples", file: "routes/samples.tsx" },
  { id: "guide", segment: "guide", file: "routes/guide.tsx" },
  { id: "share", segment: "share", file: "routes/share.tsx" },
  { id: "import", segment: "app/new", file: "routes/import.tsx" },
] as const;
export type PageId = (typeof pages)[number]["id"];

export function localeFromPathname(pathname: string): Locale {
  return pathname.split("/")[1] === "ko" ? "ko" : defaultLocale;
}

/** Page registered for the pathname, ignoring the locale prefix; undefined for unknown paths. */
export function pageIdFromPathname(pathname: string): PageId | undefined {
  const segments = pathname.split("/").slice(1);
  if (localeFromPathname(pathname) !== defaultLocale) segments.shift();
  const segment = segments.filter((part) => part.length > 0).join("/");
  return pages.find((page) => page.segment === segment)?.id;
}

/**
 * Pages whose address after "#" is their state rather than a place on the page: the document on
 * the share page and on the page that copies it, the shown sample on the samples page. Changing the
 * language keeps it there, and the skip link only moves focus.
 */
export function keepsHash(pageId: PageId | undefined): boolean {
  return pageId === "share" || pageId === "import" || pageId === "samples";
}

export function pathFor(pageId: PageId, locale: Locale): string {
  const page = pages.find(({ id }) => id === pageId);
  if (!page) throw new Error(`Unknown page: ${pageId}`);
  const prefix = locale === defaultLocale ? "" : `/${locale}`;
  return `${prefix}${page.segment ? `/${page.segment}` : ""}` || "/";
}

export const localizedRoutes = pages.flatMap((page) =>
  supportedLocales.map((locale) => ({
    id: `${page.id}-${locale}`,
    path: pathFor(page.id, locale),
    file: page.file,
  })),
);

export const prerenderPaths = localizedRoutes.map(({ path }) => path);

export function alternateLinksFor(pageId: PageId) {
  return [
    ...supportedLocales.map((locale) => ({
      rel: "alternate" as const,
      hrefLang: locale,
      href: pathFor(pageId, locale),
    })),
    { rel: "alternate" as const, hrefLang: "x-default", href: pathFor(pageId, defaultLocale) },
  ];
}
