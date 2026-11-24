import { useTranslation } from "react-i18next";
import { Button } from "../ui/button";
import type { ShareNotice } from "./share-link";
import styles from "./share-link-button.module.css";

const noticeText = {
  copied: "shareLinkCopied",
  long: "shareLinkLong",
  "too-large": "shareLinkTooLarge",
  unsupported: "shareLinkUnsupported",
  failed: "copyFailed",
} as const;

/**
 * "Copy share link" in the document panel's head: a glyph only, named by its accessible name and
 * tooltip like the head's other buttons. A check replaces the link glyph while a copy's result
 * is shown.
 */
export function ShareLinkButton({
  notice,
  onCopy,
  className,
}: {
  notice: ShareNotice | null;
  onCopy: () => void;
  /** The head's button class, which draws the glyph's strokes. */
  className?: string | undefined;
}) {
  const { t } = useTranslation();
  const copied = notice === "copied" || notice === "long";
  return (
    <Button
      variant="quiet"
      size="sm"
      className={className}
      aria-label={t("copyShareLink")}
      title={t("copyShareLink")}
      onClick={onCopy}
    >
      <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
        {copied ? (
          <path d="m3.5 8.5 3 3 6-7" />
        ) : (
          <>
            <path d="M6.9 9.1a2.4 2.4 0 0 0 3.4 0l2.1-2.1a2.4 2.4 0 0 0-3.4-3.4l-.8.8" />
            <path d="M9.1 6.9a2.4 2.4 0 0 0-3.4 0L3.6 9a2.4 2.4 0 0 0 3.4 3.4l.8-.8" />
          </>
        )}
      </svg>
    </Button>
  );
}

/**
 * The copy's result as a status message at the top of the panel's body, right under the head. A
 * plain copy is only announced; a long link, a refused one and a refused copy are shown as a line
 * too. The region stays in the page while empty, so that screen readers announce what it gets.
 */
export function ShareNoticeLine({ notice }: { notice: ShareNotice | null }) {
  const { t } = useTranslation();
  const shown = notice !== null && notice !== "copied";
  return (
    <p className={shown ? styles.line : "visually-hidden"} role="status">
      {notice ? t(noticeText[notice]) : ""}
    </p>
  );
}
