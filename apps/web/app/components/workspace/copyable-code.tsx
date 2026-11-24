import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { CodeBlock } from "../ui/code-block";
import styles from "./copyable-code.module.css";

type CopyResult = "copied" | "failed";

/**
 * A clipboard copy's glyph: two sheets, or a check while a copy's result shows. The code view's
 * "Copy the JSON" and the code modal's "Copy rules for AI" draw it; their buttons stroke it.
 */
export function ClipboardGlyph({ copied }: { copied: boolean }) {
  return (
    <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
      {copied ? (
        <path d="m3.5 8.5 3 3 6-7" />
      ) : (
        <>
          <rect x="5.5" y="5.5" width="8" height="8" rx="1.25" />
          <path d="M10.5 5.5V3.75a1.25 1.25 0 0 0-1.25-1.25h-5.5A1.25 1.25 0 0 0 2.5 3.75v5.5a1.25 1.25 0 0 0 1.25 1.25H5.5" />
        </>
      )}
    </svg>
  );
}

/**
 * The code view's JSON with a "Copy the JSON" button in the block's top-right corner. The button
 * sits outside the scrolling block, so it stays in the corner while the code scrolls sideways. It
 * copies the code with a final newline, as the exported file has. For two seconds after, a check
 * replaces its glyph, or, when the browser refuses (outside a secure context, or without
 * permission), a bubble at its left says so; a status message announces either.
 */
export function CopyableCode({ code }: { code: string }) {
  const { t } = useTranslation();
  // The ticket restarts the two seconds when the button is pressed again.
  const [shown, setShown] = useState<{ result: CopyResult; ticket: number } | null>(null);
  useEffect(() => {
    if (!shown) return;
    const timer = setTimeout(() => setShown(null), 2000);
    return () => clearTimeout(timer);
  }, [shown]);
  const copy = async () => {
    let result: CopyResult;
    try {
      await navigator.clipboard.writeText(`${code}\n`);
      result = "copied";
    } catch {
      result = "failed";
    }
    setShown((current) => ({ result, ticket: (current?.ticket ?? 0) + 1 }));
  };
  const message =
    shown?.result === "copied" ? t("copied") : shown?.result === "failed" ? t("copyFailed") : "";
  return (
    <div className={styles["code-box"]}>
      <CodeBlock>{code}</CodeBlock>
      <div className={styles.corner}>
        {shown?.result === "failed" ? (
          <span className={styles.failed} aria-hidden="true">
            {message}
          </span>
        ) : null}
        <button
          type="button"
          className={styles.copy}
          aria-label={t("copyJson")}
          title={t("copyJson")}
          onClick={copy}
        >
          <ClipboardGlyph copied={shown?.result === "copied"} />
        </button>
      </div>
      <span className="visually-hidden" role="status">
        {message}
      </span>
    </div>
  );
}
