import { type FlowDocument, readDocumentLink, validateDocument } from "flowbraid";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link, type MetaFunction, useLocation } from "react-router";
import { CanvasProvider } from "../components/graph/canvas-selection";
import { GraphCanvas, MIN_CANVAS_WIDTH } from "../components/graph/graph-canvas";
import { LinkButton } from "../components/ui/button";
import { LanguageSwitch } from "../components/ui/language-switch";
import { Wordmark } from "../components/ui/wordmark";
import { DocumentPanel } from "../components/workspace/document-panel";
import { documentTitle } from "../components/workspace/document-title";
import { ModeDock, useCanvasShown, useDragLock } from "../components/workspace/mode-dock";
import { PlannedBadge } from "../components/workspace/planned-badge";
import {
  type ShareFailure,
  ShareFailureMessage,
  ShareMessage,
  ShareScriptMessage,
  ShareStatus,
} from "../components/workspace/share-message";
import { SMALL_SCREEN_CANVAS_WIDTH, WorkspaceFrame } from "../components/workspace/workspace-frame";
import { resources } from "../i18n/resources";
import { localeFromPathname, pathFor } from "../routing/manifest";
import styles from "./share.module.css";

// No hreflang links: the page shows whatever document its link carries, so it is not indexed.
// Once the link is read, the page names its document in the title.
export const meta: MetaFunction = ({ location }) => {
  const messages = resources[localeFromPathname(location.pathname)].translation;
  return [
    { title: `${messages.sharedDocument} — Flowbraid` },
    { name: "description", content: messages.shareDescription },
    { name: "robots", content: "noindex" },
  ];
};

/** What the page shows: the static page and the first render are still reading the link. */
type Shown =
  | { status: "reading" }
  | { status: "none" }
  | { status: "failed"; failure: ShareFailure }
  /** `hash` is the address's part from "#" the document was read from. */
  | { status: "ready"; doc: FlowDocument; hash: string };

// Reading never changes the document.
const readOnly = () => {};

/**
 * The workspace's own sizes (workspace-frame.module.css). A copy opened in this tab goes on to a
 * workspace of this window's size, which shows only its notice below them.
 */
const WORKSPACE_SIZE = `(width >= ${MIN_CANVAS_WIDTH}px) and (height >= 480px)`;

/** Whether the window matches the media `query`. Known only in the browser: false until then. */
function useMedia(query: string): boolean {
  const [matches, setMatches] = useState(false);
  useEffect(() => {
    const list = window.matchMedia(query);
    const update = () => setMatches(list.matches);
    update();
    list.addEventListener("change", update);
    return () => list.removeEventListener("change", update);
  }, [query]);
  return matches;
}

/**
 * The canvas's least zoom here, below the canvas's own 0.2: the first fit then holds a whole flow
 * on a phone's narrow canvas, and a pinch can always zoom out that far again.
 */
const MIN_ZOOM = 0.1;

/**
 * A document shared through a link, read-only. The document travels in the address after "#",
 * which only scripts read, so the prerendered page is a frame without a document. The page may
 * sit in another site's iframe, so a one-line bar takes the place of the site header: the
 * wordmark, the document's name with a planned document's badge and "View only", then, once the
 * document is read, "Copy to my workspace", and the language switch, which keeps the link. The
 * copy goes through the page that saves it (routes/import.tsx). In an iframe the wordmark and the
 * copy open in a new tab; in this tab the copy is there only when the window has the workspace's
 * sizes. The document is not saved: moves on the canvas and the selection last as long as the
 * page, and only the drag lock is a setting the browser remembers.
 * The page supports small screens, such as phones: its frame shows the canvas down to a small
 * graph area (workspace-frame.tsx).
 */
