import { useTranslation } from "react-i18next";
import { Link, useLocation } from "react-router";
import { keepsHash, localeFromPathname, pageIdFromPathname, pathFor } from "../../routing/manifest";
import selectable from "../../styles/selectable.module.css";
import styles from "./app-header.module.css";
import { LanguageSwitch } from "./language-switch";
import { Wordmark } from "./wordmark";

/** Pages linked from the header, in order. Each one's label key is its page id. */
const headerPages = ["workspace", "samples", "guide"] as const;

/**
 * Wordmark, the links to the workspace, the samples and the guide, and the language switch: the
 * same bar on every page. The wordmark links home; on home it is marked as the current page. Where
 * the address after "#" is the page's state, changing the language keeps it.
 */
export function AppHeader() {
  const { t } = useTranslation();
  const { pathname } = useLocation();
  const locale = localeFromPathname(pathname);
  const pageId = pageIdFromPathname(pathname);
  return (
    <header className={styles["app-header"]}>
      <Link
        className={styles["app-header-brand"]}
        to={pathFor("home", locale)}
        aria-current={pageId === "home" ? "page" : undefined}
      >
        <Wordmark />
      </Link>
      <div className={styles["app-header-tools"]}>
        <nav className={styles["header-links"]} aria-label={t("primaryNavigation")}>
          {headerPages.map((page) => (
            <Link
              key={page}
              className={[styles["header-link"], selectable.item].join(" ")}
              to={pathFor(page, locale)}
              aria-current={pageId === page ? "page" : undefined}
            >
              {t(page)}
            </Link>
          ))}
        </nav>
        <LanguageSwitch keepHash={keepsHash(pageId)} />
      </div>
    </header>
  );
}
