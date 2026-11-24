import {
  documentSchema,
  type EdgeType,
  edgeTypes,
  endpointPatterns,
  type FlowDocument,
  type FlowEdge,
  type FlowGroup,
  type FlowNode,
  flowEdgeTypes,
  type GroupKind,
  groupCollections,
  groupsOf,
  type NodeType,
} from "./document";

/**
 * Edits of a document. Each returns a new document and leaves the given one untouched, so earlier
 * versions can serve as undo history. What an edit does not change, including properties unknown
 * to the format, is kept as it is, and an edit that changes nothing returns the given document.
 * The rules the canvas follows when it connects two nodes are here too.
 */

/** Canvas coordinates of a node's top-left corner. */
type Point = { x: number; y: number };

function placeNodes(
  doc: FlowDocument,
  pointOf: (node: FlowNode) => Point | undefined,
): FlowDocument {
  let changed = false;
  const nodes = doc.nodes.map((node) => {
    const point = pointOf(node);
    if (!point) return node;
    // The document records whole coordinates.
    const x = Math.round(point.x);
    const y = Math.round(point.y);
    if (node.position?.x === x && node.position.y === y) return node;
    changed = true;
    return { ...node, position: { ...node.position, x, y } };
  });
  return changed ? { ...doc, nodes } : doc;
}

/** Records the position of node `id`. */
export function moveNode(doc: FlowDocument, id: string, point: Point): FlowDocument {
  return placeNodes(doc, (node) => (node.id === id ? point : undefined));
}

/**
 * Records a position for every node that has none, taken from `points`: the layout the canvas
 * shows. Nodes without a position are laid out automatically, so adding or removing a node would
 * rearrange them; recording their positions first keeps the canvas as it was.
 */
export function freezePositions(
  doc: FlowDocument,
  points: ReadonlyMap<string, Point>,
): FlowDocument {
  return placeNodes(doc, (node) => (node.position === undefined ? points.get(node.id) : undefined));
}

/** Removes node `id` and the edges that start or end at it, which would otherwise point nowhere. */
export function deleteNode(doc: FlowDocument, id: string): FlowDocument {
  const nodes = doc.nodes.filter((node) => node.id !== id);
  if (nodes.length === doc.nodes.length) return doc;
  return { ...doc, nodes, edges: doc.edges.filter((edge) => edge.from !== id && edge.to !== id) };
}

/** Removes edge `id`. */
export function deleteEdge(doc: FlowDocument, id: string): FlowDocument {
  const edges = doc.edges.filter((edge) => edge.id !== id);
  return edges.length === doc.edges.length ? doc : { ...doc, edges };
}

/**
 * Lists are the same when they hold the same items in the same order. Objects, list items among
 * them, are the same only when they are the same object, so a caller that keeps an untouched
 * snippet, link or metadata object passes that object itself.
 */
function sameValue(a: unknown, b: unknown): boolean {
  if (Array.isArray(a) && Array.isArray(b)) {
    return a.length === b.length && a.every((item, index) => item === b[index]);
  }
  return a === b;
}

/**
 * `target` with `changes` applied: each property given is set, or removed when given as undefined.
 * Returns `target` itself when nothing changes.
 */
function applyChanges<T extends object>(target: T, changes: object): T {
  const current = target as Record<string, unknown>;
  const changed = Object.entries(changes).filter(([key, value]) =>
    value === undefined ? key in current : !sameValue(current[key], value),
  );
  if (changed.length === 0) return target;
  const next = { ...current, ...Object.fromEntries(changed) };
  return Object.fromEntries(Object.entries(next).filter(([, value]) => value !== undefined)) as T;
}

/** Adds `node` after the other nodes. Returns the given document when a node already has its id. */
export function addNode(doc: FlowDocument, node: FlowNode): FlowDocument {
  if (doc.nodes.some((existing) => existing.id === node.id)) return doc;
  return { ...doc, nodes: [...doc.nodes, node] };
}

