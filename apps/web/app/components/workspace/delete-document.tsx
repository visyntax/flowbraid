import { useId, useRef } from "react";
import { createPortal } from "react-dom";
import { useTranslation } from "react-i18next";
import { Button } from "../ui/button";
import styles from "./delete-document.module.css";

/**
 * The trash button on the selected document and the confirmation it opens. Deleting a document
 * is outside its undo history, so it asks first, and says how many of its snapshots go with it.
 * The workspace renders one in the list and one on the stacked layout's bar.
 */
export function DeleteDocument({
  name,
  snapshots = 0,
  onDelete,
}: {
  name: string;
  /** How many snapshots the document has; deleting it deletes them too. */
  snapshots?: number;
  onDelete: () => void;
}) {
  const { t } = useTranslation();
  return (
    <DeleteButton
      label={t("deleteDocument")}
      title={t("deleteDocumentTitle")}
      message={
        snapshots > 0
          ? t("deleteDocumentWithSnapshots", { name, count: snapshots })
          : t("deleteDocumentMessage", { name })
      }
      onDelete={onDelete}
    />
  );
}

/**
 * A trash button and the confirmation it opens, for what cannot be brought back once deleted: a
 * document, or one of its snapshots. The dialog is modal and starts on "Cancel"; Escape cancels,
 * and closing without deleting returns focus to the button. Several can be on the page at once,
 * so the dialog's title id is generated.
 *
 * The dialog is portaled to the end of the body. When the layout switches while it is open, the
 * button's side is hidden (display: none, or the closed list drawer's inert), and a dialog left
 * there would stay modal but unseen and block the page. The workspace shows documents only after
 * reading storage on the client, so this never renders on the server.
 */
export function DeleteButton({
  label,
  title,
  message,
  describedBy,
  onDelete,
}: {
  /** The button's name and tooltip. */
  label: string;
  /** The dialog's question. */
  title: string;
  /** What deleting removes, under the question. */
  message: string;
  /** What the button deletes, when its name alone does not say: the id of an element naming it. */
  describedBy?: string | undefined;
  onDelete: () => void;
}) {
  const button = useRef<HTMLButtonElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const { t } = useTranslation();
  return (
    <>
      <button
        ref={button}
        type="button"
        className={styles.button}
        aria-label={label}
        aria-describedby={describedBy}
        aria-haspopup="dialog"
        title={label}
        onClick={() => {
          if (dialog.current) dialog.current.returnValue = "";
          dialog.current?.showModal();
        }}
      >
        <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true" className={styles.glyph}>
          <path d="M2.5 4.5h11" />
          <path d="M6 4.5V3h4v1.5" />
          <path d="m4 4.5.7 9h6.6l.7-9" />
          <path d="M6.75 7v4M9.25 7v4" />
        </svg>
      </button>
      {createPortal(
        <dialog
          ref={dialog}
          className={styles.dialog}
          aria-labelledby={titleId}
          onClose={(event) => {
            if (event.currentTarget.returnValue === "delete") onDelete();
            // A button the layout has hidden since cannot take focus; it then stays on the body.
            else button.current?.focus();
          }}
        >
          <h2 id={titleId}>{title}</h2>
          <p>{message}</p>
          {/* A dialog form closes the dialog with the pressed button's value. */}
          <form method="dialog" className={styles.actions}>
            <Button type="submit" variant="secondary" size="sm" value="cancel">
              {t("cancel")}
            </Button>
            <Button type="submit" size="sm" value="delete">
              {t("deleteConfirm")}
            </Button>
          </form>
        </dialog>,
        document.body,
      )}
    </>
  );
}
