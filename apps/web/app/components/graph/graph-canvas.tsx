import {
  Background,
  type NodeChange,
  NodeToolbar,
  ReactFlow,
  useEdgesState,
  useNodesState,
  useReactFlow,
  useStore,
  ViewportPortal,
  type XYPosition,
} from "@xyflow/react";
import {
  deleteEdge,
  deleteNode,
  type FlowDocument,
  type GroupKind,
  moveNode,
  type NodeType,
  type ValidationIssue,
} from "flowbraid";
import {
  type MouseEvent,
  type PointerEvent,
  type RefObject,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useTranslation } from "react-i18next";
import { keepsEditingKeys } from "../ui/editing-keys";
import { BoundaryLayer } from "./boundary-layer";
import { type CanvasInteraction, CanvasInteractionProvider } from "./canvas-interaction";
import {
  buildCanvas,
  CANVAS_DIRECTION,
  type CanvasEdge,
  type CanvasNode,
  type ChangeMarks,
  type ConnectState,
  carryOverEdges,
  carryOverNodes,
  connectCandidates,
  type ElementRef,
  type GroupRef,
  isGroupRef,
  keepLayout,
  NODE_HEIGHT,
  NODE_WIDTH,
  relatedTo,
} from "./canvas-model";
import { useCanvasSelection } from "./canvas-selection";
import { describeEdge, describeNode } from "./describe";
import { GraphEdge } from "./graph-edge";
import { GraphNode } from "./graph-node";
import { KindLabel } from "./kind-label";
import { Peek } from "./peek";
import { SelectionToolbar } from "./selection-toolbar";

/**
 * Narrowest graph area, in CSS px, on which the canvas is mounted.
 * Must match the container query threshold in components/workspace/workspace-frame.module.css.
 */
export const MIN_CANVAS_WIDTH = 640;
/** How long the pointer rests on a node or chip before its peek appears. */
export const PEEK_DELAY = 300;
/** Grace period before clearing hover when the pointer leaves the graph element. */
const PEEK_LEAVE_DELAY = 80;
/** How the canvas fits the whole flow into view: when it opens, and when a comparison starts. */
const FIT_VIEW = { padding: 0.15, maxZoom: 1 };

const nodeTypes = { flow: GraphNode };
/** Arrow-key runs are numbered across mounts, so a run never merges into a step left by an earlier canvas. */
let arrowRuns = 0;
const edgeTypes = { flow: GraphEdge };
/**
 * How soon after a relationship tool took a node a double-click on it still belongs to that
 * pick. A browser sends the double-click right after the second click, well within this.
 */
const PICK_DOUBLE_CLICK = 600;

/**
 * The node, edge or boundary that contains a DOM event target, read from React Flow's data-id
 * attributes and, for a boundary, its name tab's.
 */
function elementAt(target: EventTarget | null): ElementRef | null {
  if (!(target instanceof Element)) return null;
  const tab = target.closest<HTMLElement>("[data-boundary-id]");
  if (tab?.dataset.boundaryId) return { kind: "boundary", id: tab.dataset.boundaryId };
  const node = target.closest<HTMLElement>(".react-flow__node");
  if (node?.dataset.id) return { kind: "node", id: node.dataset.id };
  const edge = target.closest<SVGElement>(".react-flow__edge");
  if (edge?.dataset.id) return { kind: "edge", id: edge.dataset.id };
  return null;
}

/**
 * The element a boundary's name tab or an edge's chip stands for. These are the canvas's own
 * buttons, outside React Flow's nodes and edges; a chip is not even inside its edge, being drawn in
 * a portal.
 */
function ownTargetAt(target: EventTarget | null): ElementRef | null {
  if (!(target instanceof Element)) return null;
  const button = target.closest<HTMLElement>("[data-boundary-id], [data-edge-id]");
  if (button?.dataset.boundaryId) return { kind: "boundary", id: button.dataset.boundaryId };
  if (button?.dataset.edgeId) return { kind: "edge", id: button.dataset.edgeId };
  return null;
}

function sameRef(a: ElementRef | null, b: ElementRef | null): boolean {
  return a?.kind === b?.kind && a?.id === b?.id;
}

