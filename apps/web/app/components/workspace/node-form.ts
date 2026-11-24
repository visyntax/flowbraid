import {
  addGroup,
  addNode,
  type FlowDocument,
  type FlowNode,
  type GroupKind,
  groupKinds,
  type NodeChanges,
  type NodeType,
  renameNode,
  suggestGroupId,
  updateNode,
  type ValidationIssue,
} from "flowbraid";
import { unusedPaletteColor } from "../graph/palette";
import { type ExtrasDraft, extrasChanges, extrasDraft } from "./extras-form";

/**
 * The node modal works on a draft: typing never changes the document, and saving applies the
 * whole draft as one edit. These functions turn a node into a draft and a draft back into the
 * document, and tell which problems to show beside which field.
 */

/**
 * The boundary or the cluster a node belongs to as the form holds it: none, the group with `id`, or
 * a new one named `name`, which saving creates.
 */
export type GroupChoice =
  | { kind: "none" }
  | { kind: "id"; id: string }
  | { kind: "new"; name: string };

/** The node modal's fields as the form holds them: the core ones, then the `ExtrasDraft` ones. */
export type NodeDraft = {
  id: string;
  type: NodeType;
  name: string;
  platform: string;
  external: boolean;
  boundary: GroupChoice;
  cluster: GroupChoice;
  description: string;
  tags: readonly string[];
} & ExtrasDraft;

export type NodeField = keyof NodeDraft;

function choiceOf(id: string | undefined): GroupChoice {
  return id === undefined ? { kind: "none" } : { kind: "id", id };
}

/** An existing node as the form shows it. */
export function nodeDraft(node: FlowNode): NodeDraft {
  return {
    id: node.id,
    type: node.type,
    name: node.name,
    platform: node.platform ?? "",
    external: node.external === true,
    boundary: choiceOf(node.boundary),
    cluster: choiceOf(node.cluster),
    description: node.description ?? "",
    tags: node.tags ?? [],
    ...extrasDraft(node),
  };
}

/** The empty form for a new node of `type`. */
export function newNodeDraft(type: NodeType, id: string): NodeDraft {
  return {
    id,
    type,
    name: "",
    platform: "",
    external: false,
    boundary: { kind: "none" },
    cluster: { kind: "none" },
    description: "",
    tags: [],
    ...extrasDraft({}),
  };
}

function sameChoice(a: GroupChoice, b: GroupChoice): boolean {
  if (a.kind === "id" && b.kind === "id") return a.id === b.id;
  if (a.kind === "new" && b.kind === "new") return a.name === b.name;
  return a.kind === b.kind;
}

/**
 * The document with the group of `kind` that `choice` creates, and the id the node's property for
 * the kind takes. A new group goes after the others of its kind, with an id made from its trimmed
 * name and the color no boundary or cluster is drawn with (`unusedPaletteColor`), written in the
 * format's order.
 */
function withGroup(
  doc: FlowDocument,
  kind: GroupKind,
  choice: GroupChoice,
): { doc: FlowDocument; id: string | undefined } {
  if (choice.kind === "none") return { doc, id: undefined };
  if (choice.kind === "id") return { doc, id: choice.id };
  const name = choice.name.trim();
  const id = suggestGroupId(doc, kind, name);
  const color = unusedPaletteColor(doc, kind);
  return { doc: addGroup(doc, kind, { id, name, color }), id };
}

/** The document with the boundary and the cluster the draft creates, and the ids the node takes. */
function withGroups(
  doc: FlowDocument,
  draft: NodeDraft,
): { doc: FlowDocument; boundary: string | undefined; cluster: string | undefined } {
  const boundary = withGroup(doc, "boundary", draft.boundary);
  const cluster = withGroup(boundary.doc, "cluster", draft.cluster);
  return { doc: cluster.doc, boundary: boundary.id, cluster: cluster.id };
}

/** Whether two lists hold the same items in the same order. The edge modal shares these helpers. */
export function sameList(a: readonly string[], b: readonly string[]): boolean {
  return a.length === b.length && a.every((item, index) => item === b[index]);
}

/** Items as entered, such as tags, without surrounding spaces and without empty ones. */
export function cleanList(items: readonly string[]): string[] {
  return items.map((item) => item.trim()).filter((item) => item !== "");
}

/** An optional text as saved: trimmed, and undefined, which removes the property, when empty. */
export function optionalText(value: string): string | undefined {
  return value.trim() || undefined;
}

/**
 * The fields the draft changes. A field left as the form first showed it is not touched, so the
 * document keeps its exact value. A changed one is trimmed, and an emptied optional one is removed.
 * A changed boundary or cluster becomes the id `withGroups` gives. Notes, snippets, links and
 * metadata follow `extrasChanges`.
 */
