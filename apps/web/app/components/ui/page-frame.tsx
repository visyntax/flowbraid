import { useRef } from "react";
import { useTranslation } from "react-i18next";
import { Outlet, useLocation } from "react-router";
import { keepsHash, pageIdFromPathname } from "../../routing/manifest";
import { AppHeader } from "./app-header";
import { FragmentLink } from "./fragment-link";
import styles from "./page-frame.module.css";
import { contentScrollRestorationScript } from "./scroll-positions";
import { useContentScroll } from "./use-content-scroll";

/**
 * The header sizes itself; the remaining viewport belongs to the scrollable page body. The share
 * page, which may sit in another site's iframe, has no site header: it draws its own bar in the
 * body, which then fills the whole viewport. Where the address after "#" is the page's state (the
 * shared document, the shown sample), the skip link only moves focus.
 */
export function PageFrame() {
  const { t } = useTranslation();
  const { pathname } = useLocation();
  const pageId = pageIdFromPathname(pathname);
  const header = pageId !== "share";
  const body = useRef<HTMLDivElement>(null);
  useContentScroll(body);
  return (
    <div className={[styles.frame, header ? "" : styles.bare].filter(Boolean).join(" ")}>
      <FragmentLink className="skip-link" target="main" keepHash={keepsHash(pageId)}>
        {t("skipToContent")}
      </FragmentLink>
      {header ? <AppHeader /> : null}
      <div ref={body} className={styles.body} data-page-scroll="" tabIndex={-1}>
        <Outlet />
      </div>
      <script
        suppressHydrationWarning
        // biome-ignore lint/security/noDangerouslySetInnerHtml: Only fixed functions and storage keys are serialized.
        dangerouslySetInnerHTML={{ __html: contentScrollRestorationScript }}
      />
    </div>
  );
}
