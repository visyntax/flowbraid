import { validateDocument } from "flowbraid";
import { useCallback, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { type MetaFunction, useLocation, useNavigate } from "react-router";
import { CanvasProvider } from "../components/graph/canvas-selection";
import { GraphCanvas } from "../components/graph/graph-canvas";
import { Button } from "../components/ui/button";
import { useHydrated } from "../components/ui/use-hydrated";
import { DocumentList, type WorkspaceDocument } from "../components/workspace/document-list";
import { DocumentPanel } from "../components/workspace/document-panel";
import { importDocument, openDocumentStorage } from "../components/workspace/document-store";
import { documentTitle } from "../components/workspace/document-title";
import { ModeDock, useCanvasShown, useDragLock } from "../components/workspace/mode-dock";
import { PlannedBadge } from "../components/workspace/planned-badge";
import { addressedSample, publicSamples } from "../components/workspace/samples";
import { WorkspaceFrame } from "../components/workspace/workspace-frame";
import { resources } from "../i18n/resources";
import { alternateLinksFor, localeFromPathname, pathFor } from "../routing/manifest";
import { peekKeyboardFocusExample, peekLabelGroupsExample } from "../samples/peek-review";
import styles from "./samples.module.css";

/**
 * The samples, read-only. The two documents for checking peek placement follow the public ones on
 * the development server only, never in the build.
 */
const samples: readonly [WorkspaceDocument, ...WorkspaceDocument[]] = [
  ...publicSamples,
  ...(import.meta.env.DEV
    ? [
        { id: "peek-label-groups", document: peekLabelGroupsExample },
        { id: "peek-keyboard-focus", document: peekKeyboardFocusExample },
      ]
    : []),
];

// Outside edit mode the canvas neither edits nor deletes.
const readOnly = () => {};

export const meta: MetaFunction = ({ location }) => {
  const messages = resources[localeFromPathname(location.pathname)].translation;
  return [
    { title: `${messages.samples} — Flowbraid` },
    { name: "description", content: messages.samplesDescription },
  ];
};
export const links = () => alternateLinksFor("samples");

/**
 * The address after "#" names the shown sample, and an unknown or missing one shows the first.
 * Choosing a sample replaces the address without a history entry, so reloading, copying the address
 * and switching the language keep the sample, and Back leaves the page. The prerendered page shows
 * the first sample: a page loaded with another sample's id shows that one once it has hydrated.
 */
export default function Samples() {
  const { t } = useTranslation();
  const { pathname, hash } = useLocation();
  const navigate = useNavigate();
  const hydrated = useHydrated();
  const selected = addressedSample(samples, hydrated ? hash : "");
  // The failure belongs to the sample it happened to, until another sample is chosen.
  const [importFailedFor, setImportFailedFor] = useState<string | null>(null);
  const importFailed = importFailedFor === selected.id;
  const selectSample = useCallback(
    (id: string) => {
      setImportFailedFor(null);
      navigate({ hash: `#${id}` }, { replace: true });
    },
    [navigate],
  );
  const [open, setOpen] = useState(false);
  const [focusTicket, setFocusTicket] = useState(0);
  const doc = selected.document;
  // A copy of the sample becomes a new document of the workspace, which then opens it.
  const importSample = () => {
    const storage = openDocumentStorage();
    if (!storage || !importDocument(storage, doc)) {
      setImportFailedFor(selected.id);
      return;
    }
    navigate(pathFor("workspace", localeFromPathname(pathname)));
  };
  // Shared with the workspace: the same setting in this browser.
  const [dragLocked, setDragLocked] = useDragLock();
  const [moved, setMoved] = useState(false);
  const [restoreTicket, setRestoreTicket] = useState(0);
  const restoreLayout = useCallback(() => setRestoreTicket((ticket) => ticket + 1), []);
  const canvasBox = useRef<HTMLDivElement>(null);
  const canvasShown = useCanvasShown(canvasBox);
  const graphRegion = useRef<HTMLElement>(null);
  const issues = useMemo(() => validateDocument(doc).issues, [doc]);
  const openDetail = useCallback(() => {
    setOpen(true);
    setFocusTicket((ticket) => ticket + 1);
  }, []);
  const name = documentTitle(doc.name, t("untitledDocument"));
  // Under the selected list item in two columns, on the bar when stacked.
  const importAction = (
    <div className={styles.import}>
      <Button size="sm" className={styles["import-button"]} onClick={importSample}>
        {t("copyToWorkspace")}
      </Button>
      {importFailed ? (
        <p className={styles["import-failed"]} role="alert">
          {t("importFailed")}
        </p>
      ) : null}
    </div>
  );

  return (
    <WorkspaceFrame
      heading={name}
      list={
        <DocumentList
          title={t("samples")}
          documents={samples}
          selectedId={selected.id}
          onSelect={selectSample}
          selectedAction={{ placement: "below", content: importAction }}
        />
      }
      bar={{
        title: t("samples"),
        current: {
          name,
          badge: <PlannedBadge doc={doc} />,
          description: doc.description,
          count: t("sampleCount", { count: samples.length }),
          action: importAction,
        },
      }}
      canvasRef={canvasBox}
    >
      {/* One React Flow store per sample, as in the workspace. */}
      <CanvasProvider key={selected.id} boundaries={doc.boundaries} clusters={doc.clusters}>
        <GraphCanvas
          doc={doc}
          issues={issues}
          onOpenDetail={openDetail}
          editing={false}
          dragLocked={dragLocked}
          restoreTicket={restoreTicket}
          onMovedChange={setMoved}
          onChange={readOnly}
          onDeleted={readOnly}
          regionRef={graphRegion}
        />
        {canvasShown ? (
          <ModeDock
            drawerOpen={open}
            dragLocked={dragLocked}
            onDragLockedChange={setDragLocked}
            canRestore={moved}
            onRestore={restoreLayout}
          />
        ) : null}
        <DocumentPanel
          doc={doc}
          issues={issues}
          open={open}
          onOpenChange={setOpen}
          focusTicket={focusTicket}
          documentEyebrow={t("exampleDocument")}
        />
      </CanvasProvider>
    </WorkspaceFrame>
  );
}
