import type { FlowDocument } from "flowbraid";
import { type ReactNode, useEffect, useRef } from "react";
import { useTranslation } from "react-i18next";
import selectable from "../../styles/selectable.module.css";
import { ImportFileGlyph, NewDocumentGlyph } from "./document-glyphs";
import styles from "./document-list.module.css";
import { DocumentPeek, useDocumentPeek } from "./document-peek";
import { documentTitle } from "./document-title";
import { PlannedBadge } from "./planned-badge";

export type WorkspaceDocument = {
  id: string;
  document: FlowDocument;
  /** When the workspace saved the document first; samples have none. */
  createdAt?: number | undefined;
};

/**
 * Left panel: the documents of the page. Selecting one shows it on the canvas and in the panel.
 * The workspace adds "Import a JSON file" and "New document" at the title's right; in the stacked
 * layout the list is the drawer, so the buttons are there too. Items show their name and
 * description cut to a line each, a planned document's badge at the end of the name's line; a
 * peek beside the list shows them whole (document-peek.tsx).
 */
export function DocumentList({
  title,
  documents,
  selectedId,
  onSelect,
  selectedAction,
  focusTicket = 0,
  onImportFile,
  onCreateDocument,
}: {
  title: string;
  documents: readonly WorkspaceDocument[];
  selectedId: string;
  onSelect: (id: string) => void;
  /**
   * An action on the selected item: right below it and as wide as it, like the samples' import
   * button, or in its top-right corner, like the workspace's delete button. Its wrapper carries
   * `data-selected-action`: the stacked layout puts the action on the bar and hides this one.
   */
  selectedAction?: { content: ReactNode; placement: "below" | "corner" } | undefined;
  /** Incremented to move focus to the selected item, such as after the one before was deleted. */
  focusTicket?: number;
  /** Opens the file picker that imports a document. */
  onImportFile?: (() => void) | undefined;
  /** Opens the dialog that creates a document. */
  onCreateDocument?: (() => void) | undefined;
}) {
  const { t } = useTranslation();
  const current = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (focusTicket > 0) current.current?.focus();
  }, [focusTicket]);
  const peek = useDocumentPeek();
  const peeked = peek.anchor ? documents.find(({ id }) => id === peek.anchor?.id) : undefined;
  return (
    <nav className={styles.list} aria-labelledby="document-list-title">
      <div className={styles["title-row"]}>
        <h2 id="document-list-title" className={styles["panel-title"]}>
          {title}
        </h2>
        {onImportFile ? (
          <button
            type="button"
            className={styles["title-button"]}
            aria-label={t("importFile")}
            title={t("importFile")}
            onClick={onImportFile}
          >
            <ImportFileGlyph />
          </button>
        ) : null}
        {onCreateDocument ? (
          <button
            type="button"
            className={styles["title-button"]}
            aria-label={t("newDocument")}
            aria-haspopup="dialog"
            title={t("newDocument")}
            onClick={onCreateDocument}
          >
            <NewDocumentGlyph />
          </button>
        ) : null}
      </div>
      <ul className={styles["document-list"]}>
        {documents.map(({ id, document }) => {
          const action = id === selectedId ? selectedAction : undefined;
          return (
            <li
              key={id}
              className={
                !action
                  ? undefined
                  : action.placement === "below"
                    ? styles["with-action"]
                    : styles["with-corner"]
              }
            >
              <button
                ref={id === selectedId ? current : undefined}
                type="button"
                className={[styles["document-item"], selectable.item].join(" ")}
                aria-current={id === selectedId ? "true" : undefined}
                {...peek.itemHandlers(id)}
                onClick={() => {
                  peek.close();
                  onSelect(id);
                }}
              >
                <span className={styles["document-item-title"]}>
                  <span className={styles["document-item-name"]}>
                    {documentTitle(document.name, t("untitledDocument"))}
                  </span>
                  <PlannedBadge doc={document} />
                </span>
                {document.description ? (
                  <span className={styles["document-item-description"]}>
                    {document.description}
                  </span>
                ) : null}
              </button>
              {action ? (
                <div
                  className={action.placement === "corner" ? styles["corner-action"] : undefined}
                  data-selected-action=""
                >
                  {action.content}
                </div>
              ) : null}
            </li>
          );
        })}
      </ul>
      {peek.anchor && peeked ? (
        <DocumentPeek item={peek.anchor.item} doc={peeked.document} createdAt={peeked.createdAt} />
      ) : null}
    </nav>
  );
}
