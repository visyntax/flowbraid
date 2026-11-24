import type { XYPosition } from "@xyflow/react";
import {
  addEdge,
  type ChannelType,
  compareDocuments,
  deleteGroup,
  type FlowDocument,
  type NodeType,
  suggestEdgeId,
  updateDocumentInfo,
  validateDocument,
} from "flowbraid";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import type { MetaFunction } from "react-router";
import { changeMarks, comparisonDocument } from "../components/graph/canvas-comparison";
import {
  CANVAS_DIRECTION,
  type ConnectState,
  canStartRelation,
  type GroupRef,
  isRelationTool,
  keepCodeLayout,
  keepLayout,
  relationTypeBetween,
} from "../components/graph/canvas-model";
import { CanvasProvider } from "../components/graph/canvas-selection";
import { type Deletion, GraphCanvas, type SelectRequest } from "../components/graph/graph-canvas";
import { groupText } from "../components/graph/group-text";
import { keepsEditingKeys } from "../components/ui/editing-keys";
import { firstAddedNode } from "../components/workspace/code-form";
import { CodeModal } from "../components/workspace/code-modal";
import { CompareBar } from "../components/workspace/compare-bar";
import { type Comparing, comparisonSides } from "../components/workspace/comparison-sides";
import { DeleteDocument } from "../components/workspace/delete-document";
import { downloadDocumentFile } from "../components/workspace/document-file";
import {
  copiedDocument,
  type DocumentDraft,
  documentChanges,
  newDocument,
} from "../components/workspace/document-form";
import { useDocumentHistory } from "../components/workspace/document-history";
import { DocumentList } from "../components/workspace/document-list";
import { DocumentModal, type DocumentModalTarget } from "../components/workspace/document-modal";
import { DocumentPanel } from "../components/workspace/document-panel";
import {
  type DocumentStorage,
  documentToOpen,
  importDocument,
  loadDocuments,
  openDocumentStorage,
  readLastDocumentId,
  removeDocument,
  type StoredDocument,
  saveDocument,
  writeLastDocumentId,
} from "../components/workspace/document-store";
import { documentTitle } from "../components/workspace/document-title";
import { EdgeModal } from "../components/workspace/edge-modal";
import { EmptyCanvasHint } from "../components/workspace/empty-canvas";
import { useFileImport } from "../components/workspace/file-import";
import { GroupModal } from "../components/workspace/group-modal";
import {
  type DocumentMode,
  type EditTool,
  ModeDock,
  type NonFlowTool,
  useCanvasShown,
  useDragLock,
  useHistoryShortcuts,
} from "../components/workspace/mode-dock";
import { NodeModal, type NodeModalTarget } from "../components/workspace/node-modal";
import { PlannedBadge } from "../components/workspace/planned-badge";
import { SaveWarning } from "../components/workspace/save-warning";
import { SnapshotModal } from "../components/workspace/snapshot-modal";
import type { StoredSnapshot } from "../components/workspace/snapshot-store";
import { takeSnapshotId } from "../components/workspace/snapshot-views";
import { ToolHint } from "../components/workspace/tool-hint";
import { UndoToast } from "../components/workspace/undo-toast";
import { useSnapshots } from "../components/workspace/use-snapshots";
import { WorkspaceFrame } from "../components/workspace/workspace-frame";
import { WorkspaceMessage } from "../components/workspace/workspace-message";
import { resources } from "../i18n/resources";
import { alternateLinksFor, localeFromPathname } from "../routing/manifest";

export const meta: MetaFunction = ({ location }) => {
  const messages = resources[localeFromPathname(location.pathname)].translation;
  return [
    { title: `${messages.workspace} — Flowbraid` },
    { name: "description", content: messages.workspaceDescription },
  ];
};
export const links = () => alternateLinksFor("workspace");

type Loaded =
  | { status: "loading" | "unavailable" }
  | {
      status: "ready";
      storage: DocumentStorage;
      documents: StoredDocument[];
      /** The document to open first; undefined when there are none. */
      opened: StoredDocument | undefined;
    };

/**
 * The user's documents, saved in this browser. The static page cannot know them: the server and
 * the first client render show the workspace without documents, and the documents read from
 * storage replace it in one step, opening the one opened last.
 */
