import { useTranslation } from "react-i18next";
import { Link, type MetaFunction, useLocation } from "react-router";
import { DocumentThumbnail } from "../components/graph/document-thumbnail";
import { CanvasFigure } from "../components/home/canvas-figure";
import { LinkButton } from "../components/ui/button";
import { documentTitle } from "../components/workspace/document-title";
import { PlannedBadge } from "../components/workspace/planned-badge";
import { publicSamples } from "../components/workspace/samples";
import { resources } from "../i18n/resources";
import { alternateLinksFor, localeFromPathname, pathFor } from "../routing/manifest";
import column from "../styles/page-column.module.css";
import styles from "./home.module.css";

export const meta: MetaFunction = ({ location }) => {
  const messages = resources[localeFromPathname(location.pathname)].translation;
  return [{ title: "Flowbraid" }, { name: "description", content: messages.metaDescription }];
};
export const links = () => alternateLinksFor("home");

/**
 * Home: what Flowbraid records, the ways into the workspace and the samples, a small canvas that
 * shows a flow, and the samples as cards that open each one on the samples page. The workspace
 * link is the largest, since frequent visitors only pass through here on their way to it. Links to
 * the guide and to writing documents with an AI close the page.
 */
export default function Home() {
  const { t } = useTranslation();
  const { pathname } = useLocation();
  const locale = localeFromPathname(pathname);
  const guide = pathFor("guide", locale);
  const samplesPage = pathFor("samples", locale);
  return (
    <main id="main" className={column.column} tabIndex={-1}>
      <div className={styles["home-hero"]}>
        <h1>{t("homeHeading")}</h1>
        <p className={styles["home-lead"]}>{t("homeLead")}</p>
        <div className={styles["home-actions"]}>
          <LinkButton size="lg" to={pathFor("workspace", locale)}>
            {t("openWorkspace")}
            <span className={styles["home-arrow"]} aria-hidden="true">
              →
            </span>
          </LinkButton>
          <LinkButton variant="secondary" to={samplesPage}>
            {t("browseSamples")}
          </LinkButton>
        </div>
        <p className={styles["home-note"]}>{t("homeNoSignUp")}</p>
        <p className={styles["home-size-note"]}>{t("homeSupportedSize")}</p>
      </div>
      <CanvasFigure />
      <section className={styles["home-samples"]}>
        <h2>{t("samples")}</h2>
        <p className={styles["home-samples-intro"]}>{t("homeSamplesIntro")}</p>
        <ul className={styles["home-sample-grid"]}>
          {publicSamples.map(({ id, document }) => (
            <li key={id}>
              <Link className={styles["home-sample"]} to={`${samplesPage}#${id}`}>
                <span className={styles["home-sample-thumbnail"]}>
                  <DocumentThumbnail doc={document} />
                </span>
                <span className={styles["home-sample-body"]}>
                  <span className={styles["home-sample-name"]}>
                    {documentTitle(document.name, t("untitledDocument"))}
                  </span>
                  <span className={styles["home-sample-counts"]}>
                    {t("nodeCount", { count: document.nodes.length })} ·{" "}
                    {t("relationshipCount", { count: document.edges.length })}
                    <PlannedBadge doc={document} />
                  </span>
                </span>
              </Link>
            </li>
          ))}
          <li>
            <Link
              className={[styles["home-sample"], styles["home-sample-page"]].join(" ")}
              to={samplesPage}
            >
              <strong className={styles["home-sample-page-title"]}>
                {t("homeSamplesPage")}
                <span aria-hidden="true">&nbsp;→</span>
              </strong>
              <span className={styles["home-sample-page-hint"]}>{t("homeSamplesPageHint")}</span>
            </Link>
          </li>
        </ul>
      </section>
      <ul className={styles["home-more"]}>
        <li>
          <Link className={styles["home-more-link"]} to={guide}>
            <strong className={styles["home-more-title"]}>
              {t("readGuide")}
              <span aria-hidden="true">&nbsp;→</span>
            </strong>
            <span className={styles["home-more-hint"]}>{t("homeGuideHint")}</span>
          </Link>
        </li>
        <li>
          <Link className={styles["home-more-link"]} to={`${guide}#ai`}>
            <strong className={styles["home-more-title"]}>
              {t("homeAi")}
              <span aria-hidden="true">&nbsp;→</span>
            </strong>
            <span className={styles["home-more-hint"]}>{t("homeAiHint")}</span>
          </Link>
        </li>
      </ul>
    </main>
  );
}
