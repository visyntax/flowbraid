import type { z } from "zod";
import {
  carriesEvents,
  documentSchema,
  endpointPatterns,
  type FlowDocument,
  type GroupKind,
  groupCollections,
  groupKinds,
  groupsOf,
  isMetadataValue,
  isPaletteColor,
  joinsGroup,
  type NodeType,
  paletteColors,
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

function valueAt(value: unknown, path: IssuePath): unknown {
  let current: unknown = value;
  for (const segment of path) {
    if (Array.isArray(current) && typeof segment === "number") {
      current = (current as unknown[])[segment];
    } else if (isRecord(current) && typeof segment === "string") {
      current = current[segment];
    } else {
      return undefined;
    }
  }
  return current;
}

const expectedNames: Record<string, string> = { int: "integer", record: "object" };

/** What a metadata value must be. It is the format's only union, so the only `invalid_union`. */
const metadataValue = "string | string[]";

function fromZodIssue(issue: z.core.$ZodIssue, input: unknown): ValidationIssue {
  const path = issue.path.filter(
    (segment): segment is string | number => typeof segment !== "symbol",
  );
  const property = path[path.length - 1];
  if (
    (issue.code === "invalid_type" || issue.code === "invalid_value") &&
    typeof property === "string" &&
    valueAt(input, path) === undefined
  ) {
    return {
      severity: "error",
      code: "missing-property",
      path,
      property,
      message: `Missing required property "${property}".`,
    };
  }
  switch (issue.code) {
    case "invalid_type": {
      const expected = expectedNames[issue.expected] ?? issue.expected;
      return {
        severity: "error",
        code: "invalid-type",
        path,
        expected,
        message: `Expected ${expected}.`,
      };
    }
    case "invalid_union":
      return {
        severity: "error",
        code: "invalid-type",
        path,
        expected: metadataValue,
        message: `Expected ${metadataValue}.`,
      };
    case "invalid_value": {
      const expected = issue.values.filter(
        (value): value is string | number => typeof value === "string" || typeof value === "number",
      );
      return {
        severity: "error",
        code: "invalid-value",
        path,
        expected,
        message: `Expected ${expected.map((value) => JSON.stringify(value)).join(" or ")}.`,
      };
    }
    case "too_small":
      return {
        severity: "error",
        code: "empty-value",
        path,
        message:
          issue.origin === "array" ? "Must contain at least one item." : "Must not be empty.",
      };
    default:
      return { severity: "error", code: "invalid", path, message: issue.message };
  }
}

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
 * The metadata key "__proto__", which zod's record skips while JSON.parse keeps it as an own
 * property: its value, in the document's metadata and in each node's, edge's, boundary's and
 * cluster's, gets the check every other metadata value gets. Malformed lists are reported already.
 */
function checkProtoMetadata(value: Record<string, unknown>): ValidationIssue[] {
  const holders: { metadata: unknown; path: IssuePath }[] = [
    { metadata: value.metadata, path: ["metadata"] },
  ];
  for (const collection of Object.values(collections)) {
    const list = value[collection];
    if (!Array.isArray(list)) continue;
    for (const [index, item] of list.entries()) {
      if (!isRecord(item)) continue;
      holders.push({ metadata: item.metadata, path: [collection, index, "metadata"] });
    }
  }
  return holders.flatMap(({ metadata, path }): ValidationIssue[] => {
    if (!isRecord(metadata) || !Object.hasOwn(metadata, "__proto__")) return [];
    if (isMetadataValue(Object.getOwnPropertyDescriptor(metadata, "__proto__")?.value)) return [];
    return [
      {
        severity: "error",
        code: "invalid-type",
        path: [...path, "__proto__"],
        expected: metadataValue,
        message: `Expected ${metadataValue}.`,
      },
    ];
  });
}

/** Structure validation: property presence, types, allowed values and unique ids. */
export function validateStructure(value: unknown): StructureResult {
  const issues: ValidationIssue[] = [];
  const parsed = documentSchema.safeParse(value);
  if (!parsed.success) {
    for (const issue of parsed.error.issues) issues.push(fromZodIssue(issue, value));
  }
  if (isRecord(value)) {
    issues.push(...checkVersion(value.version));
    issues.push(...findDuplicateIds(value.nodes, "node"));
    issues.push(...findDuplicateIds(value.edges, "edge"));
    issues.push(...findDuplicateIds(value.boundaries, "boundary"));
    issues.push(...findDuplicateIds(value.clusters, "cluster"));
    issues.push(...checkProtoMetadata(value));
  }
  // The schema transforms no value, so a valid input is the document as it is. Unlike zod's copy,
  // which lists properties in schema order with unknown ones last, it keeps their order.
  const valid = parsed.success && issues.length === 0;
  return { document: valid ? (value as FlowDocument) : undefined, issues };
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
