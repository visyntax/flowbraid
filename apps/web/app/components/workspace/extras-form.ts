import { type FlowNode, isMetadataValue, type Link, type Metadata, type Snippet } from "flowbraid";

/**
 * Notes, snippets, links and metadata, the fields the node and edge modals share; the document
 * modal edits its notes, links and metadata the same way. Like the other fields they are a draft
 * until saved. These functions turn the properties into a draft and a draft back into the
 * properties it changes, and tell what keeps the draft from being saved.
 */

/**
 * An optional text as saved: trimmed, and undefined, which removes the property, when empty. The
 * node form has the same; this module stands apart from it, since the node form builds on it.
 */
function optionalText(value: string): string | undefined {
  return value.trim() || undefined;
}

/** The properties these fields edit, as nodes and edges have them; a document has all but snippets. */
export type Extras = Pick<FlowNode, "notes" | "snippets" | "links" | "metadata">;

/**
 * A snippet as the form holds it. `source` is the snippet it was made from; a new one has none.
 * `key` tells the items apart while some are added and removed, and is never saved.
 */
export type SnippetDraft = {
  key: number;
  title: string;
  language: string;
  code: string;
  source?: Snippet;
};

/** A link as the form holds it, like a snippet. */
export type LinkDraft = { key: number; title: string; url: string; source?: Link };

/** The fields as the node and edge modals hold them. */
export type ExtrasDraft = {
  notes: string;
  snippets: readonly SnippetDraft[];
  links: readonly LinkDraft[];
  /** The metadata as JSON text. */
  metadata: string;
};

/**
 * The draft the fields and the functions below take: an `ExtrasDraft`, or the document modal's,
 * which has no snippets because the format gives a document none.
 */
export type ExtrasFieldsDraft = Omit<ExtrasDraft, "snippets"> &
  Partial<Pick<ExtrasDraft, "snippets">>;

/** The metadata as the form shows it: JSON indented by two spaces, or empty when there is none. */
export function metadataDraft(metadata: Metadata | undefined): string {
  return metadata === undefined ? "" : JSON.stringify(metadata, null, 2);
}

function snippetDraft(snippet: Snippet, key: number): SnippetDraft {
  return {
    key,
    title: snippet.title ?? "",
    language: snippet.language ?? "",
    code: snippet.code,
    source: snippet,
  };
}

function linkDraft(link: Link, key: number): LinkDraft {
  return { key, title: link.title ?? "", url: link.url, source: link };
}

/** The properties as the form shows them. */
export function extrasDraft(element: Extras): ExtrasDraft {
  return {
    notes: element.notes ?? "",
    snippets: (element.snippets ?? []).map(snippetDraft),
    links: (element.links ?? []).map(linkDraft),
    metadata: metadataDraft(element.metadata),
  };
}

/** A key none of `items` has. */
function freeKey(items: readonly { key: number }[]): number {
  return Math.max(-1, ...items.map((item) => item.key)) + 1;
}

/** An empty snippet to add after `items`. */
export function newSnippetDraft(items: readonly SnippetDraft[]): SnippetDraft {
  return { key: freeKey(items), title: "", language: "", code: "" };
}

/** An empty link to add after `items`. */
export function newLinkDraft(items: readonly LinkDraft[]): LinkDraft {
  return { key: freeKey(items), title: "", url: "" };
}

function blank(text: string): boolean {
  return text.trim() === "";
}

function emptySnippet(item: SnippetDraft): boolean {
  return blank(item.title) && blank(item.language) && blank(item.code);
}

function emptyLink(item: LinkDraft): boolean {
  return blank(item.title) && blank(item.url);
}

/**
 * `source` with `changes` written over it: each text given is set, or removed when undefined, and
 * the other properties, those unknown to the format included, stay. Returns `source` itself when
 * nothing differs. A new item, which has no source, gets only the texts set.
 */
function withChanges<T extends object>(
  source: T | undefined,
  changes: Record<string, string | undefined>,
): T {
  const current: Record<string, unknown> = { ...source };
  const changed = Object.entries(changes).filter(([key, value]) =>
    value === undefined ? key in current : current[key] !== value,
  );
  if (source && changed.length === 0) return source;
  const next = { ...current, ...Object.fromEntries(changed) };
  return Object.fromEntries(Object.entries(next).filter(([, value]) => value !== undefined)) as T;
}

function savedSnippet(item: SnippetDraft): Snippet {
  const before = item.source;
  const changes: Record<string, string | undefined> = {};
  if (item.title !== (before?.title ?? "")) changes.title = optionalText(item.title);
  if (item.language !== (before?.language ?? "")) changes.language = optionalText(item.language);
  // Spaces belong to the code: the first line's indent and the final newline stay.
  if (item.code !== before?.code) changes.code = item.code;
  return withChanges(before, changes);
}

function savedLink(item: LinkDraft): Link {
  const before = item.source;
  const changes: Record<string, string | undefined> = {};
  if (item.title !== (before?.title ?? "")) changes.title = optionalText(item.title);
  if (item.url !== before?.url) changes.url = item.url.trim();
  return withChanges(before, changes);
}

/**
 * The list once `items` are saved over `before`: `before` itself when every item stays the same
 * object in the same place, and undefined, which removes the property, when no item is left. The
 * format allows an empty list, but saving leaves none behind. An item emptied, or added and left
 * empty, is dropped; one that saving leaves as it was stays, even when it looks empty.
 */
