import { z } from "zod";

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

const requiredString = z.string().min(1);

export const snippetSchema = z.looseObject({
  title: z.string().optional(),
  language: z.string().optional(),
  code: requiredString,
});

export const linkSchema = z.looseObject({
  title: z.string().optional(),
  url: requiredString,
});

export const positionSchema = z.looseObject({
  x: z.number(),
  y: z.number(),
});

/** A metadata value: a string or a list of strings. */
const metadataValueSchema = z.union([z.string(), z.array(z.string())]);

/** Information the format does not define, under free keys: each value a string or a list of them. */
export const metadataSchema = z.record(z.string(), metadataValueSchema);

const commonProperties = {
  description: z.string().optional(),
  notes: z.string().optional(),
  snippets: z.array(snippetSchema).optional(),
  links: z.array(linkSchema).optional(),
  tags: z.array(z.string()).optional(),
  metadata: metadataSchema.optional(),
};

export const nodeSchema = z.looseObject({
  id: requiredString,
  type: z.enum(nodeTypes),
  name: requiredString,
  platform: z.string().optional(),
  external: z.boolean().optional(),
  /**
   * The id of the boundary the node belongs to. Only applications and data stores belong to one.
   */
  boundary: z.string().optional(),
  /** The id of the cluster the node belongs to. Only channels belong to one. */
  cluster: z.string().optional(),
  position: positionSchema.optional(),
  ...commonProperties,
});

export const edgeSchema = z.looseObject({
  id: requiredString,
  from: requiredString,
  to: requiredString,
  type: z.enum(edgeTypes),
  label: z.string().optional(),
  events: z.array(requiredString).min(1).optional(),
  ...commonProperties,
});

/**
 * A boundary or a cluster: nodes the reader tells apart from the rest. Its members name it in the
 * property named after its kind; `color` is presentation and does not change the meaning.
 */
export const groupSchema = z.looseObject({
  id: requiredString,
  name: requiredString,
  description: z.string().optional(),
  tags: z.array(z.string()).optional(),
  metadata: metadataSchema.optional(),
  color: z.string().optional(),
});

export const documentSchema = z.looseObject({
  format: z.literal(documentFormat),
  version: z.int(),
  name: z.string().optional(),
  description: z.string().optional(),
  /** The environment the document describes, such as production. */
  environment: z.string().optional(),
  /** The point in time the document describes, such as a date or a version; free text. */
  asOf: z.string().optional(),
  /** Whether the document draws a plan or the system as it is; see `documentStatuses`. */
  status: z.enum(documentStatuses).optional(),
  notes: z.string().optional(),
  links: z.array(linkSchema).optional(),
  metadata: metadataSchema.optional(),
  nodes: z.array(nodeSchema),
  edges: z.array(edgeSchema),
  boundaries: z.array(groupSchema).optional(),
  clusters: z.array(groupSchema).optional(),
});

export type Snippet = z.infer<typeof snippetSchema>;
export type Link = z.infer<typeof linkSchema>;
export type Position = z.infer<typeof positionSchema>;
export type Metadata = z.infer<typeof metadataSchema>;
export type FlowNode = z.infer<typeof nodeSchema>;
export type FlowEdge = z.infer<typeof edgeSchema>;
export type FlowGroup = z.infer<typeof groupSchema>;
export type FlowDocument = z.infer<typeof documentSchema>;

export function isChannelType(type: NodeType): type is ChannelType {
  return type === "topic" || type === "queue";
}

/** Whether edges of `type` carry events: message edges do, the other types do not. */
export function carriesEvents(type: EdgeType): boolean {
  return (messageEdgeTypes as readonly EdgeType[]).includes(type);
}

/**
 * Whether `value` is a metadata value: a string or a list of strings. `metadataSchema` checks every
 * key but "__proto__", which zod's record skips while JSON.parse keeps it as an own property;
 * validation and the metadata field check that key's value, or every value, with this.
 */
export function isMetadataValue(value: unknown): value is string | string[] {
  return metadataValueSchema.safeParse(value).success;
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