/** The node properties the node modal changes, apart from the id. */
export type NodeChanges = Partial<
  Pick<
    FlowNode,
    | "type"
    | "name"
    | "platform"
    | "external"
    | "boundary"
    | "cluster"
    | "description"
    | "tags"
    | "notes"
    | "snippets"
    | "links"
    | "metadata"
  >
>;

/**
 * Changes node `id`: each property given is set, or removed when given as undefined. Properties
 * left out, including those unknown to the format, stay as they are.
 */
export function updateNode(doc: FlowDocument, id: string, changes: NodeChanges): FlowDocument {
  let changed = false;
  const nodes = doc.nodes.map((node) => {
    if (node.id !== id) return node;
    const next = applyChanges(node, changes);
    if (next !== node) changed = true;
    return next;
  });
  return changed ? { ...doc, nodes } : doc;
}

/**
 * Renames node `id` to `newId` together with the edges that start or end at it, which would
 * otherwise point nowhere. Edge ids are another namespace and stay. Returns the given document
 * when `newId` is empty or the current id, when no node has `id`, or when another node has `newId`.
 */
export function renameNode(doc: FlowDocument, id: string, newId: string): FlowDocument {
  if (newId === "" || newId === id) return doc;
  if (!doc.nodes.some((node) => node.id === id)) return doc;
  if (doc.nodes.some((node) => node.id === newId)) return doc;
  return {
    ...doc,
    nodes: doc.nodes.map((node) => (node.id === id ? { ...node, id: newId } : node)),
    edges: doc.edges.map((edge) =>
      edge.from === id || edge.to === id
        ? {
            ...edge,
            from: edge.from === id ? newId : edge.from,
            to: edge.to === id ? newId : edge.to,
          }
        : edge,
    ),
  };
}

/** The document properties the document modal changes. */
export type DocumentChanges = Partial<
  Pick<
    FlowDocument,
    "name" | "description" | "environment" | "asOf" | "status" | "notes" | "links" | "metadata"
  >
>;

/** The document's properties in the order the format lists them. */
const documentOrder: readonly string[] = Object.keys(documentSchema.shape);

/**
 * Changes the document's own properties: each one given is set, or removed when given as undefined.
 * One the document did not have goes where the format lists it, before the first property the
 * document has that comes later in the format, rather than after the nodes and edges. The others,
 * those unknown to the format included, keep their places.
 */
export function updateDocumentInfo(doc: FlowDocument, changes: DocumentChanges): FlowDocument {
  const next = applyChanges(doc, changes);
  const entries = Object.entries(next).filter(([key]) => Object.hasOwn(doc, key));
  const added = Object.entries(next).filter(([key]) => !Object.hasOwn(doc, key));
  if (added.length === 0) return next;
  for (const entry of added) {
    const rank = documentOrder.indexOf(entry[0]);
    const later = entries.findIndex(([key]) => documentOrder.indexOf(key) > rank);
    entries.splice(later === -1 ? entries.length : later, 0, entry);
  }
  return Object.fromEntries(entries) as FlowDocument;
}

/**
 * `text` made to follow the recommended id pattern: lowercased, every run of characters other
 * than a–z, 0–9, "." and "_" turned into one "-", and separators trimmed from both ends.
 */
function idBase(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9._]+/g, "-")
    .replace(/^[-._]+|[-._]+$/g, "");
}

/** `base`, or `base` with "-2", "-3" and so on added while `taken` has it. */
function uniqueId(base: string, taken: ReadonlySet<string>): string {
  let id = base;
  for (let suffix = 2; taken.has(id); suffix++) id = `${base}-${suffix}`;
  return id;
}

/**
 * An id for a new node named `name`, unique among the document's nodes. The name is lowercased,
 * every run of characters other than a–z, 0–9, "." and "_" becomes one "-", and separators are
 * trimmed from both ends. A name that leaves nothing, such as one written in Korean, gives the
 * node type instead. While another node has the id, "-2", "-3" and so on are added.
 */