type GraphProps = {
  doc: FlowDocument;
  /** Validation issues of `doc`, attached to the elements they point at. */
  issues: readonly ValidationIssue[];
  /** Called when the user asks for the selected element's details (double-click, Enter). */
  onOpenDetail: () => void;
  /** Edit mode: the canvas shows an inner border so that the mode is always visible. */
  editing: boolean;
  /** In read mode, nodes can be neither dragged nor moved with the arrow keys. */
  dragLocked: boolean;
  /** Incremented to put the nodes moved in read mode back where the document places them. */
  restoreTicket: number;
  /** Reports whether some node is away from the position the document gives it. */
  onMovedChange: (moved: boolean) => void;
  /** Records an edit of the document; edits with the same `mergeKey` in a row form one undo step. */
  onChange: (edit: (doc: FlowDocument) => FlowDocument, mergeKey?: string) => void;
  /** Called after a deletion with what it removed. */
  onDeleted: (deleted: Deletion) => void;
  /** The canvas region. It takes focus only from script, such as after a deletion. */
  regionRef: RefObject<HTMLElement | null>;
  /**
   * Edit mode opens the node modal here instead of the details: the node toolbar's edit button,
   * double-clicking a node and Enter on the selected node.
   */
  onEditNode?: ((id: string) => void) | undefined;
  /** Edit mode opens the edge modal here: the edge toolbar, double-clicks and Enter on an edge. */
  onEditEdge?: ((id: string) => void) | undefined;
  /**
   * Edit mode opens a boundary's modal here: the boundary toolbar, a double-click on the name tab
   * and Enter on the selected tab. A cluster has nothing on the canvas to open it from.
   */
  onEditGroup?: ((target: GroupRef) => void) | undefined;
  /**
   * Edit mode deletes a boundary or a cluster here: the boundary toolbar, and Delete while one is
   * selected, such as a cluster selected in the document panel.
   */
  onDeleteGroup?: ((target: GroupRef) => void) | undefined;
  /**
   * Selects the node, or the edge, `id` once the canvas shows it, such as one just added, and with
   * `focus` moves focus to it once it is drawn. A new ticket asks again.
   */
  selectRequest?: SelectRequest | undefined;
  /**
   * Edit mode: the node tool in use, by the type of node it places. Meanwhile a ghost of the node
   * follows the pointer over the canvas, and a click anywhere on the canvas, on a node too, asks
   * `onPlaceNode` for a node with its top-left corner at `position`, so that the node's middle is
   * where it was clicked. Nothing can be selected or moved and the peek stays closed.
   */
  placing?: NodeType | null | undefined;
  onPlaceNode?: ((type: NodeType, position: XYPosition) => void) | undefined;
  /** A node about to be added, by its top-left corner: its ghost stays there meanwhile. */
  placed?: { type: NodeType; position: XYPosition } | null | undefined;
  /**
   * Edit mode: the relationship tool in use. Meanwhile a click or Enter on a node it can take goes
   * to `onConnectNode`, saying how it was picked, and a click on an empty spot to `onConnectPane`.
   * Nothing can be selected or moved, the peek stays closed, edges are left out of the tab order
   * and nodes the tool cannot take are too.
   */
  connect?: ConnectState | null | undefined;
  onConnectNode?: ((id: string, via: "pointer" | "keyboard") => void) | undefined;
  onConnectPane?: (() => void) | undefined;
  /**
   * Comparing two versions of a document, in reading mode: `doc` is then the comparison's document
   * (canvas-comparison.ts) and `changes` marks what differs. A new `key`, such as another
   * snapshot's or document's, fits the whole comparison into view; leaving the comparison keeps
   * the view.
   */
  comparison?: { key: string; changes: ChangeMarks } | undefined;
  /** The least zoom, of the first fit too: 0.2 unless the page allows less, as the share page does. */
  minZoom?: number | undefined;
};

/** A selection the canvas should make once the element is on it. */
export type SelectRequest = {
  kind?: "node" | "edge" | undefined;
  id: string;
  ticket: number;
  focus?: boolean | undefined;
};

/** A deleted element and, for a node, how many edges went with it. */
export type Deletion = { kind: "node"; edges: number } | { kind: "edge" } | { kind: GroupKind };

/**
 * A dashed card of a node about to be placed, at the size of a node at the current zoom. `at` is
 * its middle in the canvas's pixels.
 */
function NodeGhost({ type, at }: { type: NodeType; at: XYPosition }) {
  const zoom = useStore((state) => state.transform[2]);
  return (
    <div
      className="node-ghost"
      style={{
        width: NODE_WIDTH,
        height: NODE_HEIGHT,
        transform: `translate(${at.x}px, ${at.y}px) scale(${zoom}) translate(-50%, -50%)`,
      }}
    >
      <KindLabel kind={type} />
    </div>
  );
}

