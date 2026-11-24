import {
  type DocumentFileFailure,
  type FlowDocument,
  formatIssuePath,
  readDocumentFile,
} from "flowbraid";
import type { TFunction } from "i18next";
import { type ReactNode, useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useTranslation } from "react-i18next";
import { issueText } from "../graph/issues";
import { Button } from "../ui/button";
import styles from "./file-import.module.css";

/** Why a picked file was not added: what its text says, or that it could not be read or saved. */
export type ImportFailure = DocumentFileFailure | { kind: "unreadable" } | { kind: "storage" };

/** How many places that break the format the dialog lists; the rest are counted. */
const shownPlaces = 3;

/** The failure as the dialog shows it: one sentence, then up to three places with their paths. */
export function describeImportFailure(
  failure: ImportFailure,
  t: TFunction,
): { summary: string; places: { path: string; text: string }[]; more: number } {
  const only = (summary: string) => ({ summary, places: [], more: 0 });
  switch (failure.kind) {
    case "not-json":
      return only(t("importFileNotJson"));
    case "not-flowbraid":
      return only(t("importFileNotFlowbraid"));
    case "unsupported-version":
      return only(
        t("importFileVersion", {
          version: failure.version,
          supported: failure.supported.join(", "),
        }),
      );
    case "unreadable":
      return only(t("importFileUnreadable"));
    case "storage":
      return only(t("importFileStorage"));
    case "invalid":
      return {
        summary: t("importFileInvalid", { count: failure.issues.length }),
        places: failure.issues.slice(0, shownPlaces).map((issue) => ({
          // A missing property's text names it, so the path stops at the object that lacks it.
          path: formatIssuePath(
            issue.code === "missing-property" ? issue.path.slice(0, -1) : issue.path,
          ),
          text: issueText(issue, t),
        })),
        more: Math.max(0, failure.issues.length - shownPlaces),
      };
  }
}

/**
 * The modal that says why a file was not added. It starts on "Close", its only button; Escape
 * closes it too, and closing returns focus to where it was when the dialog opened: the import
 * button, or the stacked layout's bar after the list drawer closed. Portaled to the end of the
 * body like the delete confirmation, so a layout switch cannot hide it.
 */
function ImportFailureDialog({
  file,
  failure,
  onClose,
}: {
  file: string;
  failure: ImportFailure;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const dialog = useRef<HTMLDialogElement>(null);
  const previous = useRef<Element | null>(null);
  const titleId = useId();
  useEffect(() => {
    const element = dialog.current;
    if (!element || element.open) return;
    previous.current = document.activeElement;
    element.showModal();
  }, []);
  const { summary, places, more } = describeImportFailure(failure, t);
  return createPortal(
    <dialog
      ref={dialog}
      className={styles.dialog}
      aria-labelledby={titleId}
      onClose={() => {
        const back = previous.current;
        onClose();
        if (back instanceof HTMLElement) back.focus();
      }}
    >
      <h2 id={titleId}>{t("importFileFailedTitle")}</h2>
      <p className={styles.file}>{file}</p>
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
      {/* A dialog form closes the dialog. */}
      <form method="dialog" className={styles.actions}>
        <Button type="submit" size="sm">
          {t("close")}
        </Button>
      </form>
    </dialog>,
    document.body,
  );
}

/**
 * Importing one JSON file as a new document. `chooseFile` opens the browser's file picker, which
 * offers JSON files; closing it without a file does nothing. The picked file is read as UTF-8 and
 * taken only when the format calls it valid, whatever its extension; `onImport` then adds it and
 * says whether storage took it. Otherwise a dialog says why. `elements` holds the hidden file input
 * and that dialog: render it once, outside the stacked layout's list drawer, which turns inert when
 * it closes.
 */
export function useFileImport(onImport: (document: FlowDocument) => boolean): {
  chooseFile: () => void;
  elements: ReactNode;
} {
  const input = useRef<HTMLInputElement>(null);
  const [failed, setFailed] = useState<{ file: string; failure: ImportFailure } | null>(null);
  // Reading the file takes a moment; the document is added with the workspace as it is then.
  const latestImport = useRef(onImport);
  useLayoutEffect(() => {
    latestImport.current = onImport;
  });

  const importFile = async (file: File) => {
    let text: string;
    try {
      text = await file.text();
    } catch {
      setFailed({ file: file.name, failure: { kind: "unreadable" } });
      return;
    }
    const result = readDocumentFile(text);
    if (result.failure) setFailed({ file: file.name, failure: result.failure });
    else if (!latestImport.current(result.document)) {
      setFailed({ file: file.name, failure: { kind: "storage" } });
    }
  };

  return {
    chooseFile: () => input.current?.click(),
    elements: (
      <>
        <input
          ref={input}
          type="file"
          accept=".json,application/json"
          hidden
          onChange={(event) => {
            const file = event.currentTarget.files?.[0];
            // Cleared, so that picking the same file again imports it again.
            event.currentTarget.value = "";
            if (file) void importFile(file);
          }}
        />
        {failed ? (
          <ImportFailureDialog
            file={failed.file}
            failure={failed.failure}
            onClose={() => setFailed(null)}
          />
        ) : null}
      </>
    ),
  };
}
