import { graphlib, layout } from "@dagrejs/dagre";
import type { Edge, Node, XYPosition } from "@xyflow/react";
import {
  type ChangeKind,
  canConnect,
  canStartEdge,
  type EdgeType,
  type FlowDocument,
  type FlowNode,
  flowEdgeTypes,
  flowTypeBetween,
  freezePositions,
  type GroupKind,
  groupCollections,
  groupsOf,
  joinsGroup,
  type NodeType,
  type PaletteColor,
  type ValidationIssue,
} from "flowbraid";
import type { ElementExtras } from "./describe";
import { issuesFor } from "./issues";
import { paletteColorOf } from "./palette";

/**
 * Presentation model: maps a core document to React Flow nodes and edges.
 * Coordinates, selection and zoom are screen state and are never written back to the document here.
 */

/** Estimated node size before measurement; width matches the app card in node-appearance.css. */
export const NODE_WIDTH = 224;
export const NODE_HEIGHT = 96;

export type LayoutDirection = "horizontal" | "vertical";

/** A node, edge, boundary or cluster of the document, addressed by kind and id. */
export type ElementRef = { kind: "node" | "edge" | GroupKind; id: string };

/** A boundary or a cluster of the document. */
export type GroupRef = { kind: GroupKind; id: string };

export function isGroupRef(target: ElementRef): target is GroupRef {
  return target.kind === "boundary" || target.kind === "cluster";
}

/** Interaction emphasis: connected to the hovered element, or unrelated to the selected one. */
export type Emphasis = "related" | "dimmed";

/**
 * How an element differs in the comparison the canvas draws, of two versions of a document: added,
 * removed or changed, and for a changed one the properties that differ, in the format's order and
 * each once.
 */
export type ChangeMark = { kind: ChangeKind; properties: readonly string[] };

/** The change marks of a comparison, by the kind and the id of the element. */
export type ChangeMarks = Readonly<Record<ElementRef["kind"], ReadonlyMap<string, ChangeMark>>>;

/**
 * A boundary or a cluster as the canvas knows it: the nodes in `members`, its color and, for the
 * region and the peek a boundary has, what they show. `index` is its place in the document's
 * array of its kind.
 */
export type CanvasGroup = {
  kind: GroupKind;
  id: string;
  index: number;
  name: string;
  color: PaletteColor;
  description: string | undefined;
  tags: readonly string[];
  issues: readonly ValidationIssue[];
  members: readonly string[];
  /** How it differs in the comparison the canvas draws, if it does. */
  change: ChangeMark | undefined;
};

/** The group a node belongs to, as its card, its peek and its accessible name show it. */
export type GroupMark = { id: string; name: string; color: PaletteColor };

export type CanvasNodeData = ElementExtras & {
  kind: NodeType;
  name: string;
  platform: string | undefined;
  external: boolean;
  issues: readonly ValidationIssue[];
  /**
   * The boundary an application or a data store belongs to; channels and the others outside any
   * have none.
   */
  boundary: GroupMark | undefined;
  /** The cluster a channel belongs to; other nodes and channels outside any have none. */
  cluster: GroupMark | undefined;
  /** How it differs in the comparison the canvas draws, if it does. */
  change: ChangeMark | undefined;
};
export type CanvasNode = Node<CanvasNodeData, "flow">;

export type CanvasEdgeLabel = {
  id: string;
  from: string;
  to: string;
  fromName: string;
  toName: string;
  kind: EdgeType;
  label: string | undefined;
  events: readonly string[] | undefined;
  warnings: number;
  change: ChangeMark | undefined;
};

export type CanvasEdgeData = ElementExtras & {
  kind: EdgeType;
  label: string | undefined;
  events: readonly string[] | undefined;
  fromName: string;
  toName: string;
  fromKind: NodeType;
  toKind: NodeType;
  issues: readonly ValidationIssue[];
  /** Order in the displayed label groups and count among edges of the same node pair. */
  parallelIndex: number;
  parallelCount: number;
  /** Shared labels for this node pair, rendered together by its first edge. */
  labels: readonly CanvasEdgeLabel[];
  /** Index among self-loops on the same node; undefined for ordinary edges. */
  loopIndex: number | undefined;
  /** Set by the canvas while an element is hovered or selected; never part of the document. */
  emphasis: Emphasis | undefined;
  /** How it differs in the comparison the canvas draws, if it does. */
  change: ChangeMark | undefined;
};
export type CanvasEdge = Edge<CanvasEdgeData, "flow">;