/**
 * The interactive canvas. Must be rendered inside a `CanvasProvider`, which the document panel
 * shares to read the selection. Three levels of information live here: the cards and chips, the
 * peek on hover or focus, and the selection that the panel follows.
 */
function InteractiveGraph({
  doc,
  issues,
  onOpenDetail,
  editing,
  dragLocked,
  restoreTicket,
  onMovedChange,
  onChange,
  onDeleted,
  onEditNode,
  onEditEdge,
  onEditGroup,
  onDeleteGroup,
  selectRequest,
  placing,
  onPlaceNode,
  placed,
  connect,
  onConnectNode,
  onConnectPane,
  comparison,
  minZoom = 0.2,
}: GraphProps) {
  const { t } = useTranslation();
  const { screenToFlowPosition, fitView } = useReactFlow();
  const changes = comparison?.changes;
  const canvas = useMemo(
    () => buildCanvas(doc, CANVAS_DIRECTION, issues, changes),
    [doc, issues, changes],
  );
  // A comparison starts with all of it in view, the removed elements included, once React Flow
  // has measured them; leaving it keeps the view.
  const comparisonKey = comparison?.key;
  useEffect(() => {
    if (comparisonKey !== undefined) void fitView(FIT_VIEW);
  }, [comparisonKey, fitView]);
  // The relationship tool in use and the nodes it can take next. Choosing a tool clears the
  // selection, so that no toolbar or Delete mixes with it.
  const connecting = editing && connect ? connect : null;
  const candidates = useMemo(
    () => (connecting ? connectCandidates(doc, connecting) : null),
    [doc, connecting],
  );
  const connectingTool = connecting?.tool;
  // The node tool in use. While it or a relationship tool is, nothing can be selected.
  const placingType = editing && placing ? placing : null;
  const toolInUse = connectingTool ?? placingType;
  const { selection, selectionKey, select } = useCanvasSelection();
  useEffect(() => {
    if (toolInUse) select(null);
  }, [toolInUse, select]);
  // A double-click on a node the tool has just taken belongs to the picking, such as the two
  // clicks that relate a node to itself by influence, not to the select tool that comes back.
  const lastPick = useRef<{ id: string; at: number } | null>(null);
  const [nodes, setNodes, onNodesChange] = useNodesState<CanvasNode>(canvas.nodes);
  // Edges are controlled too, so selection changes must be applied through onEdgesChange.
  const [edges, setEdges, onEdgesChange] = useEdgesState<CanvasEdge>(canvas.edges);
  // The document is the source of the graph. When it changes, the nodes and edges are rebuilt from
  // it while rendering, so React Flow never draws the previous graph for a frame. Positions moved
  // on the canvas return to the document's.
  const [built, setBuilt] = useState(canvas);
  if (built !== canvas) {
    setBuilt(canvas);
    setNodes((shown) => carryOverNodes(canvas.nodes, shown));
    setEdges((shown) => carryOverEdges(canvas.edges, shown));
  }
  // Moves in read mode are temporary. Restoring the layout and switching modes put every node back
  // where the document places it.
  const [restored, setRestored] = useState({ restoreTicket, editing });
  if (restored.restoreTicket !== restoreTicket || restored.editing !== editing) {
    setRestored({ restoreTicket, editing });
    setNodes((shown) => carryOverNodes(canvas.nodes, shown));
  }
  const moved = useMemo(() => {
    const placed = new Map(canvas.nodes.map((node) => [node.id, node.position]));
    return nodes.some((node) => {
      const position = placed.get(node.id);
      return (
        position !== undefined && (position.x !== node.position.x || position.y !== node.position.y)
      );
    });
  }, [canvas, nodes]);
  useEffect(() => onMovedChange(moved), [moved, onMovedChange]);
  useEffect(() => () => onMovedChange(false), [onMovedChange]);
  const draggable = editing || !dragLocked;
  const nodeDescription = t(
    connecting ? "nodeDescriptionConnect" : draggable ? "nodeDescription" : "nodeDescriptionLocked",
  );
  const wrapper = useRef<HTMLDivElement>(null);

  // Lines highlight without opening a peek. Nodes and chips open it after a delay; focus opens it at once.
  const [hovered, setHovered] = useState<ElementRef | null>(null);
  const [peek, setPeek] = useState<ElementRef | null>(null);
  const timers = useRef<{ show?: number; hide?: number }>({});
  const clearTimers = useCallback(() => {
    window.clearTimeout(timers.current.show);
    window.clearTimeout(timers.current.hide);
  }, []);
  const clearHover = useCallback(() => {
    clearTimers();
    setHovered(null);
    setPeek(null);
  }, [clearTimers]);
  const leaveLater = useCallback(() => {
    clearTimers();
    timers.current.hide = window.setTimeout(clearHover, PEEK_LEAVE_DELAY);
  }, [clearTimers, clearHover]);
  const hover = useCallback<CanvasInteraction["hover"]>(
    (target, mode = "peek") => {
      if (!target) {
        leaveLater();
        return;
      }
      clearTimers();
      setHovered(target);
      setPeek(null);
      // Line hover only emphasizes the relationship; nodes and chips also open a peek.
      if (mode === "peek") {
        timers.current.show = window.setTimeout(() => setPeek(target), PEEK_DELAY);
      }
    },
    [clearTimers, leaveLater],
  );
  useEffect(() => clearTimers, [clearTimers]);
  // Escape closes the peek, or keeps a waiting one from opening, wherever focus is on the page,
  // since hovering leaves focus where it was. Only the peek goes: the highlight stays until the
  // pointer or focus leaves, so the timer that ends it once the pointer has left keeps running.
  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key !== "Escape") return;
      window.clearTimeout(timers.current.show);
      setPeek(null);
    }
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, []);

  // Every edit also records where the canvas places the nodes that have no position, in the same
  // undo step, so the automatic layout cannot rearrange the canvas afterwards. An edit that changes
  // nothing records nothing.
  const edit = useCallback(
    (apply: (current: FlowDocument) => FlowDocument, mergeKey?: string) =>
      onChange(keepLayout(apply), mergeKey),
    [onChange],
  );
  // A requested selection replaces the current one once the element is on the canvas; focus waits
  // until it is drawn, since an unmeasured node is hidden and React Flow draws a new edge a moment
  // after the canvas has it.
  const [handledSelect, setHandledSelect] = useState(selectRequest?.ticket);
  const [focusTarget, setFocusTarget] = useState<ElementRef | null>(null);
  if (selectRequest && selectRequest.ticket !== handledSelect) {
    const kind = selectRequest.kind ?? "node";
    const { id } = selectRequest;
    const present =
      kind === "node" ? nodes.some((node) => node.id === id) : edges.some((edge) => edge.id === id);
    if (present) {
      setHandledSelect(selectRequest.ticket);
      if (selectRequest.focus) setFocusTarget({ kind, id });
      setNodes((shown) =>
        shown.map((node) => {
          const selected = kind === "node" && node.id === id;
          return Boolean(node.selected) === selected ? node : { ...node, selected };
        }),
      );
      setEdges((shown) =>
        shown.map((edge) => {
          const selected = kind === "edge" && edge.id === id;
          return Boolean(edge.selected) === selected ? edge : { ...edge, selected };
        }),
      );
    }
  }
  useEffect(() => {
    if (!focusTarget) return;
    if (
      focusTarget.kind === "node" &&
      !nodes.find((node) => node.id === focusTarget.id)?.measured
    ) {
      return;
    }
    const selector = `.react-flow__${focusTarget.kind}[data-id="${CSS.escape(focusTarget.id)}"]`;
    let frame = 0;
    let tries = 0;
    const attempt = () => {
      const element = wrapper.current?.querySelector<HTMLElement | SVGElement>(selector);
      if (element || ++tries > 10) {
        setFocusTarget(null);
        element?.focus({ preventScroll: true });
        return;
      }
      frame = requestAnimationFrame(attempt);
    };
    attempt();
    return () => cancelAnimationFrame(frame);
  }, [focusTarget, nodes]);
  // While a node tool is in use, its ghost follows the pointer over the canvas, and a click
  // anywhere places the node there, centered on the click. It goes no further, so a node or a
  // chip under it does nothing. A press that pans the canvas is no click.
  const [ghostAt, setGhostAt] = useState<XYPosition | null>(null);
  if (!placingType && ghostAt) setGhostAt(null);
  const followPointer = (event: PointerEvent) => {
    const box = wrapper.current?.getBoundingClientRect();
    if (!placingType || !box) return;
    setGhostAt({ x: event.clientX - box.left, y: event.clientY - box.top });
  };
  const placeAt = (event: MouseEvent) => {
    if (!placingType) return;
    event.stopPropagation();
    const point = screenToFlowPosition({ x: event.clientX, y: event.clientY });
    onPlaceNode?.(placingType, { x: point.x - NODE_WIDTH / 2, y: point.y - NODE_HEIGHT / 2 });
  };
  // Edit mode records moves in the document. React Flow reports a drag as position changes marked
  // as dragging, then an unmarked one; an unmarked change without a drag is an arrow-key move. A
  // drag is one undo step; arrow-key moves of one node form one step until the selection or the
  // mode changes.
  const dragged = useRef(new Set<string>());
  const arrowRun = useRef<{ node: string; key: string } | null>(null);
  const runScope = useRef("");
  useEffect(() => {
    const scope = `${editing}|${selectionKey}`;
    if (runScope.current === scope) return;
    runScope.current = scope;
    arrowRun.current = null;
  });
  const handleNodesChange = useCallback(
    (changes: NodeChange<CanvasNode>[]) => {
      onNodesChange(changes);
      if (!editing) return;
      for (const change of changes) {
        if (change.type !== "position" || !change.position) continue;
        if (change.dragging) {
          dragged.current.add(change.id);
          continue;
        }
        let mergeKey: string | undefined;
        if (!dragged.current.delete(change.id)) {
          if (arrowRun.current?.node !== change.id) {
            arrowRuns += 1;
            arrowRun.current = { node: change.id, key: `arrows-${arrowRuns}` };
          }
          mergeKey = arrowRun.current.key;
        }
        const { id, position } = change;
        edit((current) => moveNode(current, id, position), mergeKey);
      }
    },
    [onNodesChange, editing, edit],
  );
  // Deleting a node also deletes its edges, which would otherwise point nowhere. Nothing asks for
  // confirmation; the workspace offers to undo the deletion instead. A boundary or a cluster is
  // deleted by the workspace, which the document panel shares.
  const deleteElement = useCallback(
    (target: ElementRef) => {
      clearHover();
      if (isGroupRef(target)) {
        onDeleteGroup?.(target);
        return;
      }
      if (target.kind === "edge") {
        edit((current) => deleteEdge(current, target.id));
        onDeleted({ kind: "edge" });
        return;
      }
      const edges = doc.edges.filter(
        (edge) => edge.from === target.id || edge.to === target.id,
      ).length;
      edit((current) => deleteNode(current, target.id));
      onDeleted({ kind: "node", edges });
    },
    [clearHover, doc, edit, onDeleted, onDeleteGroup],
  );
  // While editing, Delete removes the selected node, edge, boundary or cluster anywhere in the
  // workspace, and so does Backspace for keyboards without a Delete key. Text entry and dialogs
  // keep both keys.
  useEffect(() => {
    if (!editing || !selection) return;
    const target = selection;
    function onKeyDown(event: KeyboardEvent) {
      if (event.key !== "Delete" && event.key !== "Backspace") return;
      if (event.ctrlKey || event.metaKey || event.altKey || event.repeat) return;
      if (event.defaultPrevented || keepsEditingKeys(event.target)) return;
      event.preventDefault();
      deleteElement(target);
    }
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [editing, selection, deleteElement]);
  // Selecting an element closes its peek: the peek belongs to the unselected state, the panel to
  // the selection. Hovering the selected node or chip again reopens it.
  useEffect(() => {
    if (selectionKey) clearHover();
  }, [selectionKey, clearHover]);
  // The selection as it was before the current key press: the first Enter on a focused element
  // selects it (React Flow), Enter on an element that was already selected opens the panel.
  const selectedBefore = useRef<ElementRef | null>(null);
  useEffect(() => {
    selectedBefore.current = selection;
  }, [selection]);
  // A double-click, or Enter on the selected element, opens the panel on it, or in edit mode its
  // modal.
  const openElement = useCallback(
    (target: ElementRef) => {
      if (editing && target.kind === "node" && onEditNode) onEditNode(target.id);
      else if (editing && target.kind === "edge" && onEditEdge) onEditEdge(target.id);
      else if (editing && isGroupRef(target) && onEditGroup) onEditGroup(target);
      else onOpenDetail();
    },
    [editing, onEditNode, onEditEdge, onEditGroup, onOpenDetail],
  );

  useEffect(() => {
    const element = wrapper.current;
    if (!element) return;
    function onFocusIn(event: FocusEvent) {
      const target = elementAt(event.target);
      if (!target || !(event.target instanceof Element)) return;
      if (!event.target.matches(":focus-visible")) return;
      clearTimers();
      setHovered(target);
      setPeek(target);
    }
    function onFocusOut(event: FocusEvent) {
      if (elementAt(event.target)) clearHover();
    }
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        // React Flow ends a focused node's or edge's selection on Escape. Escape on the selected
        // tab or chip ends it here, and focus stays on the button.
        const own = ownTargetAt(event.target);
        if (own && sameRef(own, selectedBefore.current)) select(null);
        return;
      }
      if (event.key !== "Enter") return;
      const target = elementAt(event.target);
      // While a relationship tool is in use, Enter picks the focused node for it, and only that.
      // The key goes no further: once a pick ends the relationship the select tool is back by the
      // time React Flow would see the key, and it would select that node instead of the new edge.
      if (connectingTool) {
        if (target?.kind === "node") {
          event.preventDefault();
          event.stopPropagation();
          onConnectNode?.(target.id, "keyboard");
        }
        return;
      }
      if (target && sameRef(target, selectedBefore.current)) {
        event.preventDefault();
        openElement(target);
      }
    }
    element.addEventListener("focusin", onFocusIn);
    element.addEventListener("focusout", onFocusOut);
    element.addEventListener("keydown", onKeyDown);
    return () => {
      element.removeEventListener("focusin", onFocusIn);
      element.removeEventListener("focusout", onFocusOut);
      element.removeEventListener("keydown", onKeyDown);
    };
  }, [clearTimers, clearHover, select, openElement, connectingTool, onConnectNode]);

  // Hovering emphasizes the element's edges and neighbors; selecting fades everything else. A
  // cluster, selected in the document panel, does so for its channels as a boundary does for its
  // applications.
  const groups = useMemo(() => [...canvas.boundaries, ...canvas.clusters], [canvas]);
  const hoverRelated = useMemo(
    () => (hovered && !placingType ? relatedTo(hovered, edges, groups) : null),
    [hovered, placingType, edges, groups],
  );
  const selectionRelated = useMemo(
    () => (selection ? relatedTo(selection, edges, groups) : null),
    [selection, edges, groups],
  );

  const labeledNodes = useMemo(
    () =>
      nodes.map((node): CanvasNode => {
        // React Flow marks only draggable nodes "nopan". On a node that cannot be dragged, while
        // a node or relationship tool is in use or with dragging locked, a press would otherwise
        // pan the canvas and a double-click would zoom it, so the double-click would never reach
        // the node and a click that moves a pixel or two would count as a pan. The canvas pans
        // from empty spots only.
        const classes: string[] = ["nopan"];
        let focusable: boolean | undefined;
        if (connecting && candidates) {
          // While a relationship tool is in use, what it can take decides: the node it starts
          // from and the candidate under the pointer or the keyboard focus are ringed in ink, the
          // other candidates dashed, and the rest fades and leaves the tab order. The start stays
          // in it, so that a start picked with Enter keeps the focus.
          const hovering = hovered?.kind === "node" && hovered.id === node.id;
          if (node.id === connecting.source) classes.push("is-source");
          else if (!candidates.has(node.id)) classes.push("is-dimmed");
          else classes.push(hovering ? "is-target" : "is-candidate");
          focusable = node.id === connecting.source || candidates.has(node.id);
        } else {
          if (peek?.kind === "node" && peek.id === node.id) classes.push("is-peeked");
          else if (hoverRelated?.nodes.has(node.id)) classes.push("is-related");
          if (
            selectionRelated &&
            !selectionRelated.nodes.has(node.id) &&
            !hoverRelated?.nodes.has(node.id)
          ) {
            classes.push("is-dimmed");
          }
        }
        return {
          ...node,
          className: classes.join(" "),
          ...(focusable === undefined ? {} : { focusable }),
          ariaLabel: describeNode(node.data, t),
        };
      }),
    [nodes, peek, hoverRelated, selectionRelated, t, connecting, candidates, hovered],
  );
  const labeledEdges = useMemo(
    () =>
      edges.map((edge): CanvasEdge => {
        if (!edge.data) return edge;
        const related = !connecting && (hoverRelated?.edges.has(edge.id) ?? false);
        const dimmed =
          connecting !== null ||
          (!related && selectionRelated !== null && !selectionRelated.edges.has(edge.id));
        return {
          ...edge,
          data: { ...edge.data, emphasis: related ? "related" : dimmed ? "dimmed" : undefined },
          ariaLabel: describeEdge(edge.data, t),
        };
      }),
    [edges, hoverRelated, selectionRelated, t, connecting],
  );

  const interaction = useMemo<CanvasInteraction>(
    () => ({
      hover,
      select: (target) => {
        // While a tool is in use, chips and boundary tabs do nothing: a relationship tool takes
        // nodes only, and a node tool takes the click itself.
        if (toolInUse) return;
        select(target);
      },
      openDetail: (target) => {
        if (toolInUse) return;
        openElement(target);
      },
    }),
    [hover, select, openElement, toolInUse],
  );

  return (
    <CanvasInteractionProvider value={interaction}>
      <ReactFlow
        ref={wrapper}
        className={
          [editing ? "is-editing" : "", placingType ? "is-placing" : ""]
            .filter(Boolean)
            .join(" ") || undefined
        }
        nodes={labeledNodes}
        edges={labeledEdges}
        nodeTypes={nodeTypes}
        edgeTypes={edgeTypes}
        onNodesChange={handleNodesChange}
        onEdgesChange={onEdgesChange}
        onNodeMouseEnter={(_, node) => hover({ kind: "node", id: node.id })}
        onNodeMouseLeave={leaveLater}
        onEdgeMouseEnter={(_, edge) => hover({ kind: "edge", id: edge.id }, "highlight")}
        onEdgeMouseLeave={leaveLater}
        onNodeDragStart={clearHover}
        onMoveStart={clearHover}
        onPointerMove={followPointer}
        onPointerLeave={() => setGhostAt(null)}
        onClickCapture={placeAt}
        // A relationship tool takes clicks on nodes and on empty spots. Double-clicks do nothing
        // while a tool is in use, nor right after a relationship tool took the node; otherwise
        // edit mode opens a modal.
        onNodeClick={(event, node) => {
          if (!connecting) return;
          lastPick.current = { id: node.id, at: event.timeStamp };
          onConnectNode?.(node.id, "pointer");
        }}
        onPaneClick={() => {
          // React Flow leaves nodes and edges unselected on its own; a boundary or a cluster is no
          // React Flow element, so its selection ends here. A spot inside a region is the pane too.
          if (connecting) onConnectPane?.();
          else if (selection && isGroupRef(selection)) select(null);
        }}
        onNodeDoubleClick={(event, node) => {
          if (toolInUse) return;
          const pick = lastPick.current;
          if (pick?.id === node.id && event.timeStamp - pick.at < PICK_DOUBLE_CLICK) return;
          openElement({ kind: "node", id: node.id });
        }}
        onEdgeDoubleClick={(_, edge) => {
          if (toolInUse) return;
          openElement({ kind: "edge", id: edge.id });
        }}
        nodesDraggable={toolInUse ? false : draggable}
        elementsSelectable={!toolInUse}
        edgesFocusable={!toolInUse}
        nodesConnectable={false}
        deleteKeyCode={null}
        multiSelectionKeyCode={null}
        selectionKeyCode={null}
        fitView
        fitViewOptions={FIT_VIEW}
        minZoom={minZoom}
        maxZoom={1.8}
        proOptions={{ hideAttribution: true }}
        ariaLabelConfig={{
          "node.a11yDescription.default": nodeDescription,
          "node.a11yDescription.keyboardDisabled": nodeDescription,
          "node.a11yDescription.ariaLiveMessage": ({ x, y }) => t("nodeMoved", { x, y }),
          "edge.a11yDescription.default": t("edgeDescription"),
        }}
      >
        <Background gap={24} size={1} />
        <BoundaryLayer
          boundaries={canvas.boundaries}
          selected={selection?.kind === "boundary" ? selection.id : null}
          peeked={peek?.kind === "boundary" ? peek.id : null}
          inert={toolInUse !== null}
        />
        {/* No peek while a tool is in use: it would cover the candidates or the spot. */}
        <Peek target={toolInUse ? null : peek} boundaries={canvas.boundaries} />
        {editing && selection?.kind === "edge" ? (
          <SelectionToolbar
            anchor={`[data-edge-id="${CSS.escape(selection.id)}"]`}
            editLabel={t("editEdge")}
            deleteLabel={t("deleteEdge")}
            onEdit={onEditEdge ? () => onEditEdge(selection.id) : undefined}
            onDelete={() => deleteElement(selection)}
          />
        ) : null}
        {/* A boundary without members has no tab to put tools beside. */}
        {editing &&
        selection?.kind === "boundary" &&
        canvas.boundaries.some((boundary) => boundary.id === selection.id) ? (
          <SelectionToolbar
            anchor={`[data-boundary-id="${CSS.escape(selection.id)}"]`}
            editLabel={t("editBoundary")}
            deleteLabel={t("deleteBoundary")}
            onEdit={
              onEditGroup ? () => onEditGroup({ kind: "boundary", id: selection.id }) : undefined
            }
            onDelete={() => deleteElement(selection)}
          />
        ) : null}
        {placingType && ghostAt ? <NodeGhost type={placingType} at={ghostAt} /> : null}
        {placed ? (
          <ViewportPortal>
            <div
              className="node-ghost"
              style={{
                width: NODE_WIDTH,
                height: NODE_HEIGHT,
                transform: `translate(${placed.position.x}px, ${placed.position.y}px)`,
              }}
            >
              <KindLabel kind={placed.type} />
            </div>
          </ViewportPortal>
        ) : null}
        {editing && selection?.kind === "node" ? (
          // Edit mode puts the selected node's tools above it. "nopan" keeps a press on the
          // toolbar from moving the canvas.
          <NodeToolbar nodeId={selection.id} isVisible className="node-toolbar nopan">
            {onEditNode ? (
              <button
                type="button"
                className="node-toolbar-button"
                aria-label={t("editNode")}
                aria-haspopup="dialog"
                aria-keyshortcuts="Enter"
                title={`${t("editNode")} (Enter)`}
                onClick={() => onEditNode(selection.id)}
              >
                <svg viewBox="0 0 16 16" width="18" height="18" aria-hidden="true">
                  <path d="M10.9 2.6a1.5 1.5 0 0 1 2.1 2.1L5.6 12.1l-3 .9.9-3z" />
                  <path d="M9.6 3.9l2.1 2.1" />
                </svg>
              </button>
            ) : null}
            <button
              type="button"
              className="node-toolbar-button"
              aria-label={t("deleteNode")}
              aria-keyshortcuts="Delete Backspace"
              title={`${t("deleteNode")} (Delete)`}
              onClick={() => deleteElement(selection)}
            >
              <svg viewBox="0 0 16 16" width="18" height="18" aria-hidden="true">
                <path d="M2.5 4.5h11" />
                <path d="M6 4.5V3h4v1.5" />
                <path d="m4 4.5.7 9h6.6l.7-9" />
                <path d="M6.75 7v4M9.25 7v4" />
              </svg>
            </button>
          </NodeToolbar>
        ) : null}
      </ReactFlow>
    </CanvasInteractionProvider>
  );
}

