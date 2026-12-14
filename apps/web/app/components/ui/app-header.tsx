import { useTranslation } from "react-i18next";
import { Link, useLocation } from "react-router";
import { keepsHash, localeFromPathname, pageIdFromPathname, pathFor } from "../../routing/manifest";
import selectable from "../../styles/selectable.module.css";
import styles from "./app-header.module.css";
import { LanguageSwitch } from "./language-switch";
import { Wordmark } from "./wordmark";

/** Pages linked from the header, in order. Each one's label key is its page id. */
const headerPages = ["workspace", "samples", "guide"] as const;

const REPOSITORY_URL = "https://github.com/visyntax/flowbraid";

/**
 * Wordmark, the links to the workspace, the samples, the guide and the GitHub repository, and the
 * language switch: the same bar on every page. The wordmark links home; on home it is marked as the
 * current page. The repository opens in a new tab. Where the address after "#" is the page's state,
 * changing the language keeps it.
 */
export function AppHeader() {
  const { t } = useTranslation();
  const { pathname } = useLocation();
  const locale = localeFromPathname(pathname);
  const pageId = pageIdFromPathname(pathname);
  const repositoryLabel = `${t("githubRepository")} ${t("opensInNewTab")}`;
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
          <a
            className={[styles["header-link"], styles["repository-link"], selectable.item].join(
              " ",
            )}
            href={REPOSITORY_URL}
            target="_blank"
            rel="noopener"
            title={repositoryLabel}
          >
            <svg viewBox="0 0 16 16" width="16" height="16" fill="currentColor" aria-hidden="true">
              <path d="M6.766 11.328c-2.063-.25-3.516-1.734-3.516-3.656 0-.781.281-1.625.75-2.188-.203-.515-.172-1.609.063-2.062.625-.078 1.468.25 1.968.703.594-.187 1.219-.281 1.985-.281.765 0 1.39.094 1.953.265.484-.437 1.344-.765 1.969-.687.218.422.25 1.515.046 2.047.5.593.766 1.39.766 2.203 0 1.922-1.453 3.375-3.547 3.64.531.344.89 1.094.89 1.954v1.625c0 .468.391.734.86.547C13.781 14.359 16 11.53 16 8.03 16 3.61 12.406 0 7.984 0 3.563 0 0 3.61 0 8.031a7.88 7.88 0 0 0 5.172 7.422c.422.156.828-.125.828-.547v-1.25c-.219.094-.5.156-.75.156-1.031 0-1.64-.562-2.078-1.609-.172-.422-.36-.672-.719-.719-.187-.015-.25-.093-.25-.187 0-.188.313-.328.625-.328.453 0 .844.281 1.25.86.313.452.64.655 1.031.655s.641-.14 1-.5c.266-.265.47-.5.657-.656" />
            </svg>
            <span className="visually-hidden">{repositoryLabel}</span>
          </a>
        </nav>
        <LanguageSwitch keepHash={keepsHash(pageId)} />
      </div>
    </header>
  );
}
