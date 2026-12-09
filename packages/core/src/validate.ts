import {
  carriesEvents,
  documentFormat,
  documentProperties,
  documentStatuses,
  edgeProperties,
  edgeTypes,
  endpointPatterns,
  type FlowDocument,
  type GroupKind,
  groupCollections,
  groupKinds,
  groupProperties,
  groupsOf,
  isMetadataValue,
  isPaletteColor,
  joinsGroup,
  linkProperties,
  type NodeType,
  nodeProperties,
  nodeTypes,
  paletteColors,
  positionProperties,
  snippetProperties,
  supportedVersions,
} from "./document";
import type { IssuePath, ValidationIssue } from "./issues";

export type StructureResult = {
  /** The input itself, typed, when no structure error was found. */
  document: FlowDocument | undefined;
  issues: ValidationIssue[];
};

export type ValidationResult = {
  /** The typed document when the structure is valid, even if reference errors exist. */
  document: FlowDocument | undefined;
  issues: ValidationIssue[];
  /** True when no error-severity issue exists. Warnings do not affect validity. */
  valid: boolean;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** Checks the value at `path`, which is undefined where a property is absent, and adds its issues. */
type Check = (value: unknown, path: IssuePath, issues: ValidationIssue[]) => void;

function invalidType(path: IssuePath, expected: string): ValidationIssue {
  return {
    severity: "error",
    code: "invalid-type",
    path,
    expected,
    message: `Expected ${expected}.`,
  };
}

/** Adds `issue` for a value a check refuses, or a missing property when the property is absent. */
function refuse(
  value: unknown,
  path: IssuePath,
  issues: ValidationIssue[],
  issue: ValidationIssue,
): void {
  const property = path[path.length - 1];
  if (value !== undefined || typeof property !== "string") {
    issues.push(issue);
    return;
  }
  issues.push({
    severity: "error",
    code: "missing-property",
    path,
    property,
    message: `Missing required property "${property}".`,
  });
}

/** A value of the type `expected` names, which `accepts` tells. */
function ofType(expected: string, accepts: (value: unknown) => boolean): Check {
  return (value, path, issues) => {
    if (!accepts(value)) refuse(value, path, issues, invalidType(path, expected));
  };
}

const string = ofType("string", (value) => typeof value === "string");
const boolean = ofType("boolean", (value) => typeof value === "boolean");
const number = ofType("number", (value) => typeof value === "number" && Number.isFinite(value));

/** A whole number. Whether it is a version this package reads is checked after the structure. */
const integer: Check = (value, path, issues) => {
  number(value, path, issues);
  if (typeof value === "number" && Number.isFinite(value) && !Number.isInteger(value)) {
    issues.push(invalidType(path, "integer"));
  }
};

/** One of `values`. */
function oneOf(values: readonly string[]): Check {
  return (value, path, issues) => {
    if (typeof value === "string" && values.includes(value)) return;
    refuse(value, path, issues, {
      severity: "error",
      code: "invalid-value",
      path,
      expected: values,
      message: `Expected ${values.map((expected) => JSON.stringify(expected)).join(" or ")}.`,
    });
  };
}

/** `check`, for a property that may be absent. */
function optional(check: Check): Check {
  return (value, path, issues) => {
    if (value !== undefined) check(value, path, issues);
  };
}

function emptyValue(path: IssuePath, message: string): ValidationIssue {
  return { severity: "error", code: "empty-value", path, message };
}

/** A string with at least one character. */
const nonEmptyString: Check = (value, path, issues) => {
  if (typeof value !== "string") refuse(value, path, issues, invalidType(path, "string"));
  else if (value.length === 0) issues.push(emptyValue(path, "Must not be empty."));
};

/** A list whose items each pass `item`. */
function listOf(item: Check): Check {
  return (value, path, issues) => {
    if (!Array.isArray(value)) {
      refuse(value, path, issues, invalidType(path, "array"));
      return;
    }
    for (const [index, entry] of value.entries()) item(entry, [...path, index], issues);
  };
}

/** A list with at least one item, each passing `item`. */
function nonEmptyListOf(item: Check): Check {
  const list = listOf(item);
  return (value, path, issues) => {
    list(value, path, issues);
    if (Array.isArray(value) && value.length === 0) {
      issues.push(emptyValue(path, "Must contain at least one item."));
    }
  };
}

/**
 * An object whose properties pass their checks, taken in the order of `properties`. Properties the
 * format does not define pass as they are.
 */
function object<Property extends string>(
  properties: readonly Property[],
  checks: Record<Property, Check>,
): Check {
  return (value, path, issues) => {
    if (!isRecord(value)) {
      refuse(value, path, issues, invalidType(path, "object"));
      return;
    }
    for (const property of properties) {
      checks[property](value[property], [...path, property], issues);
    }
  };
}

/**
 * Metadata: an object whose values are strings or lists of strings, checked in its key order. The
 * key "__proto__", which JSON.parse keeps as an own property, is a key like any other.
 */
const metadata: Check = (value, path, issues) => {
  if (!isRecord(value)) {
    refuse(value, path, issues, invalidType(path, "object"));
    return;
  }
  for (const [key, entry] of Object.entries(value)) {
    if (!isMetadataValue(entry)) issues.push(invalidType([...path, key], "string | string[]"));
  }
};

const snippet = object(snippetProperties, {
  title: optional(string),
  language: optional(string),
  code: nonEmptyString,
});

const link = object(linkProperties, { title: optional(string), url: nonEmptyString });

const position = object(positionProperties, { x: number, y: number });

/** The properties nodes and edges share. */
const common = {
  description: optional(string),
  notes: optional(string),
  snippets: optional(listOf(snippet)),
  links: optional(listOf(link)),
  tags: optional(listOf(string)),
  metadata: optional(metadata),
};

const node = object(nodeProperties, {
  id: nonEmptyString,
  type: oneOf(nodeTypes),
  name: nonEmptyString,
  platform: optional(string),
  external: optional(boolean),
  boundary: optional(string),
  cluster: optional(string),
  position: optional(position),
  ...common,
});

const edge = object(edgeProperties, {
  id: nonEmptyString,
  from: nonEmptyString,
  to: nonEmptyString,
  type: oneOf(edgeTypes),
  label: optional(string),
  events: optional(nonEmptyListOf(nonEmptyString)),
  ...common,
});

const group = object(groupProperties, {
  id: nonEmptyString,
  name: nonEmptyString,
  description: optional(string),
  tags: optional(listOf(string)),
  metadata: optional(metadata),
  color: optional(string),
});

const flowDocument = object(documentProperties, {
  format: oneOf([documentFormat]),
  version: integer,
  name: optional(string),
  description: optional(string),
  environment: optional(string),
  asOf: optional(string),
  status: optional(oneOf(documentStatuses)),
  notes: optional(string),
  links: optional(listOf(link)),
  metadata: optional(metadata),
  nodes: listOf(node),
  edges: listOf(edge),
  boundaries: optional(listOf(group)),
  clusters: optional(listOf(group)),
});

function checkVersion(version: unknown): ValidationIssue[] {
  if (typeof version !== "number" || !Number.isInteger(version)) return [];
  if (supportedVersions.includes(version)) return [];
  return [
    {
      severity: "error",
      code: "unsupported-version",
      path: ["version"],
      version,
      supported: supportedVersions,
      message: `Unsupported version ${version}. Supported versions: ${supportedVersions.join(", ")}.`,
    },
  ];
}

/** The document property that lists each kind of element with an id. */
const collections = { node: "nodes", edge: "edges", ...groupCollections } as const;

function findDuplicateIds(list: unknown, kind: keyof typeof collections): ValidationIssue[] {
  if (!Array.isArray(list)) return [];
  const items: unknown[] = list;
  const seen = new Set<string>();
  const issues: ValidationIssue[] = [];
  for (const [index, item] of items.entries()) {
    if (!isRecord(item) || typeof item.id !== "string") continue;
    if (seen.has(item.id)) {
      issues.push({
        severity: "error",
        code: "duplicate-id",
        path: [collections[kind], index, "id"],
        kind,
        id: item.id,
        message: `Duplicate ${kind} id "${item.id}".`,
      });
    }
    seen.add(item.id);
  }
  return issues;
}

/**
 * Structure validation: property presence, types, allowed values and unique ids. Every value that
 * fails is reported: first as the document is walked, each object's properties in the format's
 * order and each list's items and metadata's keys in their own, then the version and duplicate ids.
 * A valid input is returned itself, with its property order.
 */
export function validateStructure(value: unknown): StructureResult {
  const issues: ValidationIssue[] = [];
  flowDocument(value, [], issues);
  if (isRecord(value)) {
    issues.push(...checkVersion(value.version));
    issues.push(...findDuplicateIds(value.nodes, "node"));
    issues.push(...findDuplicateIds(value.edges, "edge"));
    issues.push(...findDuplicateIds(value.boundaries, "boundary"));
    issues.push(...findDuplicateIds(value.clusters, "cluster"));
  }
  return { document: issues.length === 0 ? (value as FlowDocument) : undefined, issues };
}

/** The ids of the document's groups of `kind`. */
function groupIds(document: FlowDocument, kind: GroupKind): Set<string> {
  return new Set(groupsOf(document, kind).map((group) => group.id));
}

/**
 * Reference validation: a node's boundary and cluster and edge endpoints must exist; only influence
 * edges may form a self-loop.
 */
export function validateReferences(document: FlowDocument): ValidationIssue[] {
  const nodeIds = new Set(document.nodes.map((node) => node.id));
  const boundaries = groupIds(document, "boundary");
  const clusters = groupIds(document, "cluster");
  const issues: ValidationIssue[] = [];
  for (const [index, node] of document.nodes.entries()) {
    if (node.boundary !== undefined && !boundaries.has(node.boundary)) {
      issues.push({
        severity: "error",
        code: "unknown-boundary",
        path: ["nodes", index, "boundary"],
        nodeId: node.id,
        boundaryId: node.boundary,
        message: `Node "${node.id}" belongs to unknown boundary "${node.boundary}".`,
      });
    }
    if (node.cluster !== undefined && !clusters.has(node.cluster)) {
      issues.push({
        severity: "error",
        code: "unknown-cluster",
        path: ["nodes", index, "cluster"],
        nodeId: node.id,
        clusterId: node.cluster,
        message: `Node "${node.id}" belongs to unknown cluster "${node.cluster}".`,
      });
    }
  }
  for (const [index, edge] of document.edges.entries()) {
    for (const endpoint of ["from", "to"] as const) {
      const nodeId = edge[endpoint];
      if (nodeIds.has(nodeId)) continue;
      issues.push({
        severity: "error",
        code: "unknown-node",
        path: ["edges", index, endpoint],
        edgeId: edge.id,
        nodeId,
        message: `Edge "${edge.id}" references unknown node "${nodeId}".`,
      });
    }
    if (edge.from === edge.to && edge.type !== "influence") {
      issues.push({
        severity: "error",
        code: "self-loop",
        path: ["edges", index],
        edgeId: edge.id,
        message: `Edge "${edge.id}" connects node "${edge.from}" to itself, which only influence edges may do.`,
      });
    }
  }
  return issues;
}

function describeTypes(types: readonly NodeType[]): string {
  return types.join(" or ");
}

/**
 * Semantic validation: endpoint patterns, events on edges that carry none, which nodes belong to
 * boundaries and clusters, and known palette colors.
 */
export function validateSemantics(document: FlowDocument): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  const nodeById = new Map(document.nodes.map((node) => [node.id, node]));
  const boundaries = groupIds(document, "boundary");
  const clusters = groupIds(document, "cluster");
  for (const [index, node] of document.nodes.entries()) {
    // A group that does not exist is a reference error already.
    if (
      node.boundary !== undefined &&
      !joinsGroup("boundary", node.type) &&
      boundaries.has(node.boundary)
    ) {
      issues.push({
        severity: "warning",
        code: "channel-boundary",
        path: ["nodes", index, "boundary"],
        nodeId: node.id,
        boundaryId: node.boundary,
        message: `Only applications and data stores belong to boundaries, but ${node.type} "${node.id}" names boundary "${node.boundary}".`,
      });
    }
    if (
      node.cluster !== undefined &&
      !joinsGroup("cluster", node.type) &&
      clusters.has(node.cluster)
    ) {
      issues.push({
        severity: "warning",
        code: "non-channel-cluster",
        path: ["nodes", index, "cluster"],
        nodeId: node.id,
        clusterId: node.cluster,
        message: `Only channels belong to clusters, but ${node.type} "${node.id}" names cluster "${node.cluster}".`,
      });
    }
  }
  for (const [index, edge] of document.edges.entries()) {
    const from = nodeById.get(edge.from);
    const to = nodeById.get(edge.to);

    if (edge.events !== undefined && !carriesEvents(edge.type)) {
      issues.push({
        severity: "warning",
        code: "non-message-events",
        path: ["edges", index, "events"],
        edgeId: edge.id,
        message: `${edge.type} edge "${edge.id}" lists events, which only publish, subscribe and route edges carry.`,
      });
    }
    if (edge.type !== "influence" && from && to) {
      const pattern = endpointPatterns[edge.type];
      if (!pattern.from.includes(from.type) || !pattern.to.includes(to.type)) {
        issues.push({
          severity: "warning",
          code: "endpoint-pattern",
          path: ["edges", index],
          edgeId: edge.id,
          edgeType: edge.type,
          from: from.type,
          to: to.type,
          message: `${edge.type} edges connect ${describeTypes(pattern.from)} to ${describeTypes(pattern.to)}, but "${edge.id}" connects ${from.type} to ${to.type}.`,
        });
      }
    }
  }
  for (const kind of groupKinds) {
    for (const [index, group] of groupsOf(document, kind).entries()) {
      if (group.color === undefined || isPaletteColor(group.color)) continue;
      issues.push({
        severity: "warning",
        code: "unknown-color",
        path: [groupCollections[kind], index, "color"],
        kind,
        id: group.id,
        color: group.color,
        message: `Unknown color "${group.color}". Known colors: ${paletteColors.join(", ")}.`,
      });
    }
  }
  return issues;
}

/** Runs structure, reference and semantic validation on an already parsed JSON value. */
export function validateDocument(value: unknown): ValidationResult {
  const structure = validateStructure(value);
  if (!structure.document) return { document: undefined, issues: structure.issues, valid: false };
  const document = structure.document;
  const issues = [...validateReferences(document), ...validateSemantics(document)];
  return { document, issues, valid: !issues.some((issue) => issue.severity === "error") };
}

/** Parses JSON text and validates the document. */
export function parseDocument(text: string): ValidationResult {
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return {
      document: undefined,
      issues: [
        { severity: "error", code: "invalid-json", path: [], message: `Invalid JSON: ${message}` },
      ],
      valid: false,
    };
  }
  return validateDocument(value);
}