export type CanvasModel = {
  nodes: CanvasNode[];
  edges: CanvasEdge[];
  /** The boundaries with at least one member on the canvas, which it draws as regions. */
  boundaries: CanvasGroup[];
  /** The clusters with at least one member on the canvas, whose cards show them. */
  clusters: CanvasGroup[];
};

/** Room between a boundary's edge and the nodes in it, in flow coordinates. */
export const BOUNDARY_PADDING = 28;
/** Extra room above the nodes for the boundary's name. */
export const BOUNDARY_LABEL_SPACE = 30;

/**
 * Layered layout (dagre) for documents where some nodes have no recorded position.
 * Deterministic for the same input. Returns top-left coordinates in React Flow space.
 */
export function autoLayout(
  doc: FlowDocument,
  direction: LayoutDirection,
): ReadonlyMap<string, XYPosition> {
  const graph = new graphlib.Graph({ multigraph: true });
  graph.setGraph({
    rankdir: direction === "vertical" ? "TB" : "LR",
    nodesep: 64,
    ranksep: 176,
    marginx: 0,
    marginy: 0,
  });
  graph.setDefaultEdgeLabel(() => ({}));

  // Use array indices to keep the layout stable when only the document's ids change.
  // With document ids, graphlib can visit "2" before "10" even if "10" comes first in the array.
  const internalIds = new Map(doc.nodes.map((node, index) => [node.id, `n${index}`]));
  for (const internalId of internalIds.values()) {
    graph.setNode(internalId, { width: NODE_WIDTH, height: NODE_HEIGHT });
  }
  for (const [index, edge] of doc.edges.entries()) {
    const from = internalIds.get(edge.from);
    const to = internalIds.get(edge.to);
    if (!from || !to || from === to) continue;
    graph.setEdge(from, to, {}, `e${index}`);
  }
  layout(graph);

  const positions = new Map<string, XYPosition>();
  for (const [id, internalId] of internalIds) {
    const placed = graph.node(internalId);
    positions.set(id, {
      x: (placed?.x ?? 0) - NODE_WIDTH / 2,
      y: (placed?.y ?? 0) - NODE_HEIGHT / 2,
    });
  }
  return positions;
}

/** The direction the canvas lays out the nodes that have no recorded position. */
export const CANVAS_DIRECTION: LayoutDirection = "horizontal";

/**
 * Where the canvas places every node: its recorded position, or the automatic layout when it has
 * none. Freezing these positions into the document keeps the canvas as it is.
 */
export function placedPositions(
  doc: FlowDocument,
  direction: LayoutDirection,
): Map<string, XYPosition> {
  const layout = doc.nodes.some((node) => node.position === undefined)
    ? autoLayout(doc, direction)
    : undefined;
  return new Map(
    doc.nodes.map((node) => [
      node.id,
      node.position
        ? { x: node.position.x, y: node.position.y }
        : (layout?.get(node.id) ?? { x: 0, y: 0 }),
    ]),
  );
}

/**
 * `edit` as one step that keeps the canvas as it is: when the edit changes the document, the
 * nodes without a position first get the place the canvas shows them at, so the automatic layout
 * cannot rearrange them afterwards. An edit that changes nothing records nothing.
 */
export function keepLayout(
  edit: (doc: FlowDocument) => FlowDocument,
  direction: LayoutDirection = CANVAS_DIRECTION,
): (doc: FlowDocument) => FlowDocument {
  return (doc) =>
    edit(doc) === doc ? doc : edit(freezePositions(doc, placedPositions(doc, direction)));
}

/** A box on the canvas, in flow coordinates. */
export type Box = { x: number; y: number; width: number; height: number };

/**
 * `next`, the document the code modal saves over `shown`, placed so that the canvas keeps what it
 * shows, as `keepLayout` does for the canvas's own edits. A node `next` leaves without a position
 * gets the place the canvas shows it at in `shown`; a new one, or one whose id changed, gets the
 * place the automatic layout gives it in `next`, moved down and to the right while it would overlap
 * another node. A position the text gives stays.
 */
