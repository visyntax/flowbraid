import { useTranslation } from "react-i18next";
import { Link, useLocation } from "react-router";
import { supportedLocales } from "../../i18n/locales";
import { rememberLocale } from "../../routing/locale-memory";
import { localeFromPathname, pageIdFromPathname, pathFor } from "../../routing/manifest";

import selectable from "../../styles/selectable.module.css";
import styles from "./app-header.module.css";
import { useHydrated } from "./use-hydrated";

/**
 * Links to the current page in each language. Unknown paths fall back to the home page. With
 * `keepHash`, on the pages whose address after "#" is their state (`keepsHash` in
 * routing/manifest.ts), the links keep the address's part from "#" once the page has hydrated.
 * Following a link, also with a modifier key or the middle button, remembers its language for
 * later visits. In the header a rule sets the switch apart from the page links; `divided={false}`
 * drops it where nothing comes before the switch.
 */
export function LanguageSwitch({
  keepHash = false,
  divided = true,
}: {
  keepHash?: boolean;
  divided?: boolean;
}) {
  const { t } = useTranslation();
  const { pathname, hash } = useLocation();
  const currentLocale = localeFromPathname(pathname);
  const pageId = pageIdFromPathname(pathname) ?? "home";
  const hydrated = useHydrated();
  return (
    <nav
      className={[
        styles["header-links"],
        styles["language-switch"],
        divided ? "" : styles.undivided,
      ]
        .filter(Boolean)
        .join(" ")}
      aria-label={t("languageNavigation")}
    >
      {supportedLocales.map((locale) => (
        <Link
          key={locale}
          className={[styles["header-link"], selectable.item].join(" ")}
          to={{ pathname: pathFor(pageId, locale), hash: keepHash && hydrated ? hash : "" }}
          lang={locale}
          hrefLang={locale}
          aria-current={currentLocale === locale ? "page" : undefined}
          onClick={() => rememberLocale(locale)}
          onAuxClick={(event) => {
            if (event.button === 1) rememberLocale(locale);
          }}
        >
          {locale === "en" ? "English" : "한국어"}
        </Link>
      ))}
    </nav>
  );
}
