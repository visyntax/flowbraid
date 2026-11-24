import type { FlowDocument } from "flowbraid";
import { useId, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  copyDraft,
  DOCUMENT_DESCRIPTION_MAX_LENGTH,
  DOCUMENT_NAME_MAX_LENGTH,
  type DocumentDraft,
  documentDraft,
  newDocumentDraft,
} from "./document-form";
import {
  ExtrasFields,
  extrasIds,
  firstExtrasError,
  sectionsWithErrors,
  useFolds,
} from "./extras-fields";
import { extrasErrors } from "./extras-form";
import { FormDialog, useFocusRequest } from "./form-dialog";
import styles from "./form-dialog.module.css";

/**
 * What the document modal works on: the shown document's own fields, a new empty document, or a new
 * document copied from `source`, the shown document or one of its snapshots, which the modal
 * titles `title` and first names `name`.
 */
export type DocumentModalTarget =
  | { kind: "edit"; doc: FlowDocument }
  | { kind: "create" }
  | { kind: "copy"; source: FlowDocument; title: string; name: string };

/**
 * The document modal: the shown document's own fields, or a new document's. The name and the
 * description come first, then the environment and the point in time the document describes side
 * by side, whether the document is a plan not applied yet, then the notes, links and metadata in
 * sections that fold, as in the node modal. It works on a draft like the node modal. Every field is
 * optional; an empty name shows as "Untitled document". The name takes at most 80 characters and
 * the description 200; a longer one, from an imported file or a copy's name, stays as it is, and
 * the field only keeps it from growing. A link without an address, or metadata that is not a JSON
 * object of text and lists of text, keeps the draft from saving. `onSave` says whether it worked:
 * creating fails when the browser refuses to store the new document, and the dialog then stays
 * open and says so. The shown document's modal also leads to the code modal, which edits the whole
 * document as JSON: "Edit document code" at the title's right, which asks first when the draft has
 * changed, as "Cancel" does.
 */
export function DocumentModal({
  target,
  onSave,
  onClose,
  onEditCode,
}: {
  target: DocumentModalTarget;
  onSave: (draft: DocumentDraft) => boolean;
  onClose: () => void;
  /** The shown document's modal: opens the code modal once this one has closed. */
  onEditCode?: (() => void) | undefined;
}) {
  const { t } = useTranslation();
  const base = useId();
  const ids = {
    name: `${base}-name`,
    description: `${base}-description`,
    environment: `${base}-environment`,
    asOf: `${base}-as-of`,
  };
  const [draft, setDraft] = useState<DocumentDraft>(() =>
    target.kind === "edit"
      ? documentDraft(target.doc)
      : target.kind === "copy"
        ? copyDraft(target.source, target.name)
        : newDocumentDraft(),
  );
  // Notes, links and metadata fold; which of them are open stays with the modal.
  const folds = useFolds();
  const [failed, setFailed] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  // The draft as the form first showed it: once they differ, Escape and "Cancel" ask first.
  const [initial] = useState(() => JSON.stringify(draft));
  const focus = useFocusRequest();
  const errors = extrasErrors(draft);
  const update = (changes: Partial<DocumentDraft>) =>
    setDraft((current) => ({ ...current, ...changes }));
  return (
    <FormDialog
      title={
        target.kind === "edit"
          ? t("editDocumentInfo")
          : target.kind === "copy"
            ? target.title
            : t("newDocumentTitle")
      }
      submitLabel={target.kind === "edit" ? t("save") : t("createDocument")}
      onClose={onClose}
      failure={failed ? t("createFailed") : undefined}
      dirty={JSON.stringify(draft) !== initial}
      headAction={
        target.kind === "edit" && onEditCode
          ? {
              label: t("editDocumentCode"),
              glyph: (
                <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
                  <path d="M5.5 4.5 2 8l3.5 3.5M10.5 4.5 14 8l-3.5 3.5" />
                </svg>
              ),
              onSelect: onEditCode,
            }
          : undefined
      }
      onSubmit={(close) => {
        setSubmitted(true);
        // An error in a folded section opens it, so that the error can take focus.
        const error = firstExtrasError(errors, extrasIds(base));
        if (error) {
          folds.show(sectionsWithErrors(errors));
          focus(error, true);
          return;
        }
        if (onSave(draft)) close();
        else setFailed(true);
      }}
    >
      <div className={styles.field}>
        <label htmlFor={ids.name} className={styles.label}>
          {t("fieldName")}
        </label>
        <input
          id={ids.name}
          className={styles.input}
          maxLength={DOCUMENT_NAME_MAX_LENGTH}
          value={draft.name}
          placeholder={t("untitledDocument")}
          onChange={(event) => update({ name: event.target.value })}
        />
      </div>
      <div className={styles.field}>
        <label htmlFor={ids.description} className={styles.label}>
          {t("fieldDescription")}
        </label>
        <input
          id={ids.description}
          className={styles.input}
          maxLength={DOCUMENT_DESCRIPTION_MAX_LENGTH}
          value={draft.description}
          onChange={(event) => update({ description: event.target.value })}
        />
      </div>
      <div className={styles.field}>
        <div className={styles.row}>
          <div className={styles.field}>
            <label htmlFor={ids.environment} className={styles.label}>
              {t("environment")}
            </label>
            <input
              id={ids.environment}
              className={styles.input}
              value={draft.environment}
              onChange={(event) => update({ environment: event.target.value })}
            />
          </div>
          <div className={styles.field}>
            <label htmlFor={ids.asOf} className={styles.label}>
              {t("asOf")}
            </label>
            <input
              id={ids.asOf}
              className={styles.input}
              value={draft.asOf}
              onChange={(event) => update({ asOf: event.target.value })}
              aria-describedby={`${ids.asOf}-hint`}
            />
          </div>
        </div>
        <p id={`${ids.asOf}-hint`} className={styles.hint}>
          {t("asOfHint")}
        </p>
      </div>
      <label className={styles.check}>
        <input
          type="checkbox"
          checked={draft.planned}
          onChange={(event) => update({ planned: event.target.checked })}
        />
        <span className={styles["check-text"]}>
          <span>{t("plannedField")}</span>
          <span className={styles.hint}>{t("plannedHint")}</span>
        </span>
      </label>
      <ExtrasFields
        base={base}
        draft={draft}
        onChange={update}
        errors={submitted ? errors : undefined}
        focus={focus}
        folds={folds}
      />
    </FormDialog>
  );
}