function nodeChanges(
  node: FlowNode,
  draft: NodeDraft,
  groups: { boundary: string | undefined; cluster: string | undefined },
): NodeChanges {
  const before = nodeDraft(node);
  const changes: NodeChanges = {};
  if (draft.type !== before.type) changes.type = draft.type;
  if (draft.name !== before.name) changes.name = draft.name.trim();
  if (draft.platform !== before.platform) changes.platform = optionalText(draft.platform);
  if (draft.external !== before.external) changes.external = draft.external || undefined;
  if (!sameChoice(draft.boundary, before.boundary)) changes.boundary = groups.boundary;
  if (!sameChoice(draft.cluster, before.cluster)) changes.cluster = groups.cluster;
  if (draft.description !== before.description) {
    changes.description = optionalText(draft.description);
  }
  if (!sameList(draft.tags, before.tags)) {
    const tags = cleanList(draft.tags);
    changes.tags = tags.length > 0 ? tags : undefined;
  }
  return { ...changes, ...extrasChanges(node, draft) };
}

/**
 * The id once the draft is saved. Like the other fields, an untouched id stays exactly as it is,
 * spaces included, and a changed one is trimmed. `editing` is the id of the node or edge the draft
 * started from, or undefined for a new node.
 */
export function savedId(draft: { readonly id: string }, editing: string | undefined): string {
  return draft.id === editing ? draft.id : draft.id.trim();
}

/**
 * The document after saving the draft of `node`: a new boundary or cluster the draft names, the
 * changed fields, then the new id, which the node's edges follow. Call it only for a draft without
 * `draftErrors` or `extrasErrors`.
 */
export function editedDocument(doc: FlowDocument, node: FlowNode, draft: NodeDraft): FlowDocument {
  const created = withGroups(doc, draft);
  return renameNode(
    updateNode(created.doc, node.id, nodeChanges(node, draft, created)),
    node.id,
    savedId(draft, node.id),
  );
}

/**
 * The document after saving the draft of a new node placed at `position`, with whole coordinates,
 * and of a new boundary or cluster the draft names. Only the fields the form filled in are
 * written, in the order the samples use. Call it only for a draft without `draftErrors` or
 * `extrasErrors`.
 */
export function createdDocument(
  doc: FlowDocument,
  draft: NodeDraft,
  position: { x: number; y: number },
): FlowDocument {
  const created = withGroups(doc, draft);
  const node: FlowNode = { id: draft.id.trim(), type: draft.type, name: draft.name.trim() };
  const platform = optionalText(draft.platform);
  if (platform) node.platform = platform;
  if (draft.external) node.external = true;
  if (created.boundary !== undefined) node.boundary = created.boundary;
  if (created.cluster !== undefined) node.cluster = created.cluster;
  const description = optionalText(draft.description);
  if (description) node.description = description;
  const { notes, snippets, links, metadata } = extrasChanges({}, draft);
  if (notes) node.notes = notes;
  if (snippets) node.snippets = snippets;
  if (links) node.links = links;
  const tags = cleanList(draft.tags);
  if (tags.length > 0) node.tags = tags;
  if (metadata) node.metadata = metadata;
  node.position = { x: Math.round(position.x), y: Math.round(position.y) };
  return addNode(created.doc, node);
}

/** Why the draft cannot be saved, by field. `boundary` and `cluster` are a new group's name. */
export type DraftErrors = {
  name?: "empty";
  id?: "empty" | "taken";
  boundary?: "empty";
  cluster?: "empty";
};

/**
 * What keeps the draft from being saved, because the document would become invalid: an empty name
 * or id, an id another node has, or a new boundary or cluster without a name. `editing` is the id
 * of the node the draft started from, or undefined for a new node. The id is checked as `savedId`
 * saves it, so an untouched one never blocks. Only the modal's own fields count, so problems the
 * document already had elsewhere never block saving. Ids are checked here rather than through
 * validation, which reports a duplicate on the later of the two nodes, not necessarily the edited
 * one.
 */
export function draftErrors(
  doc: FlowDocument,
  draft: NodeDraft,
  editing: string | undefined,
): DraftErrors {
  const errors: DraftErrors = {};
  if (draft.name.trim() === "") errors.name = "empty";
  const id = savedId(draft, editing);
  if (id === "") errors.id = "empty";
  else if (id !== editing && doc.nodes.some((node) => node.id === id)) errors.id = "taken";
  for (const kind of groupKinds) {
    const choice = draft[kind];
    if (choice.kind === "new" && choice.name.trim() === "") errors[kind] = "empty";
  }
  return errors;
}

const draftFields: ReadonlySet<string> = new Set<NodeField>([
  "id",
  "type",
  "name",
  "platform",
  "external",
  "boundary",
  "cluster",
  "description",
  "tags",
]);

/**
 * The validation warnings to show beside the modal's fields, given the issues of the document as
 * the draft leaves it and where the node is in that document. A warning whose path points at one
 * of the node's fields goes beside that field. Errors are left out: those the draft would cause
 * are `draftErrors`.
 */
export function fieldWarnings(
  issues: readonly ValidationIssue[],
  index: number,
): Partial<Record<NodeField, ValidationIssue[]>> {
  const warnings: Partial<Record<NodeField, ValidationIssue[]>> = {};
  for (const issue of issues) {
    if (issue.severity !== "warning") continue;
    const [collection, at, property] = issue.path;
    if (collection !== "nodes" || at !== index || typeof property !== "string") continue;
    if (!draftFields.has(property)) continue;
    const field = property as NodeField;
    warnings[field] = [...(warnings[field] ?? []), issue];
  }
  return warnings;
}
