import {
  carriesEvents,
  type EdgeChanges,
  type EdgeType,
  type FlowDocument,
  type FlowEdge,
  renameEdge,
  updateEdge,
  type ValidationIssue,
} from "flowbraid";
import { type ExtrasDraft, extrasChanges, extrasDraft } from "./extras-form";
import { cleanList, optionalText, sameList, savedId } from "./node-form";

/**
 * The edge modal works on a draft like the node modal: typing never changes the document, and
 * saving applies the whole draft as one edit. These functions turn an edge into a draft and a
 * draft back into the document, and tell which problems to show beside which field. The modal
 * shows the edge's ends but never changes them, so they are not part of the draft.
 */

/** The edge modal's fields as the form holds them: the core ones, then the `ExtrasDraft` ones. */
export type EdgeDraft = {
  id: string;
  type: EdgeType;
  label: string;
  description: string;
  /** Kept while the type carries none and hides them, so switching back brings them back. */
  events: readonly string[];
  tags: readonly string[];
} & ExtrasDraft;

export type EdgeField = keyof EdgeDraft;

/** An edge as the form shows it. */
export function edgeDraft(edge: FlowEdge): EdgeDraft {
  return {
    id: edge.id,
    type: edge.type,
    label: edge.label ?? "",
    description: edge.description ?? "",
    events: edge.events ?? [],
    tags: edge.tags ?? [],
    ...extrasDraft(edge),
  };
}

/**
 * The fields the draft changes, by the node modal's rules: a field left as the form first showed
 * it is not touched, a changed one is trimmed, and an emptied optional one is removed. Only
 * message edges carry events, so switching a message edge to another type removes its events. An
 * edge of another type that already lists some, against the format, keeps them until it becomes a
 * message edge. Notes, snippets, links and metadata follow `extrasChanges`.
 */
function edgeChanges(edge: FlowEdge, draft: EdgeDraft): EdgeChanges {
  const before = edgeDraft(edge);
  const changes: EdgeChanges = {};
  if (draft.type !== before.type) changes.type = draft.type;
  if (draft.label !== before.label) changes.label = optionalText(draft.label);
  if (draft.description !== before.description) {
    changes.description = optionalText(draft.description);
  }
  if (!carriesEvents(draft.type)) {
    if (carriesEvents(before.type) && edge.events !== undefined) changes.events = undefined;
  } else if (!sameList(draft.events, before.events)) {
    // The format allows no empty list: an edge without events leaves them unspecified.
    const events = cleanList(draft.events);
    changes.events = events.length > 0 ? events : undefined;
  }
  if (!sameList(draft.tags, before.tags)) {
    const tags = cleanList(draft.tags);
    changes.tags = tags.length > 0 ? tags : undefined;
  }
  return { ...changes, ...extrasChanges(edge, draft) };
}

/**
 * How many events saving the draft removes from the document: those of a message edge the draft
 * switches to another type. The modal says so beside the type before saving.
 */
export function removedEvents(edge: FlowEdge, draft: EdgeDraft): number {
  return !carriesEvents(draft.type) && carriesEvents(edge.type) ? (edge.events?.length ?? 0) : 0;
}

/**
 * The document after saving the draft of `edge`: the changed fields, then the new id. Call it
 * only for a draft without `edgeDraftErrors` or `extrasErrors`.
 */
export function editedEdgeDocument(
  doc: FlowDocument,
  edge: FlowEdge,
  draft: EdgeDraft,
): FlowDocument {
  return renameEdge(
    updateEdge(doc, edge.id, edgeChanges(edge, draft)),
    edge.id,
    savedId(draft, edge.id),
  );
}

/** Why the draft cannot be saved, by field. */
export type EdgeDraftErrors = { id?: "empty" | "taken" };

/**
 * What keeps the draft of edge `editing` from being saved, because the document would become
 * invalid: an empty id, or one another edge has. Node ids are another namespace. The id is checked
 * as `savedId` saves it, so an untouched one never blocks, and problems the document already had
 * elsewhere never block either.
 */
export function edgeDraftErrors(
  doc: FlowDocument,
  draft: EdgeDraft,
  editing: string,
): EdgeDraftErrors {
  const id = savedId(draft, editing);
  if (id === "") return { id: "empty" };
  if (id !== editing && doc.edges.some((edge) => edge.id === id)) return { id: "taken" };
  return {};
}

const draftFields: ReadonlySet<string> = new Set<EdgeField>([
  "id",
  "type",
  "label",
  "description",
  "events",
  "tags",
]);

/**
 * The validation warnings to show beside the edge modal's fields, given the issues of the document
 * as the draft leaves it and where the edge is in that document. A warning whose path points at
 * one of the edge's fields goes beside that field. An endpoint pattern sits on the whole edge and
 * events on an edge that carries none sit on a field the modal hides, so both go beside the type.
 * Errors are left out: those the draft would cause are `edgeDraftErrors`.
 */
export function edgeFieldWarnings(
  issues: readonly ValidationIssue[],
  index: number,
): Partial<Record<EdgeField, ValidationIssue[]>> {
  const warnings: Partial<Record<EdgeField, ValidationIssue[]>> = {};
  for (const issue of issues) {
    if (issue.severity !== "warning") continue;
    const [collection, at, property] = issue.path;
    if (collection !== "edges" || at !== index) continue;
    let field: EdgeField | undefined;
    if (issue.code === "endpoint-pattern" || issue.code === "non-message-events") field = "type";
    else if (typeof property === "string" && draftFields.has(property)) {
      field = property as EdgeField;
    }
    if (field) warnings[field] = [...(warnings[field] ?? []), issue];
  }
  return warnings;
}
