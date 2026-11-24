import { useEffect, useRef } from "react";
import { useTranslation } from "react-i18next";
import { useLocation } from "react-router";
import { localeFromPathname, pathFor } from "../../routing/manifest";
import { Button, LinkButton } from "../ui/button";
import { ImportFileGlyph, NewDocumentGlyph } from "./document-glyphs";
import styles from "./workspace-message.module.css";

const text = {
  empty: { title: "emptyWorkspaceTitle", body: "emptyWorkspace" },
  unavailable: { title: "storageUnavailableTitle", body: "storageUnavailable" },
  script: { title: "scriptRequiredTitle", body: "scriptRequired" },
} as const;

/**
 * What the canvas box shows instead of a document, with the way to the samples: no documents yet,
 * storage that cannot be used, or, in the static page without scripts, that the workspace needs
 * JavaScript. The last one stays hidden while scripts run. With no documents yet, creating a new
 * one comes first, then importing a JSON file, and the samples are the third way to start. The
 * first two show the glyphs of the list title row's buttons; in the stacked layout they are the only
 * way to them, as the empty bar cannot open the list. `focus` moves focus to its title, as when the
 * last document was just deleted.
 */
export function WorkspaceMessage({
  kind,
  focus = false,
  onCreateDocument,
  onImportFile,
}: {
  kind: keyof typeof text;
  focus?: boolean;
  /** Opens the dialog that creates a document; offered with no documents yet. */
  onCreateDocument?: (() => void) | undefined;
  /** Opens the file picker that imports a document; offered with no documents yet. */
  onImportFile?: (() => void) | undefined;
}) {
  const { t } = useTranslation();
  const { pathname } = useLocation();
  const title = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (focus) title.current?.focus();
  }, [focus]);
  const create = kind === "empty" ? onCreateDocument : undefined;
  const importFile = kind === "empty" ? onImportFile : undefined;
  return (
    <section
      className={kind === "script" ? styles["script-message"] : styles.message}
      aria-labelledby="workspace-message-title"
    >
      <h2 ref={title} id="workspace-message-title" tabIndex={-1}>
        {t(text[kind].title)}
      </h2>
      <p>{t(text[kind].body)}</p>
      <div className={styles.actions}>
        {create ? (
          <Button aria-haspopup="dialog" onClick={create}>
            <NewDocumentGlyph />
            {t("newDocument")}
          </Button>
        ) : null}
        {importFile ? (
          <Button variant="secondary" onClick={importFile}>
            <ImportFileGlyph />
            {t("importFileButton")}
          </Button>
        ) : null}
        <LinkButton
          variant={create ? "secondary" : "primary"}
          to={pathFor("samples", localeFromPathname(pathname))}
        >
          {t("browseSamples")}
        </LinkButton>
      </div>
    </section>
  );
}
