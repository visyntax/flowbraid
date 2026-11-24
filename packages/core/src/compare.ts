import {
  defaultDocumentStatus,
  documentSchema,
  edgeSchema,
  type FlowDocument,
  type FlowEdge,
  type FlowGroup,
  type FlowNode,
  groupSchema,
  groupsOf,
  nodeSchema,
} from "./document";

/**
 * Comparison of two versions of a document, such as a snapshot and the document as it is now, or
 * the document and a plan for it. Nodes, edges, boundaries and clusters are paired by id: an id
 * only the later version has is added, one only the earlier version has is removed, and one both
 * have is changed when one of its properties differs. A changed id therefore shows as a removal
 * and an addition. Presentation is left out: a node's position and a boundary's or a cluster's
 * color.
 */

/** How an element differs between the two versions. */
export type ChangeKind = "added" | "removed" | "changed";

/**
 * A property whose value differs, with its value in each version, undefined where that version
 * has no such property. A document's `status` or a node's `external` left out reads as its default.
 * Metadata differs key by key: each key whose value differs is a change of its own.
 */
export type PropertyChange = {
  readonly property: string;
  /** The metadata key, for a change of the property `metadata`. */
  readonly key?: string;
  readonly before: unknown;
  readonly after: unknown;
};

export type ElementChange<T> =
  | { readonly kind: "added"; readonly id: string; readonly after: T }
  | { readonly kind: "removed"; readonly id: string; readonly before: T }
  | {
      readonly kind: "changed";
      readonly id: string;
      readonly before: T;
      readonly after: T;
      /** The properties that differ, in the format's order, then the ones it does not know. */
      readonly properties: readonly PropertyChange[];
    };

/**
 * What differs from the earlier version to the later one. Each list holds the added elements, then
 * the removed ones, then the changed ones; added and changed ones in the later version's order,
 * removed ones in the earlier version's.
 */
export type DocumentComparison = {
  /** The document's own properties that differ, in the format's order, then the ones it does not know. */
  readonly document: readonly PropertyChange[];
  readonly nodes: readonly ElementChange<FlowNode>[];
  readonly edges: readonly ElementChange<FlowEdge>[];
  readonly boundaries: readonly ElementChange<FlowGroup>[];
  readonly clusters: readonly ElementChange<FlowGroup>[];
};

/** How the properties of one kind of object are compared. */
type Rules = {
  /** The properties the format defines, in its order. */
  order: readonly string[];
  /** Properties left out: the id that pairs elements, presentation, and the document's lists. */
  skip: ReadonlySet<string>;
  /** What a property left out reads as, for the properties the format gives a default. */
  defaults: ReadonlyMap<string, unknown>;
  /** Lists compared as sets: their order and repeats carry no meaning. */
  sets: ReadonlySet<string>;
};

// Maps and sets rather than plain objects: a property may be named "__proto__", which looking it
// up in a plain object would take for the object's prototype.
const documentRules: Rules = {
  order: Object.keys(documentSchema.shape),
  skip: new Set(["nodes", "edges", "boundaries", "clusters"]),
  defaults: new Map<string, unknown>([["status", defaultDocumentStatus]]),
  sets: new Set(),
};

const nodeRules: Rules = {
  order: Object.keys(nodeSchema.shape),
  skip: new Set(["id", "position"]),
  defaults: new Map<string, unknown>([["external", false]]),
  sets: new Set(["tags"]),
};

const edgeRules: Rules = {
  order: Object.keys(edgeSchema.shape),
  skip: new Set(["id"]),
  defaults: new Map(),
  sets: new Set(["tags", "events"]),
};