export default function Share() {
  const { t } = useTranslation();
  const { pathname, hash } = useLocation();
  const [shown, setShown] = useState<Shown>({ status: "reading" });
  useEffect(() => {
    let current = true;
    setShown({ status: "reading" });
    readDocumentLink(hash).then((result) => {
      if (!current) return;
      if (!result) setShown({ status: "none" });
      else if (result.document) setShown({ status: "ready", doc: result.document, hash });
      else setShown({ status: "failed", failure: result.failure });
    });
    return () => {
      current = false;
    };
  }, [hash]);

  const doc = shown.status === "ready" ? shown.doc : undefined;
  const name = doc ? documentTitle(doc.name, t("untitledDocument")) : t("sharedDocument");
  // The language switch keeps this page and its document, while the router writes the other
  // language's title from `meta`; so the title is set again after each change of path too.
  // biome-ignore lint/correctness/useExhaustiveDependencies: the router rewrites the title when the path changes.
  useEffect(() => {
    document.title = `${name} — Flowbraid`;
  }, [name, pathname]);

  // Known only in the browser: the static page and the first render are a page of their own.
  const [inFrame, setInFrame] = useState(false);
  useEffect(() => setInFrame(window.self !== window.top), []);
  // In this tab the copy goes on to a workspace of this window's size. A new tab's size is not
  // known, so in a frame the copy is always there.
  const fitsWorkspace = useMedia(WORKSPACE_SIZE);
  const copyHash = shown.status === "ready" && (inFrame || fitsWorkspace) ? shown.hash : undefined;

  return (
    <div className={styles.share}>
      <header className={styles["share-bar"]}>
        <div className={styles.lead}>
          <Link
            className={styles.brand}
            to={pathFor("home", localeFromPathname(pathname))}
            {...(inFrame ? { target: "_blank", rel: "noopener" } : {})}
          >
            <Wordmark />
            {inFrame ? <span className="visually-hidden"> {t("opensInNewTab")}</span> : null}
          </Link>
          <span className={styles.divider} aria-hidden="true" />
          <h1 className={styles.title}>{name}</h1>
          {doc ? <PlannedBadge doc={doc} /> : null}
          <span className={styles["view-only"]}>{t("viewOnly")}</span>
        </div>
        <div className={styles.tools}>
          {copyHash !== undefined ? (
            // A whole-document load, also in this tab, so that the server sees each copy.
            <LinkButton
              variant="secondary"
              size="sm"
              to={{ pathname: pathFor("import", localeFromPathname(pathname)), hash: copyHash }}
              reloadDocument
              {...(inFrame ? { target: "_blank", rel: "noopener" } : {})}
            >
              {t("copyToWorkspace")}
              {inFrame ? <span className="visually-hidden"> {t("opensInNewTab")}</span> : null}
            </LinkButton>
          ) : null}
          {/* The rule sets the switch apart from the copy link, when there is one. */}
          <LanguageSwitch keepHash divided={copyHash !== undefined} />
        </div>
      </header>
      <div className={styles.frame}>
        {doc ? (
          // A new link in the address is another document: a new canvas, fitted to it.
          <SharedCanvas key={hash} doc={doc} />
        ) : (
          <WorkspaceFrame smallScreens>
            {shown.status === "reading" ? (
              <ShareStatus>{t("shareLoading")}</ShareStatus>
            ) : shown.status === "none" ? (
              <ShareMessage title={t("shareNoLinkTitle")} summary={t("shareNoLink")} />
            ) : shown.status === "failed" ? (
              <ShareFailureMessage title={t("shareFailedTitle")} failure={shown.failure} />
            ) : null}
            <ShareScriptMessage />
          </WorkspaceFrame>
        )}
      </div>
    </div>
  );
}

/**
 * The document on the read-only canvas, with the samples' reading dock and document drawer, down
 * to the small screens' graph area. The drag lock is the workspace's setting in this browser;
 * where storage is blocked, as in some iframes, it lasts as long as the page.
 */
function SharedCanvas({ doc }: { doc: FlowDocument }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const [focusTicket, setFocusTicket] = useState(0);
  const [dragLocked, setDragLocked] = useDragLock();
  const [moved, setMoved] = useState(false);
  const [restoreTicket, setRestoreTicket] = useState(0);
  const restoreLayout = useCallback(() => setRestoreTicket((ticket) => ticket + 1), []);
  const canvasBox = useRef<HTMLDivElement>(null);
  const canvasShown = useCanvasShown(canvasBox, SMALL_SCREEN_CANVAS_WIDTH);
  const graphRegion = useRef<HTMLElement>(null);
  const issues = useMemo(() => validateDocument(doc).issues, [doc]);
  const openDetail = useCallback(() => {
    setOpen(true);
    setFocusTicket((ticket) => ticket + 1);
  }, []);
  return (
    <WorkspaceFrame smallScreens canvasRef={canvasBox}>
      <CanvasProvider boundaries={doc.boundaries} clusters={doc.clusters}>
        <GraphCanvas
          minWidth={SMALL_SCREEN_CANVAS_WIDTH}
          minZoom={MIN_ZOOM}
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
          documentEyebrow={t("sharedDocument")}
        />
      </CanvasProvider>
    </WorkspaceFrame>
  );
}