export function suggestNodeId(doc: FlowDocument, name: string, type: NodeType): string {
  return uniqueId(idBase(name) || type, new Set(doc.nodes.map((node) => node.id)));
}

/** Adds `edge` after the other edges. Returns the given document when an edge already has its id. */
export function addEdge(doc: FlowDocument, edge: FlowEdge): FlowDocument {
  if (doc.edges.some((existing) => existing.id === edge.id)) return doc;
  return { ...doc, edges: [...doc.edges, edge] };
}

/** The edge properties the edge modal changes, apart from the id. */
export type EdgeChanges = Partial<
  Pick<
    FlowEdge,
    | "type"
    | "label"
    | "description"
    | "events"
    | "tags"
    | "notes"
    | "snippets"
    | "links"
    | "metadata"
  >
>;

/**
 * Changes edge `id`: each property given is set, or removed when given as undefined. Properties
 * left out, including the ends and those unknown to the format, stay as they are.
 */
export function updateEdge(doc: FlowDocument, id: string, changes: EdgeChanges): FlowDocument {
  let changed = false;
  const edges = doc.edges.map((edge) => {
    if (edge.id !== id) return edge;
    const next = applyChanges(edge, changes);
    if (next !== edge) changed = true;
    return next;
  });
  return changed ? { ...doc, edges } : doc;
}

/**
 * Renames edge `id` to `newId`. Nothing refers to an edge's id, so nothing else changes, and node
 * ids are another namespace. Returns the given document when `newId` is empty or the current id,
 * when no edge has `id`, or when another edge has `newId`.
 */
export function renameEdge(doc: FlowDocument, id: string, newId: string): FlowDocument {
  if (newId === "" || newId === id) return doc;
  if (!doc.edges.some((edge) => edge.id === id)) return doc;
  if (doc.edges.some((edge) => edge.id === newId)) return doc;
  return {
    ...doc,
    edges: doc.edges.map((edge) => (edge.id === id ? { ...edge, id: newId } : edge)),
  };
}

/**
 * An id for a new edge of `type` from node `from` to node `to`, unique among the document's edges:
 * "from-type-to", made to follow the recommended pattern the way `suggestNodeId` treats a name,
 * such as `order-service-publish-orders-created`. The type always survives, so the id is never
 * empty. While another edge has the id, "-2", "-3" and so on are added.
 */
export function suggestEdgeId(doc: FlowDocument, from: string, type: EdgeType, to: string): string {
  return uniqueId(idBase(`${from}-${type}-${to}`), new Set(doc.edges.map((edge) => edge.id)));
}

/**
 * Adds `group` after the other groups of `kind`. Returns the given document when one of them
 * already has its id.
 */
export function addGroup(doc: FlowDocument, kind: GroupKind, group: FlowGroup): FlowDocument {
  const groups = groupsOf(doc, kind);
  if (groups.some((existing) => existing.id === group.id)) return doc;
  return { ...doc, [groupCollections[kind]]: [...groups, group] };
}

/** The group properties the group modal changes, apart from the id. */
export type GroupChanges = Partial<
  Pick<FlowGroup, "name" | "description" | "tags" | "metadata" | "color">
>;

/**
 * Changes the group of `kind` with `id`: each property given is set, or removed when given as
 * undefined. Properties left out, including those unknown to the format, stay as they are.
 */
export function updateGroup(
  doc: FlowDocument,
  kind: GroupKind,
  id: string,
  changes: GroupChanges,
): FlowDocument {
  let changed = false;
  const groups = groupsOf(doc, kind).map((group) => {
    if (group.id !== id) return group;
    const next = applyChanges(group, changes);
    if (next !== group) changed = true;
    return next;
  });
  return changed ? { ...doc, [groupCollections[kind]]: groups } : doc;
}

