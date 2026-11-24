import {
  currentVersion,
  type DocumentChanges,
  documentFormat,
  type FlowDocument,
  updateDocumentInfo,
} from "flowbraid";
import { type Extras, type ExtrasDraft, extrasChanges, extrasDraft } from "./extras-form";

/**
 * The document modal works on a draft of the document's own fields, like the node modal: typing
 * never changes the document, and saving applies the draft as one edit, or creates a new document
 * from it, empty or copied from another.
 */
export type DocumentDraft = {
  name: string;
  description: string;
  environment: string;
  asOf: string;
  /** Whether the document draws a plan that is not applied yet: its `status` is `planned`. */
  planned: boolean;
} & Omit<ExtrasDraft, "snippets">;

/**
 * The longest name and description the document modal takes. They are the modal's limits, not the
 * format's: an imported document can carry longer ones, which the list cuts to a line.
 */
export const DOCUMENT_NAME_MAX_LENGTH = 80;
export const DOCUMENT_DESCRIPTION_MAX_LENGTH = 200;

/**
 * The notes, links and metadata the document shares with nodes and edges, without its other
 * properties: a top-level `snippets`, which the format does not define for a document, can hold
 * anything.
 */
function documentExtras(doc: FlowDocument): Extras {
  return { notes: doc.notes, links: doc.links, metadata: doc.metadata };
}

/** The document's own fields as the form shows them. */
export function documentDraft(doc: FlowDocument): DocumentDraft {
  const { notes, links, metadata } = extrasDraft(documentExtras(doc));
  return {
    name: doc.name ?? "",
    description: doc.description ?? "",
    environment: doc.environment ?? "",
    asOf: doc.asOf ?? "",
    planned: doc.status === "planned",
    notes,
    links,
    metadata,
  };
}

/** The empty form for a new document. */
export function newDocumentDraft(): DocumentDraft {
  return {
    name: "",
    description: "",
    environment: "",
    asOf: "",
    planned: false,
    notes: "",
    links: [],
    metadata: "",
  };
}

/** An optional text as saved: trimmed, and undefined, which removes the property, when empty. */
function optionalText(value: string): string | undefined {
  return value.trim() || undefined;
}

/**
 * What the draft changes. A field left as the form first showed it is not touched; a changed one
 * is trimmed, and an emptied one is removed: every field of a document is optional. Only a plan
 * writes its `status`, so marking a document planned writes `planned` and unmarking it removes the
 * status, while an `applied` one the form left alone stays. Notes, links and metadata follow
 * `extrasChanges`. Call it only for a draft without `extrasErrors`.
 */
export function documentChanges(doc: FlowDocument, draft: DocumentDraft): DocumentChanges {
  const before = documentDraft(doc);
  const changes: DocumentChanges = {};
  for (const field of ["name", "description", "environment", "asOf"] as const) {
    if (draft[field] !== before[field]) changes[field] = optionalText(draft[field]);
  }
  if (draft.planned !== before.planned) changes.status = draft.planned ? "planned" : undefined;
  return { ...changes, ...extrasChanges(documentExtras(doc), draft) };
}

/**
 * A new document without nodes or edges, with the fields the draft fills in, in the format's order.
 * Call it only for a draft without `extrasErrors`.
 */
export function newDocument(draft: DocumentDraft): FlowDocument {
  const name = optionalText(draft.name);
  const description = optionalText(draft.description);
  const environment = optionalText(draft.environment);
  const asOf = optionalText(draft.asOf);
  const { notes, links, metadata } = extrasChanges({}, draft);
  return {
    format: documentFormat,
    version: currentVersion,
    ...(name ? { name } : {}),
    ...(description ? { description } : {}),
    ...(environment ? { environment } : {}),
    ...(asOf ? { asOf } : {}),
    ...(draft.planned ? { status: "planned" as const } : {}),
    ...(notes ? { notes } : {}),
    ...(links ? { links } : {}),
    ...(metadata ? { metadata } : {}),
    nodes: [],
    edges: [],
  };
}

/**
 * The form for a document copied from `source`, the shown document or one of its snapshots: the
 * source's own fields under the name `name`.
 */
export function copyDraft(source: FlowDocument, name: string): DocumentDraft {
  return { ...documentDraft(source), name };
}

/**
 * A new document copied from `source` with the fields the draft changes. The rest stays as the
 * source has it: its nodes, edges, boundaries and clusters, their positions, and the properties the
 * format does not know. Call it only for a draft without `extrasErrors`.
 */
export function copiedDocument(source: FlowDocument, draft: DocumentDraft): FlowDocument {
  return updateDocumentInfo(source, documentChanges(source, draft));
}
