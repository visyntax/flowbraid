import type { Locale } from "../../i18n/locales";
import { resources } from "../../i18n/resources";
import { pathFor } from "../../routing/manifest";
import styles from "./error-page.module.css";
import { Wordmark } from "./wordmark";

/** Renders without router or translation context, including inside the root error boundary. */
export function ErrorPage({ locale, kind }: { locale: Locale; kind: "not-found" | "error" }) {
  const messages = resources[locale].translation;
  return (
    <main id="main" className={styles["error-page"]} tabIndex={-1}>
      {kind === "error" ? (
        <p className={styles["error-wordmark"]}>
          <Wordmark />
        </p>
      ) : null}
      <h1>{kind === "not-found" ? messages.notFoundTitle : messages.errorTitle}</h1>
      <p>{kind === "not-found" ? messages.notFoundDescription : messages.errorDescription}</p>
      <a href={pathFor("home", locale)}>{messages.home}</a>
    </main>
  );
}
