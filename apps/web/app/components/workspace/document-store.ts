import { type FlowDocument, validateStructure } from "flowbraid";

/** A document saved in this browser. */
export type StoredDocument = {
  /** The document's key in this browser. It is not part of the document format. */
  readonly id: string;
  /** When the document was first saved, in milliseconds since the epoch. It orders the list. */
  readonly createdAt: number;
  readonly document: FlowDocument;
};

export type DocumentStorage = Pick<
  Storage,
  "length" | "key" | "getItem" | "setItem" | "removeItem"
>;

export type LoadedDocuments = {
  /** Readable documents in the order they were created. */
  documents: StoredDocument[];
  /** Keys of saved entries that failed the structure check. They stay in storage. */
  skippedKeys: string[];
};

// One key per document and no index key: two tabs that add or delete different documents never
// overwrite each other's list.
const documentKeyPrefix = "flowbraid-document:";
const lastDocumentKey = "flowbraid-last-document";

/** The browser's storage, or undefined when it is blocked or missing, as on the server. */
export function openDocumentStorage(
  get: () => DocumentStorage | null = () => window.localStorage,
): DocumentStorage | undefined {
  try {
    return get() ?? undefined;
  } catch {
    return undefined;
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function readEntry(id: string, text: string | null): StoredDocument | undefined {
  let value: unknown;
  try {
    value = JSON.parse(text ?? "");
  } catch {
    return undefined;
  }
  if (!isRecord(value) || typeof value.createdAt !== "number") return undefined;
  if (!Number.isFinite(value.createdAt)) return undefined;
  const { document } = validateStructure(value.document);
  return document ? { id, createdAt: value.createdAt, document } : undefined;
}

/**
 * Reads every saved document. Entries that fail the structure check are left out of the list but
 * kept in storage. Returns undefined when the storage cannot be read.
 */
export function loadDocuments(storage: DocumentStorage): LoadedDocuments | undefined {
  try {
    const keys: string[] = [];
    for (let index = 0; index < storage.length; index++) {
      const key = storage.key(index);
      if (key?.startsWith(documentKeyPrefix)) keys.push(key);
    }
    const documents: StoredDocument[] = [];
    const skippedKeys: string[] = [];
    for (const key of keys) {
      const entry = readEntry(key.slice(documentKeyPrefix.length), storage.getItem(key));
      if (entry) documents.push(entry);
      else skippedKeys.push(key);
    }
    documents.sort((a, b) => a.createdAt - b.createdAt || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
    return { documents, skippedKeys };
  } catch {
    return undefined;
  }
}

/** Saves the document under its id. Returns false when storage refuses it, for example when full. */
export function saveDocument(storage: DocumentStorage, entry: StoredDocument): boolean {
  try {
    storage.setItem(
      `${documentKeyPrefix}${entry.id}`,
      JSON.stringify({ createdAt: entry.createdAt, document: entry.document }),
    );
    return true;
  } catch {
    return false;
  }
}

/** Removes the saved document. Returns false when storage refuses it. */
export function removeDocument(storage: DocumentStorage, id: string): boolean {
  try {
    storage.removeItem(`${documentKeyPrefix}${id}`);
    return true;
  } catch {
    return false;
  }
}

/**
 * A new id for a saved document or snapshot: 64 random bits as hex. getRandomValues also works
 * outside secure contexts, unlike randomUUID.
 */
export function newStorageId(): string {
  return Array.from(crypto.getRandomValues(new Uint8Array(8)), (byte) =>
    byte.toString(16).padStart(2, "0"),
  ).join("");
}

/** A new saved document holding a deep copy, so editing it leaves the source, such as a sample, as it is. */
export function createStoredDocument(
  document: FlowDocument,
  createdAt = Date.now(),
  id = newStorageId(),
): StoredDocument {
  return { id, createdAt, document: structuredClone(document) };
}

/** The id of the document opened last, or undefined when none is remembered or storage fails. */
export function readLastDocumentId(storage: DocumentStorage): string | undefined {
  try {
    return storage.getItem(lastDocumentKey) ?? undefined;
  } catch {
    return undefined;
  }
}

export function writeLastDocumentId(storage: DocumentStorage, id: string): void {
  try {
    storage.setItem(lastDocumentKey, id);
  } catch {
    // Without it the workspace opens the first document after a reload.
  }
}

/**
 * Saves a copy of `document`, a sample, a new document or a file's, as a new document and
 * remembers it as the one opened last, so the workspace opens it next. Returns undefined when
 * storage refuses the copy.
 */
export function importDocument(
  storage: DocumentStorage,
  document: FlowDocument,
  createdAt = Date.now(),
  id?: string,
): StoredDocument | undefined {
  const entry = createStoredDocument(document, createdAt, id);
  if (!saveDocument(storage, entry)) return undefined;
  writeLastDocumentId(storage, entry.id);
  return entry;
}

/** The document to open: the one opened last while it still exists, otherwise the first one. */
export function documentToOpen(
  documents: readonly StoredDocument[],
  lastId: string | undefined,
): StoredDocument | undefined {
  return documents.find((entry) => entry.id === lastId) ?? documents[0];
}