export function keepCodeLayout(
  shown: FlowDocument,
  next: FlowDocument,
  direction: LayoutDirection = CANVAS_DIRECTION,
): FlowDocument {
  if (next.nodes.every((node) => node.position !== undefined)) return next;
  const before = placedPositions(shown, direction);
  const placed = new Map<string, XYPosition>();
  for (const node of next.nodes) {
    const point = node.position ?? before.get(node.id);
    if (point) placed.set(node.id, point);
  }
  const layout = placedPositions(next, direction);
  const size = { width: NODE_WIDTH, height: NODE_HEIGHT };
  const boxes: Box[] = [...placed.values()].map((point) => ({ ...point, ...size }));
  for (const node of next.nodes) {
    if (placed.has(node.id)) continue;
    const spot = freeSpot(layout.get(node.id) ?? { x: 0, y: 0 }, size, boxes);
    placed.set(node.id, spot);
    boxes.push({ ...spot, ...size });
  }
  return freezePositions(next, placed);
}

/** Space kept between a new node and the nodes around it. */
const SPOT_GAP = 16;

/**
 * Where a new node of `size` goes when it should have its top-left corner at `point`: there,
 * unless it would overlap one of `boxes` (with a small gap around them). Then it moves down and to
 * the right, `step` at a time, to the first spot that overlaps none. When `tries` steps find
 * nothing free, the node stays at `point`.
 */
export function freeSpot(
  point: XYPosition,
  size: { width: number; height: number },
  boxes: readonly Box[],
  step = 32,
  tries = 20,
): XYPosition {
  for (let index = 0; index <= tries; index++) {
    const x = point.x + index * step;
    const y = point.y + index * step;
    const overlaps = boxes.some(
      (box) =>
        x < box.x + box.width + SPOT_GAP &&
        x + size.width + SPOT_GAP > box.x &&
        y < box.y + box.height + SPOT_GAP &&
        y + size.height + SPOT_GAP > box.y,
    );
    if (!overlaps) return { x, y };
  }
  return point;
}

/** Largest gap between parallel edges of the same node pair. */
export const PARALLEL_GAP = 24;

/**
 * Sideways offset of edge `index` among `count` parallel edges between the same nodes.
 * The gap shrinks so that every edge stays within `limit`, the largest usable offset.
 */
export function parallelOffset(index: number, count: number, limit: number): number {
  if (count <= 1) return 0;
  const gap = Math.min(PARALLEL_GAP, (2 * Math.max(0, limit)) / (count - 1));
  return (index - (count - 1) / 2) * gap;
}

function pairKey(a: string, b: string): string {
  return JSON.stringify(a <= b ? [a, b] : [b, a]);
}

type CommonElement = FlowDocument["nodes"][number] | FlowDocument["edges"][number];

function extrasOf(element: CommonElement, issues: readonly ValidationIssue[]): ElementExtras {
  return {
    description: element.description,
    tags: element.tags ?? [],
    hasNotes: element.notes !== undefined && element.notes.trim().length > 0,
    snippetCount: element.snippets?.length ?? 0,
    linkCount: element.links?.length ?? 0,
    warnings: issues.length,
  };
}

/**
 * Builds canvas nodes and edges. Recorded positions win; nodes without one receive
 * automatic layout coordinates. Edges whose endpoints are missing are not drawn. Validation
 * issues, when given, are attached to the element their path points at, and so are the marks of
 * a comparison (canvas-comparison.ts).
 */
