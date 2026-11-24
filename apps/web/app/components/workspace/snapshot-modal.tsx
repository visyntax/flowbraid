import { useId, useState } from "react";
import { useTranslation } from "react-i18next";
import { DOCUMENT_NAME_MAX_LENGTH } from "./document-form";
import { FormDialog } from "./form-dialog";
import styles from "./form-dialog.module.css";
import { optionalText } from "./node-form";
import type { StoredSnapshot } from "./snapshot-store";
import { useTimeFormat } from "./snapshot-views";

/**
 * The snapshot dialog: takes a snapshot of the shown document as it is now, or renames one. Its one
 * field is the name, which may stay empty: the time the snapshot was taken then shows in its place,
 * and the field shows that time as its placeholder. The name takes at most as many characters as a
 * document's. `onSave` gets the name trimmed, or undefined for none, and says whether storage took
 * it; the dialog then closes, or stays open and says why.
 */
export function SnapshotModal({
  snapshot,
  onSave,
  onClose,
}: {
  /** The snapshot to rename; without it the dialog takes a new one. */
  snapshot?: StoredSnapshot | undefined;
  onSave: (label: string | undefined) => boolean;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const formatTime = useTimeFormat();
  const id = useId();
  const [name, setName] = useState(snapshot?.label ?? "");
  const [failed, setFailed] = useState(false);
  // A new snapshot is taken when the dialog saves; the minute it opened stands in for that time.
  const [time] = useState(() => snapshot?.createdAt ?? Date.now());
  return (
    <FormDialog
      title={snapshot ? t("renameSnapshot") : t("takeSnapshot")}
      submitLabel={snapshot ? t("save") : t("takeSnapshotSubmit")}
      onClose={onClose}
      failure={
        failed ? (snapshot ? t("renameSnapshotFailed") : t("takeSnapshotFailed")) : undefined
      }
      dirty={name !== (snapshot?.label ?? "")}
      onSubmit={(close) => {
        if (onSave(optionalText(name))) close();
        else setFailed(true);
      }}
    >
      <div className={styles.field}>
        <label htmlFor={`${id}-name`} className={styles.label}>
          {t("fieldName")}
        </label>
        <input
          id={`${id}-name`}
          className={styles.input}
          maxLength={DOCUMENT_NAME_MAX_LENGTH}
          value={name}
          placeholder={formatTime(time)}
          aria-describedby={`${id}-hint`}
          onChange={(event) => setName(event.target.value)}
        />
        <p id={`${id}-hint`} className={styles.hint}>
          {t("snapshotNameHint")}
        </p>
      </div>
    </FormDialog>
  );
}
