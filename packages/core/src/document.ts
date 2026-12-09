export const documentFormat = "flowbraid";
export const supportedVersions: readonly number[] = [1];
export const currentVersion = 1;

export const nodeTypes = ["app", "topic", "queue", "store"] as const;
export type NodeType = (typeof nodeTypes)[number];

export const channelTypes = ["topic", "queue"] as const;
export type ChannelType = (typeof channelTypes)[number];

export const edgeTypes = [
  "publish",
  "subscribe",
  "route",
  "write",
  "read",
  "request",
  "influence",
] as const;
export type EdgeType = (typeof edgeTypes)[number];

/** The edge types messages flow along, the ones that carry events. */
export const messageEdgeTypes = ["publish", "subscribe", "route"] as const;

/**
 * The edge types data flows along: the message types, and the writes and reads of a data store.
 * The two ends of such an edge decide which one it is.
 */
export const flowEdgeTypes = [...messageEdgeTypes, "write", "read"] as const;

/**
 * The node types each edge connects in the format's normal pattern: a flow's, which runs between an
 * application and a channel or a data store, or between channels and data stores, and a request's
 * from one application to another. Influence connects any two nodes. Validation warns about other
 * combinations, and the canvas connects only these.
 */
export const endpointPatterns: Record<
  Exclude<EdgeType, "influence">,
  { from: readonly NodeType[]; to: readonly NodeType[] }
> = {
  publish: { from: ["app"], to: ["topic", "queue"] },
  subscribe: { from: ["topic", "queue"], to: ["app"] },
  route: { from: ["topic", "queue", "store"], to: ["topic", "queue", "store"] },
  write: { from: ["app"], to: ["store"] },
  read: { from: ["store"], to: ["app"] },
  request: { from: ["app"], to: ["app"] },
};

/**
 * What a document draws: a plan that is not applied to the system yet, `planned`, or the system as
 * it is, `applied`. A document without a status is applied.
 */
export const documentStatuses = ["planned", "applied"] as const;
export type DocumentStatus = (typeof documentStatuses)[number];
export const defaultDocumentStatus: DocumentStatus = "applied";

export const recommendedIdPattern = /^[a-z0-9][a-z0-9._-]*$/;

/**
 * The two kinds of group nodes belong to: applications and data stores to a boundary, such as a
 * system or an environment, and channels to a cluster, such as the topics of one broker cluster. A
 * node names its group in the property named after the kind, and the document lists each kind in
 * `groupCollections`.
 */
export const groupKinds = ["boundary", "cluster"] as const;
export type GroupKind = (typeof groupKinds)[number];

export const groupCollections = {
  boundary: "boundaries",
  cluster: "clusters",
} as const satisfies Record<GroupKind, string>;

/** The node types that belong to each kind of group. */
export const groupMemberTypes = {
  boundary: ["app", "store"],
  cluster: channelTypes,
} as const satisfies Record<GroupKind, readonly NodeType[]>;

/**
 * The palette a boundary's or a cluster's `color` names, in the order the canvas hands the colors
 * out to the groups of a kind that name none. Blue and amber are left out: the marks of a
 * comparison use them.
 */
export const paletteColors = ["teal", "purple", "olive", "pink", "green", "slate"] as const;
export type PaletteColor = (typeof paletteColors)[number];

/** The platforms the format recommends for channels. Applications name theirs freely. */
export const recommendedChannelPlatforms = [
  "kafka",
  "sns",
  "pubsub",
  "pulsar",
  "sqs",
  "rabbitmq",
  "activemq",
] as const;

/** The platforms the format recommends for data stores. */
export const recommendedStorePlatforms = [
  "postgresql",
  "mysql",
  "dynamodb",
  "mongodb",
  "redis",
  "s3",
  "elasticsearch",
] as const;

// Each kind of object below has its type and the list of the properties the format defines for it,
// in the format's order: the structure check walks the list, comparison and document edits follow
// its order, and the web app tells the format's properties from others by it. An object may also
// hold properties the format does not define, which its type admits as unknown, and a type test
// checks that each list names exactly the properties of its type.

export type Snippet = {
  title?: string | undefined;
  language?: string | undefined;
  code: string;
  [property: string]: unknown;
};

export const snippetProperties = ["title", "language", "code"] as const;

export type Link = {
  title?: string | undefined;
  url: string;
  [property: string]: unknown;
};

export const linkProperties = ["title", "url"] as const;

export type Position = {
  x: number;
  y: number;
  [property: string]: unknown;
};