export function buildCanvas(
  doc: FlowDocument,
  direction: LayoutDirection,
  issues: readonly ValidationIssue[] = [],
  changes?: ChangeMarks,
): CanvasModel {
  const nodeIds = new Set(doc.nodes.map((node) => node.id));
  const positions = placedPositions(doc, direction);

  // Only applications and data stores belong to a boundary and only channels to a cluster; a node
  // naming a group it cannot belong to is a warning and stays outside it.
  const markers = (kind: GroupKind) => {
    const marks = new Map(
      groupsOf(doc, kind).map((group, index): [string, GroupMark] => [
        group.id,
        { id: group.id, name: group.name, color: paletteColorOf(group.color, index) },
      ]),
    );
    return (node: FlowNode): GroupMark | undefined => {
      const id = node[kind];
      return id !== undefined && joinsGroup(kind, node.type) ? marks.get(id) : undefined;
    };
  };
  const boundaryOf = markers("boundary");
  const clusterOf = markers("cluster");
  const canvasGroups = (kind: GroupKind, markOf: (node: FlowNode) => GroupMark | undefined) =>
    groupsOf(doc, kind)
      .map(
        (group, index): CanvasGroup => ({
          kind,
          id: group.id,
          index,
          name: group.name,
          color: paletteColorOf(group.color, index),
          description: group.description,
          tags: group.tags ?? [],
          issues: issuesFor(issues, groupCollections[kind], index),
          members: doc.nodes.filter((node) => markOf(node)?.id === group.id).map((node) => node.id),
          change: changes?.[kind].get(group.id),
        }),
      )
      .filter((group) => group.members.length > 0);

  const drawable = doc.edges.filter((edge) => nodeIds.has(edge.from) && nodeIds.has(edge.to));
  const nodes: CanvasNode[] = doc.nodes.map((node, index) => {
    const nodeIssues = issuesFor(issues, "nodes", index);
    return {
      id: node.id,
      type: "flow",
      position: positions.get(node.id) ?? { x: 0, y: 0 },
      data: {
        ...extrasOf(node, nodeIssues),
        kind: node.type,
        name: node.name,
        platform: node.platform,
        external: node.external === true,
        issues: nodeIssues,
        boundary: boundaryOf(node),
        cluster: clusterOf(node),
        change: changes?.node.get(node.id),
      },
    };
  });

  const nodeById = new Map(doc.nodes.map((node) => [node.id, node]));
  const edgeIndex = new Map(doc.edges.map((edge, index) => [edge.id, index]));
  const extrasById = new Map(
    drawable.map((edge) => [
      edge.id,
      extrasOf(edge, issuesFor(issues, "edges", edgeIndex.get(edge.id) ?? -1)),
    ]),
  );
  const labelGroups = new Map<string, CanvasEdgeLabel[]>();
  for (const edge of drawable) {
    const key = pairKey(edge.from, edge.to);
    const labels = labelGroups.get(key) ?? [];
    labels.push({
      id: edge.id,
      from: edge.from,
      to: edge.to,
      fromName: nodeById.get(edge.from)?.name ?? edge.from,
      toName: nodeById.get(edge.to)?.name ?? edge.to,
      kind: edge.type,
      label: edge.label,
      events: edge.events,
      warnings: extrasById.get(edge.id)?.warnings ?? 0,
      change: changes?.edge.get(edge.id),
    });
    labelGroups.set(key, labels);
  }
  // EdgeLabels groups directions in first-seen order. Use that same order for the lines,
  // even when forward and backward relationships are interleaved in the document.
  const parallelIndices = new Map<string, number>();
  for (const labels of labelGroups.values()) {
    const firstFrom = labels[0]?.from;
    labels.sort((a, b) => Number(a.from !== firstFrom) - Number(b.from !== firstFrom));
    for (const [index, label] of labels.entries()) parallelIndices.set(label.id, index);
  }
  const edges: CanvasEdge[] = drawable.map((edge) => {
    const key = pairKey(edge.from, edge.to);
    const parallelIndex = parallelIndices.get(edge.id) ?? 0;
    const from = nodeById.get(edge.from);
    const to = nodeById.get(edge.to);
    const edgeIssues = issuesFor(issues, "edges", edgeIndex.get(edge.id) ?? -1);
    return {
      id: edge.id,
      type: "flow",
      source: edge.from,
      target: edge.to,
      data: {
        ...(extrasById.get(edge.id) ?? extrasOf(edge, edgeIssues)),
        kind: edge.type,
        label: edge.label,
        events: edge.events,
        fromName: from?.name ?? edge.from,
        toName: to?.name ?? edge.to,
        fromKind: from?.type ?? "app",
        toKind: to?.type ?? "app",
        issues: edgeIssues,
        parallelIndex,
        parallelCount: labelGroups.get(key)?.length ?? 1,
        labels: labelGroups.get(key) ?? [],
        loopIndex: edge.from === edge.to ? parallelIndex : undefined,
        emphasis: undefined,
        change: changes?.edge.get(edge.id),
      },
    };
  });

  return {
    nodes,
    edges,
    boundaries: canvasGroups("boundary", boundaryOf),
    clusters: canvasGroups("cluster", clusterOf),
  };
}

/** The box around a boundary's members, with room for its name above them. */
export function boundaryBox(members: readonly Box[]): Box | undefined {
  if (members.length === 0) return undefined;
  const left = Math.min(...members.map((box) => box.x));
  const top = Math.min(...members.map((box) => box.y));
  const right = Math.max(...members.map((box) => box.x + box.width));
  const bottom = Math.max(...members.map((box) => box.y + box.height));
  return {
    x: left - BOUNDARY_PADDING,
    y: top - BOUNDARY_PADDING - BOUNDARY_LABEL_SPACE,
    width: right - left + 2 * BOUNDARY_PADDING,
    height: bottom - top + 2 * BOUNDARY_PADDING + BOUNDARY_LABEL_SPACE,
  };
}