/**
 * Removes the group of `kind` with `id` and the property of the nodes that name it, which would
 * otherwise point nowhere; the nodes themselves stay. The format allows an empty list, but removing
 * the last group of a kind leaves none behind, as saving does with tags.
 */
export function deleteGroup(doc: FlowDocument, kind: GroupKind, id: string): FlowDocument {
  const all = groupsOf(doc, kind);
  const groups = all.filter((group) => group.id !== id);
  if (groups.length === all.length) return doc;
  return applyChanges(doc, {
    nodes: doc.nodes.map((node) =>
      node[kind] === id ? applyChanges(node, { [kind]: undefined }) : node,
    ),
    [groupCollections[kind]]: groups.length > 0 ? groups : undefined,
  });
}

/**
 * Renames the group of `kind` with `id` to `newId` together with the property of the nodes that
 * name it, which would otherwise point nowhere. Node and edge ids and the other kind's ids are
 * other namespaces. Returns the given document when `newId` is empty or the current id, when no
 * group of the kind has `id`, or when another one has `newId`.
 */
export function renameGroup(
  doc: FlowDocument,
  kind: GroupKind,
  id: string,
  newId: string,
): FlowDocument {
  const groups = groupsOf(doc, kind);
  if (newId === "" || newId === id) return doc;
  if (!groups.some((group) => group.id === id)) return doc;
  if (groups.some((group) => group.id === newId)) return doc;
  return {
    ...doc,
    nodes: doc.nodes.map((node) => (node[kind] === id ? { ...node, [kind]: newId } : node)),
    [groupCollections[kind]]: groups.map((group) =>
      group.id === id ? { ...group, id: newId } : group,
    ),
  };
}

/**
 * An id for a new group of `kind` named `name`, unique among the document's groups of the kind,
 * made from the name the way `suggestNodeId` makes a node's. A name that leaves nothing gives the
 * kind, "boundary" or "cluster".
 */
export function suggestGroupId(doc: FlowDocument, kind: GroupKind, name: string): string {
  return uniqueId(idBase(name) || kind, new Set(groupsOf(doc, kind).map((group) => group.id)));
}

/**
 * Whether the canvas lets an edge of `type` start at a node of `nodeType`: where the format's
 * normal pattern starts it. Influence starts anywhere.
 */
export function canStartEdge(type: EdgeType, nodeType: NodeType): boolean {
  return type === "influence" || endpointPatterns[type].from.includes(nodeType);
}

/**
 * Whether the canvas lets an edge of `type` connect `from` to `to`: the format's normal endpoint
 * pattern, and never a node to itself except by influence, since validation reports any other
 * edge from a node to itself as a self-loop. Only route and request could otherwise do that.
 */
export function canConnect(
  type: EdgeType,
  from: Pick<FlowNode, "id" | "type">,
  to: Pick<FlowNode, "id" | "type">,
): boolean {
  if (type === "influence") return true;
  if (from.id === to.id) return false;
  const pattern = endpointPatterns[type];
  return pattern.from.includes(from.type) && pattern.to.includes(to.type);
}

/**
 * The types an edge from `from` to `to` may take when the canvas creates it or its type changes,
 * in the format's order: one flow type at most, or request between two applications, and
 * influence.
 */
export function edgeTypesBetween(
  from: Pick<FlowNode, "id" | "type">,
  to: Pick<FlowNode, "id" | "type">,
): EdgeType[] {
  return edgeTypes.filter((type) => canConnect(type, from, to));
}

/**
 * The flow type the two ends of an edge from `from` to `to` decide: publish from an application to
 * a topic or queue, subscribe from a topic or queue to an application, route from one topic, queue
 * or data store to another, write from an application to a data store, and read from a data store
 * to an application. Undefined when no flow connects them.
 */
export function flowTypeBetween(
  from: Pick<FlowNode, "id" | "type">,
  to: Pick<FlowNode, "id" | "type">,
): EdgeType | undefined {
  return flowEdgeTypes.find((type) => canConnect(type, from, to));
}
