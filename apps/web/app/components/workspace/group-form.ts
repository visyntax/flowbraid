import {
  type FlowDocument,
  type FlowGroup,
  type GroupChanges,
  type GroupKind,
  groupCollections,
  groupsOf,
  renameGroup,
  updateGroup,
  type ValidationIssue,
} from "flowbraid";
import { type MetadataError, metadataDraft, metadataError, savedMetadata } from "./extras-form";
import { cleanList, optionalText, sameList, savedId } from "./node-form";

/**
 * The group modal edits a boundary or a cluster on a draft like the node modal: typing never
 * changes the document, and saving applies the whole draft as one edit. These functions turn a
 * group into a draft and a draft back into the document, and tell which problems to show beside
 * which field.
 */

/** The group modal's fields as the form holds them. */
export type GroupDraft = {
  id: string;
  name: string;
  /** The document's `color`, a palette color's name or another text, or "" when it has none. */
  color: string;
  description: string;
  tags: readonly string[];
  /** The metadata as JSON text, as the node modal's. */
  metadata: string;
};

export type GroupField = keyof GroupDraft;

/** A boundary or a cluster as the form shows it. */
export function groupDraft(group: FlowGroup): GroupDraft {
  return {
    id: group.id,
    name: group.name,
    color: group.color ?? "",
    description: group.description ?? "",
    tags: group.tags ?? [],
    metadata: metadataDraft(group.metadata),
  };
}

/**
 * The fields the draft changes, by the node modal's rules: a field left as the form first showed
 * it is not touched, a changed one is trimmed, and an emptied optional one is removed. The
 * metadata follows `savedMetadata`.
 */
function groupChanges(group: FlowGroup, draft: GroupDraft): GroupChanges {
  const before = groupDraft(group);
  const changes: GroupChanges = {};
  if (draft.name !== before.name) changes.name = draft.name.trim();
  if (draft.color !== before.color) changes.color = draft.color || undefined;
  if (draft.description !== before.description) {
    changes.description = optionalText(draft.description);
  }
  if (!sameList(draft.tags, before.tags)) {
    const tags = cleanList(draft.tags);
    changes.tags = tags.length > 0 ? tags : undefined;
  }
  const metadata = savedMetadata(group.metadata, draft.metadata);
  if (metadata !== group.metadata) changes.metadata = metadata;
  return changes;
}

/**
 * The document after saving the draft of `group`, of `kind`: the changed fields, then the new id,
 * which the nodes in the group follow. Call it only for a draft without `groupDraftErrors`.
 */
export function editedGroupDocument(
  doc: FlowDocument,
  kind: GroupKind,
  group: FlowGroup,
  draft: GroupDraft,
): FlowDocument {
  return renameGroup(
    updateGroup(doc, kind, group.id, groupChanges(group, draft)),
    kind,
    group.id,
    savedId(draft, group.id),
  );
}

/** Why the draft cannot be saved, by field. */
export type GroupDraftErrors = {
  name?: "empty";
  id?: "empty" | "taken";
  metadata?: MetadataError;
};

/**
 * What keeps the draft of the group of `kind` with id `editing` from being saved, because the
 * document would become invalid: an empty name or id, an id another group of the kind has, or
 * metadata text that `metadataError` refuses. Node and edge ids and the other kind's ids are other
 * namespaces. The id is checked as `savedId` saves it, so an untouched one never blocks, and
 * problems the document already had elsewhere never block either.
 */
export function groupDraftErrors(
  doc: FlowDocument,
  kind: GroupKind,
  draft: GroupDraft,
  editing: string,
): GroupDraftErrors {
  const errors: GroupDraftErrors = {};
  if (draft.name.trim() === "") errors.name = "empty";
  const id = savedId(draft, editing);
  if (id === "") errors.id = "empty";
  else if (id !== editing && groupsOf(doc, kind).some((group) => group.id === id)) {
    errors.id = "taken";
  }
  const metadata = metadataError(draft.metadata);
  if (metadata) errors.metadata = metadata;
  return errors;
}

const draftFields: ReadonlySet<string> = new Set<GroupField>([
  "id",
  "name",
  "color",
  "description",
  "tags",
  "metadata",
]);

/**
 * The validation warnings to show beside the group modal's fields, given the issues of the
 * document as the draft leaves it and where the group of `kind` is in that document: a warning
 * whose path points at one of the group's fields goes beside that field, such as a color outside
 * the palette. Errors are left out: those the draft would cause are `groupDraftErrors`.
 */
export function groupFieldWarnings(
  issues: readonly ValidationIssue[],
  kind: GroupKind,
  index: number,
): Partial<Record<GroupField, ValidationIssue[]>> {
  const warnings: Partial<Record<GroupField, ValidationIssue[]>> = {};
  for (const issue of issues) {
    if (issue.severity !== "warning") continue;
    const [collection, at, property] = issue.path;
    if (collection !== groupCollections[kind] || at !== index) continue;
    if (typeof property !== "string" || !draftFields.has(property)) continue;
    const field = property as GroupField;
    warnings[field] = [...(warnings[field] ?? []), issue];
  }
  return warnings;
}