const groupRules: Rules = {
  order: Object.keys(groupSchema.shape),
  skip: new Set(["id", "color"]),
  defaults: new Map(),
  sets: new Set(["tags"]),
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** The value of `object`'s own property `key`, never one it inherits. */
function own(object: object, key: string): unknown {
  return Object.hasOwn(object, key) ? (object as Record<string, unknown>)[key] : undefined;
}

/**
 * Whether two JSON values are the same: lists hold the same items in the same order, and objects
 * the same properties with the same values in any order.
 */
function sameJson(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (Array.isArray(a) || Array.isArray(b)) {
    return (
      Array.isArray(a) &&
      Array.isArray(b) &&
      a.length === b.length &&
      a.every((item, index) => sameJson(item, b[index]))
    );
  }
  if (!isRecord(a) || !isRecord(b)) return false;
  const keys = Object.keys(a);
  return (
    keys.length === Object.keys(b).length &&
    keys.every((key) => Object.hasOwn(b, key) && sameJson(a[key], b[key]))
  );
}

/** Whether two lists hold the same items, in any order and however often. */
function sameSet(a: unknown, b: unknown): boolean {
  if (!Array.isArray(a) || !Array.isArray(b)) return sameJson(a, b);
  const left = new Set(a);
  const right = new Set(b);
  return left.size === right.size && [...left].every((item) => right.has(item));
}

/** The keys of the two objects: the later one's in its order, then those only the earlier one has. */
function keysOf(before: object, after: object): string[] {
  return [...new Set([...Object.keys(after), ...Object.keys(before)])];
}

/** The metadata keys whose values differ. Metadata left out has no keys, as `{}` has none. */
function metadataChanges(before: unknown, after: unknown): PropertyChange[] {
  const earlier = isRecord(before) ? before : {};
  const later = isRecord(after) ? after : {};
  return keysOf(earlier, later).flatMap((key) => {
    const was = own(earlier, key);
    const is = own(later, key);
    return sameJson(was, is) ? [] : [{ property: "metadata", key, before: was, after: is }];
  });
}

/** The properties that differ between two versions of one object, by `rules`. */
function propertyChanges(before: object, after: object, rules: Rules): PropertyChange[] {
  const keys = keysOf(before, after);
  const known = rules.order.filter((key) => keys.includes(key));
  const unknown = keys.filter((key) => !rules.order.includes(key));
  return [...known, ...unknown].flatMap((property): PropertyChange[] => {
    if (rules.skip.has(property)) return [];
    const fallback = rules.defaults.get(property);
    const was = Object.hasOwn(before, property) ? own(before, property) : fallback;
    const is = Object.hasOwn(after, property) ? own(after, property) : fallback;
    if (property === "metadata") return metadataChanges(was, is);
    const same = rules.sets.has(property) ? sameSet(was, is) : sameJson(was, is);
    return same ? [] : [{ property, before: was, after: is }];
  });
}

/** Pairs the elements of two lists by id. Ids are unique in a document that passes validation. */
function compareElements<T extends { id: string }>(
  before: readonly T[],
  after: readonly T[],
  rules: Rules,
): ElementChange<T>[] {
  const earlier = new Map(before.map((element) => [element.id, element]));
  const later = new Map(after.map((element) => [element.id, element]));
  const added = after
    .filter((element) => !earlier.has(element.id))
    .map((element): ElementChange<T> => ({ kind: "added", id: element.id, after: element }));
  const removed = before
    .filter((element) => !later.has(element.id))
    .map((element): ElementChange<T> => ({ kind: "removed", id: element.id, before: element }));
  const changed = after.flatMap((element): ElementChange<T>[] => {
    const previous = earlier.get(element.id);
    if (previous === undefined) return [];
    const properties = propertyChanges(previous, element, rules);
    if (properties.length === 0) return [];
    return [{ kind: "changed", id: element.id, before: previous, after: element, properties }];
  });
  return [...added, ...removed, ...changed];
}

/**
 * What differs from `before` to `after`, two documents that pass the structure check.
 *
 * Values are compared as written, with these exceptions: a document's `status` left out is
 * `applied` and a node's `external` left out is `false`, the defaults the format gives; tags and
 * events are sets; metadata is compared key by key, in any key order. Lists of snippets and links,
 * and lists in metadata, keep their order. Properties the format does not know are compared too,
 * under their own names.
 */
export function compareDocuments(before: FlowDocument, after: FlowDocument): DocumentComparison {
  return {
    document: propertyChanges(before, after, documentRules),
    nodes: compareElements(before.nodes, after.nodes, nodeRules),
    edges: compareElements(before.edges, after.edges, edgeRules),
    boundaries: compareElements(
      groupsOf(before, "boundary"),
      groupsOf(after, "boundary"),
      groupRules,
    ),
    clusters: compareElements(groupsOf(before, "cluster"), groupsOf(after, "cluster"), groupRules),
  };
}