function savedList<D extends { source?: T }, T>(
  before: T[] | undefined,
  items: readonly D[],
  save: (item: D) => T,
  empty: (item: D) => boolean,
): T[] | undefined {
  const saved = items.flatMap((item) => {
    const next = save(item);
    return next !== item.source && empty(item) ? [] : [next];
  });
  const same =
    saved.length === (before?.length ?? 0) &&
    saved.every((item, index) => item === before?.[index]);
  if (same) return before;
  return saved.length > 0 ? saved : undefined;
}

/**
 * The metadata once `text` is saved over `before`. Text left as the form first showed it, or JSON
 * of the same value laid out otherwise, keeps `before` itself; emptied text removes the property.
 * Call it only for text without a `metadataError`.
 */
export function savedMetadata(before: Metadata | undefined, text: string): Metadata | undefined {
  if (text === metadataDraft(before)) return before;
  if (blank(text)) return undefined;
  const value = JSON.parse(text) as Metadata;
  return JSON.stringify(value) === JSON.stringify(before) ? before : value;
}

/**
 * The properties the draft changes, by the other fields' rules: a field left as the form first
 * showed it is not touched, changed text is trimmed and an emptied field is removed, except that
 * code keeps its spaces. Snippets and links follow them item by item: an item left as it was stays
 * the same object, a changed one keeps the properties the form does not show, and one emptied, or
 * added and left empty, is dropped. A draft without snippets leaves them as they are. Call it only
 * for a draft without `extrasErrors`.
 */
export function extrasChanges(element: Extras, draft: ExtrasFieldsDraft): Extras {
  const changes: Extras = {};
  if (draft.notes !== (element.notes ?? "")) changes.notes = optionalText(draft.notes);
  if (draft.snippets) {
    const snippets = savedList(element.snippets, draft.snippets, savedSnippet, emptySnippet);
    if (snippets !== element.snippets) changes.snippets = snippets;
  }
  const links = savedList(element.links, draft.links, savedLink, emptyLink);
  if (links !== element.links) changes.links = links;
  const metadata = savedMetadata(element.metadata, draft.metadata);
  if (metadata !== element.metadata) changes.metadata = metadata;
  return changes;
}

/**
 * Why metadata text cannot be saved: it is not JSON, not a JSON object, or has a value that is not
 * a string or a list of strings.
 */
export type MetadataError = "not-json" | "not-object" | "not-text";

/** What keeps metadata text from being saved. Empty text removes the metadata and is fine. */
export function metadataError(text: string): MetadataError | undefined {
  if (blank(text)) return undefined;
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch {
    return "not-json";
  }
  if (typeof value !== "object" || value === null || Array.isArray(value)) return "not-object";
  // Every value, the own "__proto__" key's included, which JSON.parse keeps.
  return Object.values(value).every(isMetadataValue) ? undefined : "not-text";
}

/** Why the draft cannot be saved, by field. */
export type ExtrasErrors = {
  /** The keys of the snippets that have a title or language but no code, in order. */
  code?: number[];
  /** The keys of the links that have a title but no address, in order. */
  url?: number[];
  metadata?: MetadataError;
};

/**
 * What keeps the draft from being saved, because the document would become invalid: a snippet
 * without code or a link without an address, unless the whole item is empty and so dropped, and
 * metadata text that `metadataError` refuses.
 */
export function extrasErrors(draft: ExtrasFieldsDraft): ExtrasErrors {
  const errors: ExtrasErrors = {};
  const code = (draft.snippets ?? [])
    .filter((item) => blank(item.code) && !emptySnippet(item))
    .map((item) => item.key);
  if (code.length > 0) errors.code = code;
  const url = draft.links
    .filter((item) => blank(item.url) && !emptyLink(item))
    .map((item) => item.key);
  if (url.length > 0) errors.url = url;
  const metadata = metadataError(draft.metadata);
  if (metadata) errors.metadata = metadata;
  return errors;
}

/**
 * Whether the detail panel opens `url` as a link: only web and mail addresses open, and anything
 * else shows as text. The modal says so under an address that will not open.
 */
export function opensAsLink(url: string): boolean {
  return /^(https?:|mailto:)/i.test(url.trim());
}

/** What a folded section's row says about the draft. */
export type ExtrasSummary = {
  /** The notes' first line that is not blank, trimmed; undefined when there is none. */
  notes: string | undefined;
  /** One per snippet: its title, or undefined for one without a title. */
  snippets: (string | undefined)[];
  /** One per link: its title, else its address, or undefined for one with neither. */
  links: (string | undefined)[];
  /** The metadata's keys, why it cannot be saved, or undefined when the text is empty. */
  metadata: { keys: string[] } | { error: MetadataError } | undefined;
};

/** What the folded rows of the draft say. Items count as they are, empty ones included. */
export function extrasSummary(draft: ExtrasFieldsDraft): ExtrasSummary {
  const error = metadataError(draft.metadata);
  let metadata: ExtrasSummary["metadata"];
  if (error) metadata = { error };
  else if (!blank(draft.metadata)) metadata = { keys: Object.keys(JSON.parse(draft.metadata)) };
  return {
    notes: draft.notes
      .split("\n")
      .map((line) => line.trim())
      .find((line) => line !== ""),
    snippets: (draft.snippets ?? []).map((item) => item.title.trim() || undefined),
    links: draft.links.map((item) => item.title.trim() || item.url.trim() || undefined),
    metadata,
  };
}
