import type { Ref } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "../ui/button";
import { CopyableCode } from "./copyable-code";
import styles from "./element-detail.module.css";
import panelStyles from "./panel.module.css";

/**
 * The panel's code view: the document or element the info view shows, as JSON. The "View code"
 * button at the end of the info view opens it and the back button in its head returns there. In
 * edit mode the document's code view has "Edit" at the head's right, a pencil only like the other
 * heads' buttons, which opens the code modal. The top of its body looks like an element's, and its
 * heading takes focus when the view opens. A button in the code's corner copies it.
 */
export function CodeView({
  eyebrow,
  title,
  note,
  code,
  titleRef,
  onBack,
  onEdit,
}: {
  eyebrow: string;
  title: string;
  note: string;
  code: string;
  titleRef: Ref<HTMLHeadingElement>;
  onBack: () => void;
  /** Edit mode, the document's code: opens the code modal. */
  onEdit?: (() => void) | undefined;
}) {
  const { t } = useTranslation();
  return (
    <>
      <div className={panelStyles["panel-head"]}>
        <Button variant="quiet" size="sm" className={panelStyles["panel-back"]} onClick={onBack}>
          <span aria-hidden="true">←</span>
          {t("backToInfo")}
        </Button>
        {onEdit ? (
          <div className={panelStyles["head-actions"]}>
            <Button
              variant="quiet"
              size="sm"
              className={panelStyles["head-action"]}
              aria-label={t("editDocumentCode")}
              aria-haspopup="dialog"
              title={t("editDocumentCode")}
              onClick={onEdit}
            >
              <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
                <path d="M10.9 2.6a1.5 1.5 0 0 1 2.1 2.1L5.6 12.1l-3 .9.9-3z" />
                <path d="M9.6 3.9l2.1 2.1" />
              </svg>
            </Button>
          </div>
        ) : null}
      </div>
      <div className={panelStyles["panel-body"]} tabIndex={-1}>
        <header className={styles["element-header"]}>
          <p className={panelStyles.eyebrow}>{eyebrow}</p>
          <h2 ref={titleRef} tabIndex={-1}>
            {title}
          </h2>
        </header>
        <div className={panelStyles["panel-view"]}>
          <p className={panelStyles["panel-note"]}>{note}</p>
          <CopyableCode code={code} />
        </div>
      </div>
    </>
  );
}