export default function Workspace() {
  const { t } = useTranslation();
  const [loaded, setLoaded] = useState<Loaded>({ status: "loading" });
  useEffect(() => {
    const storage = openDocumentStorage();
    const result = storage && loadDocuments(storage);
    if (!storage || !result) {
      setLoaded({ status: "unavailable" });
      return;
    }
    for (const key of result.skippedKeys) {
      console.warn(`Flowbraid: "${key}" in this browser's storage is not a readable document.`);
    }
    const opened = documentToOpen(result.documents, readLastDocumentId(storage));
    setLoaded({ status: "ready", storage, documents: result.documents, opened });
  }, []);
  // After the last document is deleted, focus moves to the empty workspace's message.
  const [deletedAll, setDeletedAll] = useState(false);
  const removeFromList = (id: string) => {
    if (loaded.status !== "ready") return;
    const documents = loaded.documents.filter((entry) => entry.id !== id);
    setLoaded({ ...loaded, documents });
    if (documents.length === 0) setDeletedAll(true);
  };
  // A new or imported document is saved at once, added at the end of the list and remembered as
  // the one opened last. Adding it is list management, outside the documents' undo histories.
  const addDocument = (document: FlowDocument): StoredDocument | undefined => {
    if (loaded.status !== "ready") return undefined;
    const entry = importDocument(loaded.storage, document);
    if (!entry) return undefined;
    setLoaded({
      ...loaded,
      documents: [...loaded.documents, entry],
      opened: loaded.documents.length === 0 ? entry : loaded.opened,
    });
    return entry;
  };
  // The empty workspace's dialog and file import, and how the document just added from there opens.
  const [creating, setCreating] = useState(false);
  const [addedFirst, setAddedFirst] = useState<AddedFrom | undefined>();
  const firstImport = useFileImport((document) => {
    if (!addDocument(document)) return false;
    setAddedFirst("import");
    return true;
  });

  if (loaded.status === "ready" && loaded.opened && loaded.documents.length > 0) {
    return (
      <DocumentWorkspace
        storage={loaded.storage}
        documents={loaded.documents}
        opened={loaded.opened}
        onDocumentDeleted={removeFromList}
        onAddDocument={addDocument}
        added={addedFirst}
      />
    );
  }
  const create = loaded.status === "ready" ? () => setCreating(true) : undefined;
  const importFile = loaded.status === "ready" ? firstImport.chooseFile : undefined;
  return (
    <WorkspaceFrame
      heading={t("workspace")}
      list={
        <DocumentList
          title={t("documentsTitle")}
          documents={[]}
          selectedId=""
          onSelect={noop}
          onImportFile={importFile}
          onCreateDocument={create}
        />
      }
      bar={{ title: t("documentsTitle") }}
    >
      <WorkspaceMessage
        kind={
          loaded.status === "loading"
            ? "script"
            : loaded.status === "unavailable"
              ? "unavailable"
              : "empty"
        }
        focus={deletedAll}
        onCreateDocument={create}
        onImportFile={importFile}
      />
      {creating ? (
        <DocumentModal
          target={{ kind: "create" }}
          onSave={(draft) => {
            if (!addDocument(newDocument(draft))) return false;
            // The workspace that opens the new document replaces this view and the dialog with
            // it, before the dialog's close event could say so.
            setCreating(false);
            setAddedFirst("create");
            return true;
          }}
          onClose={() => setCreating(false)}
        />
      ) : null}
      {importFile ? firstImport.elements : null}
    </WorkspaceFrame>
  );
}

/** How a document added from the empty workspace came: made new, or imported from a file. */
type AddedFrom = "create" | "import";

const noop = () => {};

/** Whether focus can land on `element`: it is in the page, outside inert content and drawn. */
function canFocus(element: Element | null | undefined): element is HTMLElement | SVGElement {
  return (
    (element instanceof HTMLElement || element instanceof SVGElement) &&
    element.isConnected &&
    !element.closest("[inert]") &&
    element.checkVisibility({ visibilityProperty: true })
  );
}

