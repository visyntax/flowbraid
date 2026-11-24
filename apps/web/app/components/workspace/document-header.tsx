import type { FlowDocument } from "flowbraid";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "../ui/button";
import styles from "./document-summary.module.css";
import { documentTitle } from "./document-title";
import detailStyles from "./element-detail.module.css";
import { LinksSection, MetadataSection, NotesSection } from "./element-extras";
import panelStyles from "./panel.module.css";
import { PlannedBadge } from "./planned-badge";
import { snapshotsButtonId } from "./snapshot-views";

/**
 * The panel's head while it shows the document: what the document is, with the document's buttons
 * at its right. In the workspace "Snapshots" opens the panel's snapshots view, "Copy share link"
 * copies the address of the share page with the document in it, "Export" downloads the document as
 * a JSON file, and in edit mode "Edit" after them opens the document modal for the document's own
 * fields. Like every button at the right of a panel head they show their glyphs only, named by
 * their accessible names and tooltips: with their names, the four of edit mode do not fit beside
 * the head's title in English.
 */
export function DocumentPanelHead({
  eyebrow,
  onSnapshots,
  share,
  onExport,
  onEdit,
}: {
  eyebrow: string;
  onSnapshots?: (() => void) | undefined;
  /** The workspace's "Copy share link", which shows its own result. */
  share?: ReactNode;
  onExport?: (() => void) | undefined;
  onEdit?: (() => void) | undefined;
}) {
  const { t } = useTranslation();
  return (
    <>
      <p className={panelStyles["panel-head-title"]}>{eyebrow}</p>
      {onSnapshots || share || onExport || onEdit ? (
        <div className={panelStyles["head-actions"]}>
          {onSnapshots ? (
            <Button
              id={snapshotsButtonId}
              variant="quiet"
              size="sm"
              className={panelStyles["head-action"]}
              aria-label={t("snapshots")}
              title={t("snapshots")}
              onClick={onSnapshots}
            >
              <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
                <path d="M2.75 8a5.25 5.25 0 1 0 1.54-3.71" />
                <path d="M2.5 2.75v2.5H5" />
                <path d="M8 5.25V8l1.75 1.25" />
              </svg>
            </Button>
          ) : null}
          {share}
          {onExport ? (
            <Button
              variant="quiet"
              size="sm"
              className={panelStyles["head-action"]}
              aria-label={t("exportFileTitle")}
              title={t("exportFileTitle")}
              onClick={onExport}
            >
              <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
                <path d="M2.5 10v2.25a1.25 1.25 0 0 0 1.25 1.25h8.5a1.25 1.25 0 0 0 1.25-1.25V10" />
                <path d="M8 2.5v8M5 7.5l3 3 3-3" />
              </svg>
            </Button>
          ) : null}
          {onEdit ? (
            <Button
              variant="quiet"
              size="sm"
              className={panelStyles["head-action"]}
              aria-label={t("editDocumentInfo")}
              aria-haspopup="dialog"
              title={t("editDocumentInfo")}
              onClick={onEdit}
            >
              <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
                <path d="M10.9 2.6a1.5 1.5 0 0 1 2.1 2.1L5.6 12.1l-3 .9.9-3z" />
                <path d="M9.6 3.9l2.1 2.1" />
              </svg>
            </Button>
          ) : null}
        </div>
      ) : null}
    </>
  );
}

/**
 * Document title, the environment and the point in time it describes, and the description, shown in
 * the authored language. The environment and the point in time follow the title as an element's
 * kind and id do: they say what the document is. The title is a level-2 heading: the workspace's
 * page heading carries the same name outside the panel.
 */
export function DocumentHeader({ doc }: { doc: FlowDocument }) {
  const { t } = useTranslation();
  return (
    <header className={styles["document-header"]}>
      <h2>{documentTitle(doc.name, t("untitledDocument"))}</h2>
      <DocumentFacts doc={doc} />
      {doc.description ? <p className={styles["document-description"]}>{doc.description}</p> : null}
    </header>
  );
}

/**
 * What the document is, under the title: a planned document's badge, then the environment and the
 * point in time it describes as a definition list, on one line where they fit; nothing when the
 * document is applied and names neither.
 */
function DocumentFacts({ doc }: { doc: FlowDocument }) {
  const { t } = useTranslation();
  const facts = [
    { key: "environment", label: t("environment"), value: doc.environment },
    { key: "asOf", label: t("asOf"), value: doc.asOf },
  ].filter((fact) => fact.value);
  const planned = doc.status === "planned";
  if (facts.length === 0 && !planned) return null;
  return (
    <div className={styles["document-facts"]}>
      <PlannedBadge doc={doc} />
      {facts.length > 0 ? (
        <dl aria-label={t("documentInfo")}>
          {facts.map((fact) => (
            <div key={fact.key}>
              <dt>{fact.label}</dt>
              <dd>{fact.value}</dd>
            </div>
          ))}
        </dl>
      ) : null}
    </div>
  );
}

/**
 * What the document records about itself under its header: its notes, links and metadata, as an
 * element's details show theirs. Empty parts are left out.
 */
export function DocumentBody({ doc }: { doc: FlowDocument }) {
  return (
    <div className={detailStyles["element-body"]}>
      <NotesSection notes={doc.notes} />
      <LinksSection links={doc.links} />
      <MetadataSection metadata={doc.metadata} />
    </div>
  );
}