/**
 * Renders a text placeholder on the server and on the first client render, then switches to
 * React Flow after mount whenever the canvas element itself is at least `minWidth` wide:
 * MIN_CANVAS_WIDTH, unless the page's frame supports small screens, as the share page's does.
 * The same width threshold applies in a column or an iframe.
 */
export function GraphCanvas({
  minWidth = MIN_CANVAS_WIDTH,
  ...props
}: GraphProps & { minWidth?: number | undefined }) {
  const { t } = useTranslation();
  const element = props.regionRef;
  const [canvasSupported, setCanvasSupported] = useState<boolean | null>(null);
  useEffect(() => {
    const target = element.current;
    if (!target) return;
    const update = (width: number) => setCanvasSupported(width >= minWidth);
    // Measure once right away; the observer's first notification waits for the next frame.
    update(target.getBoundingClientRect().width);
    const observer = new ResizeObserver((entries) => {
      for (const entry of entries) update(entry.contentRect.width);
    });
    observer.observe(target);
    return () => observer.disconnect();
  }, [element, minWidth]);

  return (
    <section
      ref={element}
      tabIndex={-1}
      className="graph-canvas"
      aria-label={t("graphRegion")}
      aria-describedby={canvasSupported ? "graph-help graph-keyboard-help" : undefined}
    >
      {canvasSupported ? (
        <InteractiveGraph {...props} />
      ) : (
        <div className="graph-placeholder">
          <p>{t("graphFallback")}</p>
        </div>
      )}
    </section>
  );
}