/**
 * Nodes rebuilt from a changed document, keeping what React Flow added to the shown ones: the
 * measured size, without which a node hides until it is measured again, and the selection.
 * Positions come from the rebuilt nodes. Renaming keeps a node at its index, so a new id where the
 * shown node's id is gone from the document is the same node renamed, and keeps them as well.
 */
export function carryOverNodes(next: CanvasNode[], shown: readonly CanvasNode[]): CanvasNode[] {
  const shownById = new Map(shown.map((node) => [node.id, node]));
  const nextIds = new Set(next.map((node) => node.id));
  return next.map((node, index) => {
    const atIndex = shown[index];
    const before =
      shownById.get(node.id) ?? (atIndex && !nextIds.has(atIndex.id) ? atIndex : undefined);
    return {
      ...node,
      ...(before?.measured ? { measured: before.measured } : {}),
      ...(before?.selected ? { selected: true } : {}),
    };
  });
}

/** Edges rebuilt from a changed document, keeping the selection of the shown ones. */
export function carryOverEdges(next: CanvasEdge[], shown: readonly CanvasEdge[]): CanvasEdge[] {
  const selected = new Set(shown.filter((edge) => edge.selected).map((edge) => edge.id));
  return next.map((edge) => (selected.has(edge.id) ? { ...edge, selected: true } : edge));
}

/**
 * The relationship tools: flow, whose type the two nodes it connects decide (publish, subscribe,
 * route, write or read), request and influence.
 */
export const relationTools = ["flow", "request", "influence"] as const;
export type RelationTool = (typeof relationTools)[number];

export function isRelationTool(tool: string): tool is RelationTool {
  return (relationTools as readonly string[]).includes(tool);
}

/** A relationship tool in use and, once picked, the node the relationship starts at. */
export type ConnectState = { tool: RelationTool; source?: string | undefined };

/** Whether `tool` can start a relationship at a node of `nodeType`. */
export function canStartRelation(tool: RelationTool, nodeType: NodeType): boolean {
  return tool === "flow"
    ? flowEdgeTypes.some((type) => canStartEdge(type, nodeType))
    : canStartEdge(tool, nodeType);
}

/**
 * The type of the edge `tool` makes from `from` to `to`, by the format's normal endpoint
 * patterns; undefined when it cannot connect them.
 */
export function relationTypeBetween(
  tool: RelationTool,
  from: Pick<FlowNode, "id" | "type">,
  to: Pick<FlowNode, "id" | "type">,
): EdgeType | undefined {
  if (tool === "flow") return flowTypeBetween(from, to);
  return canConnect(tool, from, to) ? tool : undefined;
}

/**
 * The nodes a relationship tool can take next: where it can start or, once the start is picked,
 * where it can end.
 */
export function connectCandidates(doc: FlowDocument, connect: ConnectState): Set<string> {
  const source = connect.source ? doc.nodes.find((node) => node.id === connect.source) : undefined;
  return new Set(
    doc.nodes
      .filter((node) =>
        source
          ? relationTypeBetween(connect.tool, source, node) !== undefined
          : canStartRelation(connect.tool, node.type),
      )
      .map((node) => node.id),
  );
}

/**
 * The nodes and edges connected to `target`: itself, its edges and the nodes at their ends. A
 * boundary or a cluster counts as its members together, so it brings their edges and neighbors.
 */
export function relatedTo(
  target: ElementRef,
  edges: readonly CanvasEdge[],
  groups: readonly CanvasGroup[] = [],
): { nodes: Set<string>; edges: Set<string> } {
  const nodes = new Set<string>();
  const related = new Set<string>();
  if (target.kind !== "edge") {
    const centers = new Set(
      target.kind === "node"
        ? [target.id]
        : (groups.find((group) => group.kind === target.kind && group.id === target.id)?.members ??
            []),
    );
    for (const id of centers) nodes.add(id);
    for (const edge of edges) {
      if (!centers.has(edge.source) && !centers.has(edge.target)) continue;
      related.add(edge.id);
      nodes.add(edge.source);
      nodes.add(edge.target);
    }
  } else {
    const edge = edges.find((candidate) => candidate.id === target.id);
    if (edge) {
      related.add(edge.id);
      nodes.add(edge.source);
      nodes.add(edge.target);
    }
  }
  return { nodes, edges: related };
}