function DocumentWorkspace({
  storage,
  documents,
  opened,
  onDocumentDeleted,
  onAddDocument,
  added,
}: {
  storage: DocumentStorage;
  /** The documents in the list, never empty. */
  documents: readonly StoredDocument[];
  /** The document shown first. */
  opened: StoredDocument;
  /** Takes a deleted document out of the list. */
  onDocumentDeleted: (id: string) => void;
  /** Saves a new or imported document and adds it to the list; undefined when storage refuses it. */
  onAddDocument: (document: FlowDocument) => StoredDocument | undefined;
  /**
   * The shown document was just added from the empty workspace: focus goes to its list item, and a
   * new one opens for editing.
   */
  added?: AddedFrom | undefined;
}) {
  const { t } = useTranslation();
  const [selectedId, setSelectedId] = useState(opened.id);
  const selectDocument = useCallback(
    (id: string) => {
      setSelectedId(id);
      writeLastDocumentId(storage, id);
    },
    [storage],
  );
  const [open, setOpen] = useState(false);
  const [focusTicket, setFocusTicket] = useState(0);
  const selected = documents.find((entry) => entry.id === selectedId) ?? documents[0] ?? opened;
  // The shown document as edited so far. The canvas and the panel are derived from it.
  const { history, change, undo, redo, forget, presentOf } = useDocumentHistory(selected);
  const doc = history.present;
  // The list shows every document as edited so far, so a new name shows there at once.
  const listed = useMemo(
    () => documents.map((entry) => ({ ...entry, document: presentOf(entry) })),
    [documents, presentOf],
  );
  // Every new version of the shown document, including undo and redo, is saved right away. The
  // undo history itself is not saved. A document whose version storage refused stays marked
  // unsaved, and the warning above the dock stays, until that document is saved or deleted; saving
  // another document does not clear it. Showing or editing the document again tries again.
  const saved = useRef(new Map(documents.map((entry) => [entry.id, entry.document])));
  const [unsaved, setUnsaved] = useState<ReadonlySet<string>>(() => new Set());
  const markUnsaved = useCallback(
    (id: string, isUnsaved: boolean) =>
      setUnsaved((current) => {
        if (current.has(id) === isUnsaved) return current;
        const next = new Set(current);
        if (isUnsaved) next.add(id);
        else next.delete(id);
        return next;
      }),
    [],
  );
  useEffect(() => {
    const ok =
      saved.current.get(selected.id) === doc ||
      saveDocument(storage, { ...selected, document: doc });
    if (ok) saved.current.set(selected.id, doc);
    markUnsaved(selected.id, !ok);
  }, [storage, selected, doc, markUnsaved]);
  // The shown document's snapshots, and the dialog that takes one or renames one.
  const snapshots = useSnapshots(storage, selected.id);
  const [snapshotModal, setSnapshotModal] = useState<
    { kind: "take" } | { kind: "rename"; snapshot: StoredSnapshot } | null
  >(null);
  // Deleting the shown document removes it and its snapshots from storage and the document from
  // the session's histories, then shows the next document in the list, or the one before it, with
  // focus on its item. When storage refuses, the document stays and is marked unsaved, so the save
  // warning says so.
  const [listFocus, setListFocus] = useState(0);
  const deleteShown = () => {
    if (!removeDocument(storage, selected.id)) {
      markUnsaved(selected.id, true);
      return;
    }
    snapshots.removeAll(selected.id);
    const index = documents.indexOf(selected);
    const rest = documents.filter((entry) => entry !== selected);
    const next = rest[index] ?? rest[index - 1];
    forget(selected.id);
    saved.current.delete(selected.id);
    markUnsaved(selected.id, false);
    if (next) {
      selectDocument(next.id);
      setListFocus((ticket) => ticket + 1);
    }
    onDocumentDeleted(selected.id);
  };
  // The mode survives document changes and starts as reading after a reload, like the drawer. A
  // document just created starts in editing, which the supported size below may still turn back.
  const [mode, setMode] = useState<DocumentMode>(added === "create" ? "edit" : "read");
  // What the canvas compares the shown document with, one of its snapshots or another document,
  // and which side of the comparison each is (comparison-sides.ts). A comparison is read-only: it
  // starts in reading mode, and editing or another document ends it. What differs is worked out
  // once here for the canvas, the bar and the panel; the canvas draws the comparison's document,
  // the later side's elements with those only the earlier side has.
  const [comparing, setComparing] = useState<Comparing | null>(null);
  if (comparing && comparing.documentId !== selected.id) setComparing(null);
  const sides = useMemo(
    () =>
      comparing
        ? comparisonSides(
            { id: selected.id, document: doc },
            comparing.target,
            snapshots.list,
            listed,
          )
        : undefined,
    [comparing, selected.id, doc, snapshots.list, listed],
  );
  const comparison = useMemo(
    () => (sides ? compareDocuments(sides.before.document, sides.after.document) : undefined),
    [sides],
  );
  const drawn = useMemo(
    () =>
      sides && comparison
        ? comparisonDocument(
            sides.before.document,
            sides.after.document,
            comparison,
            CANVAS_DIRECTION,
          )
        : doc,
    [sides, comparison, doc],
  );
  const changes = useMemo(() => comparison && changeMarks(comparison), [comparison]);
  const startComparing = (snapshot: StoredSnapshot) => {
    setComparing({ documentId: selected.id, target: { kind: "snapshot", id: snapshot.id } });
    setMode("read");
  };
  const startComparingDocument = (id: string) => {
    setComparing({ documentId: selected.id, target: { kind: "document", id } });
    setMode("read");
  };
  // The other documents the shown one can be compared with, as edited so far.
  const otherDocuments = useMemo(
    () => listed.filter((entry) => entry.id !== selected.id),
    [listed, selected.id],
  );
  const changeMode = (next: DocumentMode) => {
    if (next === "edit") setComparing(null);
    setMode(next);
  };
  useEffect(() => {
    if (added) setListFocus((ticket) => ticket + 1);
  }, [added]);
  // Remembered in the browser.
  const [dragLocked, setDragLocked] = useDragLock();
  // Nodes moved in read mode, and requests to put them back.
  const [moved, setMoved] = useState(false);
  const [restoreTicket, setRestoreTicket] = useState(0);
  const restoreLayout = useCallback(() => setRestoreTicket((ticket) => ticket + 1), []);
  const canvasBox = useRef<HTMLDivElement>(null);
  const canvasShown = useCanvasShown(canvasBox);
  // The node and document modals. They are drawn at the end of the body and live here, above the
  // canvas, which a window below the supported size takes away while their drafts must stay.
  const [nodeModal, setNodeModal] = useState<NodeModalTarget | null>(null);
  const [documentModal, setDocumentModal] = useState<
    { kind: "create" } | { kind: "edit" } | Extract<DocumentModalTarget, { kind: "copy" }> | null
  >(null);
  // The edge and group modals, like the node modal; each holds what it edits.
  const [edgeModal, setEdgeModal] = useState<string | null>(null);
  const [groupModal, setGroupModal] = useState<GroupRef | null>(null);
  // The code modal, which edits the whole shown document as JSON.
  const [codeModal, setCodeModal] = useState(false);
  // Below the supported size the canvas and the dock are hidden, and editing switches back to
  // reading so that Ctrl+Z and Delete cannot change what is out of sight. It does not come back on
  // its own when the window grows again. An open modal holds the switch until it closes, so that
  // it can still save its draft.
  const modalOpen = nodeModal || documentModal || edgeModal || groupModal || codeModal;
  if (canvasShown === false && mode === "edit" && !modalOpen) {
    setMode("read");
  }
  // The tool in use besides select, one at a time: a relationship tool with the node picked as
  // the relationship's start, or a node tool placing a node. Reading mode and another document put
  // the select tool back.
  const [connect, setConnect] = useState<(ConnectState & { documentId: string }) | null>(null);
  const [placing, setPlacing] = useState<{ type: NodeType; documentId: string } | null>(null);
  if (connect && (mode !== "edit" || connect.documentId !== selected.id)) setConnect(null);
  if (placing && (mode !== "edit" || placing.documentId !== selected.id)) setPlacing(null);
  const chooseTool = useCallback(
    (tool: EditTool | null) => {
      const relation = tool !== null && isRelationTool(tool);
      setConnect(relation ? { tool, documentId: selected.id } : null);
      setPlacing(tool && !relation ? { type: tool, documentId: selected.id } : null);
    },
    [selected.id],
  );
  // The channel tool and the request or influence tool the dock shows, the ones chosen last, for
  // as long as the page is open.
  const [channelType, setChannelType] = useState<ChannelType>("topic");
  const [nonFlowTool, setNonFlowTool] = useState<NonFlowTool>("request");
  const dropSource = useCallback(
    () =>
      setConnect((current) =>
        current?.source ? { tool: current.tool, documentId: current.documentId } : current,
      ),
    [],
  );
  // Escape drops the picked node, and without one leaves the tool. Text entry and dialogs keep it.
  const toolInUse = connect !== null || placing !== null;
  useEffect(() => {
    if (!toolInUse) return;
    function onKeyDown(event: KeyboardEvent) {
      if (event.key !== "Escape" || event.defaultPrevented || keepsEditingKeys(event.target)) {
        return;
      }
      setPlacing(null);
      setConnect((current) =>
        current?.source ? { tool: current.tool, documentId: current.documentId } : null,
      );
    }
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [toolInUse]);
  // Undo and redo can take the picked node away, so they drop it first.
  const undoChange = useCallback(() => {
    dropSource();
    undo();
  }, [dropSource, undo]);
  const redoChange = useCallback(() => {
    dropSource();
    redo();
  }, [dropSource, redo]);
  useHistoryShortcuts(mode === "edit", undoChange, redoChange);
  // After a deletion, focus goes to the canvas region and a notice offers to undo it.
  const graphRegion = useRef<HTMLElement>(null);
  const [deletion, setDeletion] = useState<
    (Deletion & { key: number; documentId: string; before: typeof doc }) | null
  >(null);
  const showDeletion = useCallback(
    (deleted: Deletion) => {
      setDeletion((previous) => ({
        ...deleted,
        key: (previous?.key ?? 0) + 1,
        documentId: selected.id,
        before: doc,
      }));
      graphRegion.current?.focus({ preventScroll: true });
    },
    [selected.id, doc],
  );
  // The notice belongs to the document version the deletion left. Any other change, an undo, a
  // document switch or reading mode ends it for good, so its undo always takes back that deletion.
  const noticeHolds =
    deletion !== null &&
    mode === "edit" &&
    deletion.documentId === selected.id &&
    history.past.at(-1) === deletion.before;
  if (deletion && !noticeHolds) setDeletion(null);
  const notice = noticeHolds ? deletion : null;
  const dismissNotice = useCallback(() => setDeletion(null), []);
  // Validation issues are shown on the elements they point at. They are computed again whenever
  // the document changes. The canvas draws a comparison's later side, whose warnings are another
  // document's when that is the later side.
  const issues = useMemo(() => validateDocument(doc).issues, [doc]);
  const drawnIssues = useMemo(
    () =>
      sides && sides.after.document !== doc
        ? validateDocument(sides.after.document).issues
        : issues,
    [sides, doc, issues],
  );
  const openDetail = useCallback(() => {
    setOpen(true);
    setFocusTicket((ticket) => ticket + 1);
  }, []);

  // Selections the canvas makes once the element is on it: a node or edge just added, or an edge
  // just renamed, which the canvas would otherwise lose.
  const [selectRequest, setSelectRequest] = useState<SelectRequest>();
  const requestSelection = useCallback(
    (id: string, focus = false, kind: SelectRequest["kind"] = "node") =>
      setSelectRequest((previous) => ({ kind, id, ticket: (previous?.ticket ?? 0) + 1, focus })),
    [],
  );

  // The relationship tool takes the node the relationship starts at, then the one it ends at, by
  // the format's normal patterns; the canvas offers only those. The flow tool takes its type from
  // the two nodes. Ending it adds the edge as one undo step that keeps the layout, selects it
  // and puts the select tool back. An edge picked by keyboard also takes focus, so that Enter
  // opens its modal right away.
  const connectNode = (id: string, via: "pointer" | "keyboard") => {
    if (!connect) return;
    const node = doc.nodes.find((each) => each.id === id);
    if (!node) return;
    if (!connect.source) {
      if (canStartRelation(connect.tool, node.type)) setConnect({ ...connect, source: id });
      return;
    }
    const source = doc.nodes.find((each) => each.id === connect.source);
    const type = source && relationTypeBetween(connect.tool, source, node);
    if (!source || !type) return;
    const edge = {
      id: suggestEdgeId(doc, source.id, type, node.id),
      from: source.id,
      to: node.id,
      type,
    };
    change(keepLayout((current) => addEdge(current, edge)));
    setConnect(null);
    requestSelection(edge.id, via === "keyboard", "edge");
  };

  // The node modal edits a node, or adds one where a node tool placed it: where the canvas was
  // clicked, or in the middle for the keyboard. Saving is one undo step that also keeps the
  // layout; a node it adds is selected. Placing the node puts the select tool back.
  const savedNode = useRef<string | null>(null);
  const openNodeModal = useCallback((target: NodeModalTarget) => {
    savedNode.current = null;
    setNodeModal(target);
  }, []);
  const editNode = useCallback(
    (id: string) => openNodeModal({ kind: "edit", id }),
    [openNodeModal],
  );
  const addNode = useCallback(
    (type: NodeType, position: XYPosition) => {
      setConnect(null);
      setPlacing(null);
      openNodeModal({ kind: "create", type, position });
    },
    [openNodeModal],
  );
  const saveNode = (edit: (current: FlowDocument) => FlowDocument, id: string) => {
    change(keepLayout(edit));
    savedNode.current = id;
    if (nodeModal?.kind === "create") requestSelection(id);
  };
  // A closed modal gives focus back to what opened it. When that is gone, for example the node
  // toolbar after editing switched to reading or the dock below the supported size, focus
  // goes to the closest thing still there.
  const [afterModal, setAfterModal] = useState<{ fallback: () => void } | null>(null);
  useEffect(() => {
    if (!afterModal) return;
    setAfterModal(null);
    const active = document.activeElement;
    if (active !== document.body && canFocus(active)) return;
    afterModal.fallback();
  }, [afterModal]);
  const closeNodeModal = () => {
    const target = nodeModal;
    const saved = savedNode.current;
    const node = saved ?? (target?.kind === "edit" ? target.id : undefined);
    setNodeModal(null);
    setAfterModal({
      fallback: () => {
        // A node just added is focused once the canvas has drawn it.
        if (target?.kind === "create" && saved) {
          requestSelection(saved, true);
          return;
        }
        const element = node
          ? graphRegion.current?.querySelector(`.react-flow__node[data-id="${CSS.escape(node)}"]`)
          : undefined;
        if (canFocus(element)) element.focus({ preventScroll: true });
        else if (canFocus(graphRegion.current)) graphRegion.current.focus({ preventScroll: true });
      },
    });
  };
  // The edge modal saves its draft as one undo step that keeps the layout. An edge it renames is
  // selected again under its new id. Closed, it gives focus back to what opened it, or else to
  // the edge, or else to the canvas region.
  const savedEdge = useRef<string | null>(null);
  const editEdge = useCallback((id: string) => {
    savedEdge.current = null;
    setEdgeModal(id);
  }, []);
  const saveEdge = (edit: (current: FlowDocument) => FlowDocument, id: string) => {
    change(keepLayout(edit));
    savedEdge.current = id;
    if (id !== edgeModal) requestSelection(id, false, "edge");
  };
  const closeEdgeModal = () => {
    const edge = savedEdge.current ?? edgeModal;
    setEdgeModal(null);
    setAfterModal({
      fallback: () => {
        const element = edge
          ? graphRegion.current?.querySelector(`.react-flow__edge[data-id="${CSS.escape(edge)}"]`)
          : undefined;
        if (canFocus(element)) element.focus({ preventScroll: true });
        else if (canFocus(graphRegion.current)) graphRegion.current.focus({ preventScroll: true });
      },
    });
  };
  // The group modal edits a boundary or a cluster and works like the edge modal; the selection
  // follows a group it renames on its own (`CanvasProvider`). Closed, it gives focus back to what
  // opened it, or else to a boundary's name tab, or else to the canvas region.
  const savedGroup = useRef<string | null>(null);
  const editGroup = useCallback((target: GroupRef) => {
    savedGroup.current = null;
    setGroupModal(target);
  }, []);
  const saveGroup = (edit: (current: FlowDocument) => FlowDocument, id: string) => {
    change(keepLayout(edit));
    savedGroup.current = id;
  };
  const closeGroupModal = () => {
    const target = groupModal;
    const id = savedGroup.current ?? target?.id;
    setGroupModal(null);
    setAfterModal({
      fallback: () => {
        const element =
          target?.kind === "boundary" && id
            ? graphRegion.current?.querySelector(`[data-boundary-id="${CSS.escape(id)}"]`)
            : undefined;
        if (canFocus(element)) element.focus({ preventScroll: true });
        else if (canFocus(graphRegion.current)) graphRegion.current.focus({ preventScroll: true });
      },
    });
  };
  // The canvas and the panel delete a boundary or a cluster the same way: as one undo step that
  // also empties the property of the nodes in it, with the notice that offers to undo it.
  const removeGroup = useCallback(
    (target: GroupRef) => {
      change(keepLayout((current) => deleteGroup(current, target.kind, target.id)));
      showDeletion({ kind: target.kind });
    },
    [change, showDeletion],
  );
  // A new or imported document opens at once, with focus on its list item.
  const addShown = (document: FlowDocument) => {
    const entry = onAddDocument(document);
    if (!entry) return false;
    saved.current.set(entry.id, entry.document);
    selectDocument(entry.id);
    setListFocus((ticket) => ticket + 1);
    return true;
  };
  // The document modal changes the shown document's own fields as one undo step, or creates a new
  // document, which opens in edit mode while the canvas is shown.
  const saveDocumentInfo = (draft: DocumentDraft) => {
    change((current) => updateDocumentInfo(current, documentChanges(current, draft)));
    return true;
  };
  const createDocument = (draft: DocumentDraft) => {
    if (!addShown(newDocument(draft))) return false;
    if (canvasShown) setMode("edit");
    return true;
  };
  // An imported document keeps the mode: it has content to read first.
  const fileImport = useFileImport(addShown);
  // The shown document, or one of its snapshots, copied into a new document that opens like an
  // imported one. The copy's snapshots start empty: they stay with the document copied.
  const openCopy = (source: FlowDocument, title: string) =>
    setDocumentModal({
      kind: "copy",
      source,
      title,
      name: t("copyName", { name: documentTitle(source.name, t("untitledDocument")) }),
    });
  const closeDocumentModal = () => {
    const kind = documentModal?.kind;
    setDocumentModal(null);
    setAfterModal({
      fallback: () => {
        const panel = document.getElementById("document-panel");
        if (kind === "edit" && canFocus(panel)) panel.focus({ preventScroll: true });
      },
    });
  };
  // The code modal replaces the shown document with the one its text holds, as one undo step that
  // keeps the layout: nodes the text leaves without a position are placed as the canvas shows them.
  // The canvas does not move on its own, and the drawer the modal was opened from stays open, so
  // the first node the text added is brought into sight beside it. Like undo and redo, the text can
  // take away the node a relationship tool picked as its start, so saving drops it first.
  const [revealRequest, setRevealRequest] = useState<{ id: string; ticket: number }>();
  const saveCode = (next: FlowDocument) => {
    dropSource();
    // Text that only took positions away gets them back as shown, so the document stays as it
    // was, and handing back the same version adds no undo step.
    change((current) => {
      const placed = keepCodeLayout(current, next);
      return JSON.stringify(placed) === JSON.stringify(current) ? current : placed;
    });
    const added = firstAddedNode(doc, next);
    if (added) {
      setRevealRequest((previous) => ({ id: added, ticket: (previous?.ticket ?? 0) + 1 }));
    }
  };
  const closeCodeModal = () => {
    setCodeModal(false);
    setAfterModal({
      fallback: () => {
        const panel = document.getElementById("document-panel");
        if (canFocus(panel)) panel.focus({ preventScroll: true });
      },
    });
  };

  const name = documentTitle(doc.name, t("untitledDocument"));
  // On the selected list item in two columns, on the bar when stacked.
  const deleteAction = (
    <DeleteDocument name={name} snapshots={snapshots.list?.length ?? 0} onDelete={deleteShown} />
  );

  return (
    <WorkspaceFrame
      heading={name}
      list={
        <DocumentList
          title={t("documentsTitle")}
          documents={listed}
          selectedId={selected.id}
          onSelect={selectDocument}
          selectedAction={{ placement: "corner", content: deleteAction }}
          focusTicket={listFocus}
          onImportFile={fileImport.chooseFile}
          onCreateDocument={() => setDocumentModal({ kind: "create" })}
        />
      }
      bar={{
        title: t("documentsTitle"),
        current: {
          name,
          badge: <PlannedBadge doc={doc} />,
          description: doc.description,
          count: t("documentCount", { count: documents.length }),
          action: deleteAction,
        },
      }}
      focusTicket={listFocus}
      canvasRef={canvasBox}
    >
      {/* One React Flow store per document: the canvas writes the selection, the panel reads it.
          Remounting on document change resets positions, selection and the panel's code view and
          fits the new flow; the drawer's open state and the documents' edits live above and
          survive it. */}
      <CanvasProvider key={selected.id} boundaries={drawn.boundaries} clusters={drawn.clusters}>
        <GraphCanvas
          doc={drawn}
          issues={drawnIssues}
          onOpenDetail={openDetail}
          editing={mode === "edit"}
          dragLocked={dragLocked}
          restoreTicket={restoreTicket}
          onMovedChange={setMoved}
          onChange={change}
          onDeleted={showDeletion}
          regionRef={graphRegion}
          onEditNode={editNode}
          onEditEdge={editEdge}
          onEditGroup={editGroup}
          onDeleteGroup={removeGroup}
          selectRequest={selectRequest}
          placing={placing?.type ?? null}
          onPlaceNode={addNode}
          placed={nodeModal?.kind === "create" ? nodeModal : null}
          connect={connect}
          onConnectNode={connectNode}
          onConnectPane={dropSource}
          comparison={
            comparing && changes
              ? { key: `${comparing.target.kind}:${comparing.target.id}`, changes }
              : undefined
          }
        />
        {drawn.nodes.length === 0 ? (
          <EmptyCanvasHint editing={mode === "edit"} drawerOpen={open} />
        ) : null}
        {canvasShown ? (
          <ModeDock
            modes={{
              mode,
              onModeChange: changeMode,
              canUndo: history.past.length > 0,
              canRedo: history.future.length > 0,
              onUndo: undoChange,
              onRedo: redoChange,
              onAddNode: addNode,
              tool: connect?.tool ?? placing?.type ?? null,
              onToolChange: chooseTool,
              channelType,
              onChannelTypeChange: setChannelType,
              nonFlowTool,
              onNonFlowToolChange: setNonFlowTool,
            }}
            drawerOpen={open}
            dragLocked={dragLocked}
            onDragLockedChange={setDragLocked}
            canRestore={moved}
            onRestore={restoreLayout}
          >
            {unsaved.size > 0 ? <SaveWarning /> : null}
            <UndoToast
              noticeKey={notice?.key}
              message={
                !notice
                  ? ""
                  : notice.kind === "node"
                    ? notice.edges > 0
                      ? t("deletedNodeAndEdges", { count: notice.edges })
                      : t("deletedNode")
                    : notice.kind === "edge"
                      ? t("deletedEdge")
                      : t(groupText[notice.kind].deleted)
              }
              undoLabel={t("undo")}
              onUndo={() => {
                undoChange();
                setDeletion(null);
                graphRegion.current?.focus({ preventScroll: true });
              }}
              onDismiss={dismissNotice}
            />
            <CompareBar
              comparison={sides && comparison ? { sides, result: comparison } : null}
              onEnd={() => {
                // The bar goes with the comparison; focus stays on the canvas it was about.
                setComparing(null);
                graphRegion.current?.focus({ preventScroll: true });
              }}
            />
            <ToolHint doc={doc} connect={connect} placing={placing?.type ?? null} />
          </ModeDock>
        ) : null}
        {/* Slides over the canvas from its right edge; the graph keeps its size and position. */}
        <DocumentPanel
          doc={doc}
          issues={issues}
          open={open}
          onOpenChange={setOpen}
          focusTicket={focusTicket}
          documentEyebrow={t("myDocument")}
          // The document as it is now: edits are in, moves made in reading mode are not.
          onExportDocument={() => downloadDocumentFile(doc, t("untitledDocument"))}
          onEditDocument={mode === "edit" ? () => setDocumentModal({ kind: "edit" }) : undefined}
          onEditCode={mode === "edit" ? () => setCodeModal(true) : undefined}
          groupActions={mode === "edit" ? { onEdit: editGroup, onDelete: removeGroup } : undefined}
          // Snapshots and duplicates keep the document as it is now, like exporting: edits are in,
          // moves made in reading mode are not. Both modes make them; they do not change the
          // document.
          snapshots={{
            list: snapshots.list,
            onTake: () => setSnapshotModal({ kind: "take" }),
            onDuplicate: () => openCopy(doc, t("duplicateDocument")),
            onRename: (snapshot) => setSnapshotModal({ kind: "rename", snapshot }),
            onCopy: (snapshot) => openCopy(snapshot.document, t("newDocumentFromSnapshot")),
            onDelete: (snapshot) => {
              if (snapshots.remove(snapshot)) document.getElementById(takeSnapshotId)?.focus();
            },
            onCompare: startComparing,
            documents: otherDocuments,
            onCompareDocument: startComparingDocument,
          }}
          comparison={
            comparing && sides && comparison
              ? {
                  target: comparing.target,
                  sides,
                  result: comparison,
                  drawn,
                  onEnd: () => setComparing(null),
                }
              : undefined
          }
          revealRequest={revealRequest}
          shareable
        />
      </CanvasProvider>
      {nodeModal ? (
        <NodeModal doc={doc} target={nodeModal} onSave={saveNode} onClose={closeNodeModal} />
      ) : null}
      {edgeModal ? (
        <EdgeModal doc={doc} edgeId={edgeModal} onSave={saveEdge} onClose={closeEdgeModal} />
      ) : null}
      {groupModal ? (
        <GroupModal doc={doc} target={groupModal} onSave={saveGroup} onClose={closeGroupModal} />
      ) : null}
      {documentModal ? (
        <DocumentModal
          target={documentModal.kind === "edit" ? { kind: "edit", doc } : documentModal}
          onSave={
            documentModal.kind === "edit"
              ? saveDocumentInfo
              : documentModal.kind === "copy"
                ? (draft) => addShown(copiedDocument(documentModal.source, draft))
                : createDocument
          }
          onClose={closeDocumentModal}
          onEditCode={documentModal.kind === "edit" ? () => setCodeModal(true) : undefined}
        />
      ) : null}
      {codeModal ? <CodeModal doc={doc} onSave={saveCode} onClose={closeCodeModal} /> : null}
      {snapshotModal ? (
        <SnapshotModal
          snapshot={snapshotModal.kind === "rename" ? snapshotModal.snapshot : undefined}
          onSave={(label) =>
            snapshotModal.kind === "rename"
              ? snapshots.rename(snapshotModal.snapshot, label)
              : snapshots.take(doc, label)
          }
          onClose={() => setSnapshotModal(null)}
        />
      ) : null}
      {fileImport.elements}
    </WorkspaceFrame>
  );
}
