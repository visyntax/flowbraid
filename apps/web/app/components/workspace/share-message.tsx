import type { DocumentLinkFailure } from "flowbraid";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { describeImportFailure, type ImportFailure } from "./file-import";
import styles from "./share-message.module.css";

/** Why a link gave no document, or why the document it gave could not be saved. */
export type ShareFailure = DocumentLinkFailure | ImportFailure;

/**
 * The link's own failures, and a link that holds no JSON, which the file import's sentence would
 * call a file. A broken link or one that is not JSON was most likely cut off or changed on the
 * way, so those two also ask for the whole link.
 */
const linkText = {
  broken: { text: "shareLinkBroken", hint: true },
  "too-long": { text: "shareLinkTooLong", hint: false },
  "too-large": { text: "shareLinkTooLargeToRead", hint: false },
  "unsupported-browser": { text: "shareLinkUnsupportedBrowser", hint: false },
  "not-json": { text: "shareLinkNotJson", hint: true },
} as const;

/** What the page is doing with the link while it reads it. The static page shows it only to
    scripts, which alone read the link. */
export function ShareStatus({ children }: { children: ReactNode }) {
  return (
    <p className={styles.status} role="status">
      {children}
    </p>
  );
}

/** What the static page says without scripts: the document after "#" is read by scripts only. */
export function ShareScriptMessage() {
  const { t } = useTranslation();
  return (
    <section className={styles["script-message"]} aria-labelledby="share-script-title">
      <h2 id="share-script-title">{t("shareScriptRequiredTitle")}</h2>
      <p>{t("shareScriptRequired")}</p>
    </section>
  );
}

/** Why the link gave no document: the link's own failures, then the file import's sentences. */
export function ShareFailureMessage({
  title,
  failure,
  children,
}: {
  title: string;
  failure: ShareFailure;
  /** The page's ways on, such as a link to the workspace. */
  children?: ReactNode;
}) {
  const { t } = useTranslation();
  switch (failure.kind) {
    case "broken":
    case "too-long":
    case "too-large":
    case "unsupported-browser":
    case "not-json": {
      const { text, hint } = linkText[failure.kind];
      return (
        <ShareMessage title={title} summary={t(text)} hint={hint}>
          {children}
        </ShareMessage>
      );
    }
  }
  const described = describeImportFailure(failure, t);
  return (
    <ShareMessage
      title={title}
      summary={described.summary}
      places={described.places}
      more={described.more}
    >
      {children}
    </ShareMessage>
  );
}

/** A message where the document would be: a title, a sentence, the places a document breaks the
    format and how many more, the ask to open the whole link when the link itself looks cut off,
    and the page's ways on. */
export function ShareMessage({
  title,
  summary,
  places = [],
  more = 0,
  hint = false,
  children,
}: {
  title: string;
  summary: string;
  places?: { path: string; text: string }[];
  more?: number;
  hint?: boolean;
  children?: ReactNode;
}) {
  const { t } = useTranslation();
  return (
    <section className={styles.message} aria-labelledby="share-message-title">
      <h2 id="share-message-title">{title}</h2>
      <p>{summary}</p>
      {places.length > 0 ? (
        <ul className={styles.places}>
          {places.map((place) => (
            <li key={`${place.path} ${place.text}`}>
              <code>{place.path}</code> {place.text}
            </li>
          ))}
        </ul>
      ) : null}
      {more > 0 ? <p className={styles.more}>{t("importFileMore", { count: more })}</p> : null}
      {hint ? <p className={styles.hint}>{t("shareLinkHint")}</p> : null}
      {children ? <div className={styles.actions}>{children}</div> : null}
    </section>
  );
}
