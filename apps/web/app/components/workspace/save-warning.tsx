import { useTranslation } from "react-i18next";
import styles from "./save-warning.module.css";

/**
 * Shown above the dock while the last change could not be saved in the browser. Inserting it
 * announces it; it goes away once a later save succeeds.
 */
export function SaveWarning() {
  const { t } = useTranslation();
  return (
    <p className={styles.warning} role="alert">
      <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true" className={styles.glyph}>
        <path d="M8 2.2 14.3 13.5H1.7z" />
        <path d="M8 6.2v3.4" />
        <circle cx="8" cy="11.6" r="0.75" fill="currentColor" stroke="none" />
      </svg>
      {t("saveFailed")}
    </p>
  );
}