export const positionProperties = ["x", "y"] as const;

/** Information the format does not define, under free keys: each value a string or a list of them. */
export type Metadata = Record<string, string | string[]>;

export type FlowNode = {
  id: string;
  type: NodeType;
  name: string;
  platform?: string | undefined;
  external?: boolean | undefined;
  /** The id of the boundary the node belongs to. Only applications and data stores belong to one. */
  boundary?: string | undefined;
  /** The id of the cluster the node belongs to. Only channels belong to one. */
  cluster?: string | undefined;
  position?: Position | undefined;
  description?: string | undefined;
  notes?: string | undefined;
  snippets?: Snippet[] | undefined;
  links?: Link[] | undefined;
  tags?: string[] | undefined;
  metadata?: Metadata | undefined;
  [property: string]: unknown;
};

export const nodeProperties = [
  "id",
  "type",
  "name",
  "platform",
  "external",
  "boundary",
  "cluster",
  "position",
  "description",
  "notes",
  "snippets",
  "links",
  "tags",
  "metadata",
] as const;

export type FlowEdge = {
  id: string;
  from: string;
  to: string;
  type: EdgeType;
  label?: string | undefined;
  /** The event types the edge carries: at least one, none of them empty. */
  events?: string[] | undefined;
  description?: string | undefined;
  notes?: string | undefined;
  snippets?: Snippet[] | undefined;
  links?: Link[] | undefined;
  tags?: string[] | undefined;
  metadata?: Metadata | undefined;
  [property: string]: unknown;
};

export const edgeProperties = [
  "id",
  "from",
  "to",
  "type",
  "label",
  "events",
  "description",
  "notes",
  "snippets",
  "links",
  "tags",
  "metadata",
] as const;

/**
 * A boundary or a cluster: nodes the reader tells apart from the rest. Its members name it in the
 * property named after its kind; `color` is presentation and does not change the meaning.
 */
export type FlowGroup = {
  id: string;
  name: string;
  description?: string | undefined;
  tags?: string[] | undefined;
  metadata?: Metadata | undefined;
  color?: string | undefined;
  [property: string]: unknown;
};

export const groupProperties = ["id", "name", "description", "tags", "metadata", "color"] as const;

export type FlowDocument = {
  format: typeof documentFormat;
  version: number;
  name?: string | undefined;
  description?: string | undefined;
  /** The environment the document describes, such as production. */
  environment?: string | undefined;
  /** The point in time the document describes, such as a date or a version; free text. */
  asOf?: string | undefined;
  /** Whether the document draws a plan or the system as it is; see `documentStatuses`. */
  status?: DocumentStatus | undefined;
  notes?: string | undefined;
  links?: Link[] | undefined;
  metadata?: Metadata | undefined;
  nodes: FlowNode[];
  edges: FlowEdge[];
  boundaries?: FlowGroup[] | undefined;
  clusters?: FlowGroup[] | undefined;
  [property: string]: unknown;
};

export const documentProperties = [
  "format",
  "version",
  "name",
  "description",
  "environment",
  "asOf",
  "status",
  "notes",
  "links",
  "metadata",
  "nodes",
  "edges",
  "boundaries",
  "clusters",
] as const;

export function isChannelType(type: NodeType): type is ChannelType {
  return type === "topic" || type === "queue";
}

/** Whether edges of `type` carry events: message edges do, the other types do not. */
export function carriesEvents(type: EdgeType): boolean {
  return (messageEdgeTypes as readonly EdgeType[]).includes(type);
}

/**
 * Whether `value` is a metadata value: a string or a list of strings. The structure check and the
 * metadata field check every value with it.
 */
export function isMetadataValue(value: unknown): value is string | string[] {
  return (
    typeof value === "string" ||
    (Array.isArray(value) && value.every((item) => typeof item === "string"))
  );
}

export function isPaletteColor(value: unknown): value is PaletteColor {
  return typeof value === "string" && (paletteColors as readonly string[]).includes(value);
}

/** The document's groups of `kind`, in their order. */
export function groupsOf(doc: FlowDocument, kind: GroupKind): readonly FlowGroup[] {
  return doc[groupCollections[kind]] ?? [];
}

/** Whether nodes of `type` belong to groups of `kind`. */
export function joinsGroup(kind: GroupKind, type: NodeType): boolean {
  return (groupMemberTypes[kind] as readonly NodeType[]).includes(type);
}

export function isRecommendedId(id: string): boolean {
  return recommendedIdPattern.test(id);
}
