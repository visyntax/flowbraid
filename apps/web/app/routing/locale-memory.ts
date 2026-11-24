import type { Locale } from "../i18n/locales";

const storageKey = "flowbraid-locale";

/**
 * Remembers the language picked in the language switch, so that the next document opened at an
 * address without a language opens in Korean when Korean was picked. Opening a page never changes
 * what is remembered; only picking a language does.
 */
export function rememberLocale(locale: Locale) {
  try {
    window.localStorage.setItem(storageKey, locale);
  } catch {
    // The switch still moves to the picked language when it cannot be remembered.
  }
}

/**
 * Runs in every page's <head> before the stylesheets and the app. With Korean remembered, an
 * address without a language moves to the same address under /ko; English is the default, so an
 * address under /ko always stays. The first segment decides the language, as in
 * `localeFromPathname`. `location.replace` keeps the search and the part from "#" and leaves no
 * history entry, and the browser stops reading the original document, so its app never runs.
 * Blocked storage or a refused move leaves the page in its address's language.
 */
function openRememberedLocale(key: string) {
  try {
    if (window.localStorage.getItem(key) !== "ko") return;
    const { pathname, search, hash } = window.location;
    if (pathname.split("/")[1] === "ko") return;
    window.location.replace(`/ko${pathname === "/" ? "" : pathname}${search}${hash}`);
  } catch {
    // The page stays in its address's language.
  }
}

// The serialized function must be self-contained: parameters and browser globals only.
export const rememberedLocaleScript = `(${openRememberedLocale.toString()})(${JSON.stringify(storageKey)});`;
