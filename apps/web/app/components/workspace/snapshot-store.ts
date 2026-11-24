import { type FlowDocument, validateStructure } from "flowbraid";
import { type DocumentStorage, newStorageId } from "./document-store";

/** A document as it was when the user took a snapshot of it, saved in this browser beside it. */
export type StoredSnapshot = {
  /** The id of the saved document the snapshot belongs to. */
  readonly documentId: string;
  /** The snapshot's key under its document in this browser. It is not part of the document format. */
  readonly id: string;
  /** When the snapshot was taken, in milliseconds since the epoch. */
  readonly createdAt: number;
  /** The name the user gave it. Without one, the time it was taken names it. */
  readonly label?: string | undefined;
  readonly document: FlowDocument;
};

export type LoadedSnapshots = {
  /** The document's readable snapshots, the newest first. */
  snapshots: StoredSnapshot[];
  /** Keys of the document's saved snapshots that failed the structure check. They stay in storage. */
  skippedKeys: string[];
};

// One key per snapshot under its document's id, as each document has its own key: two tabs that
// take or delete different snapshots never overwrite each other's, and deleting a document finds
// every snapshot of it by the prefix, readable or not.
const snapshotKeyPrefix = "flowbraid-snapshot:";

function keyPrefixOf(documentId: string): string {
  return `${snapshotKeyPrefix}${documentId}:`;
}

/**
 * The keys of the document's saved snapshots. The ids the app makes hold no colon, so a key whose
 * rest holds one belongs to another document, whose id starts with this one's and a colon.
 */
function snapshotKeys(storage: DocumentStorage, documentId: string): string[] {
  const prefix = keyPrefixOf(documentId);
  const keys: string[] = [];
  for (let index = 0; index < storage.length; index++) {
    const key = storage.key(index);
    if (key?.startsWith(prefix) && !key.slice(prefix.length).includes(":")) keys.push(key);
  }
  return keys;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function readSnapshot(
  documentId: string,
  id: string,
  text: string | null,
): StoredSnapshot | undefined {
  let value: unknown;
  try {
    value = JSON.parse(text ?? "");
  } catch {
    return undefined;
  }
  if (!isRecord(value) || typeof value.createdAt !== "number") return undefined;
  if (!Number.isFinite(value.createdAt)) return undefined;
  const label = value.label;
  if (label !== undefined && typeof label !== "string") return undefined;
  const { document } = validateStructure(value.document);
  return document ? { documentId, id, createdAt: value.createdAt, label, document } : undefined;
}

/**
 * Reads the snapshots of the document. Entries that fail the structure check are left out of the
 * list but kept in storage. Returns undefined when the storage cannot be read.
 */
export function loadSnapshots(
  storage: DocumentStorage,
  documentId: string,
): LoadedSnapshots | undefined {
  try {
    const prefix = keyPrefixOf(documentId);
    const snapshots: StoredSnapshot[] = [];
    const skippedKeys: string[] = [];
    for (const key of snapshotKeys(storage, documentId)) {
      const entry = readSnapshot(documentId, key.slice(prefix.length), storage.getItem(key));
      if (entry) snapshots.push(entry);
      else skippedKeys.push(key);
    }
    snapshots.sort((a, b) => b.createdAt - a.createdAt || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
    return { snapshots, skippedKeys };
  } catch {
    return undefined;
  }
}

/**
 * Saves the snapshot under its document; saving it again, such as with another label, replaces it.
 * Returns false when storage refuses it, for example when full.
 */
export function saveSnapshot(storage: DocumentStorage, snapshot: StoredSnapshot): boolean {
  try {
    storage.setItem(
      `${keyPrefixOf(snapshot.documentId)}${snapshot.id}`,
      JSON.stringify({
        createdAt: snapshot.createdAt,
        label: snapshot.label,
        document: snapshot.document,
      }),
    );
    return true;
  } catch {
    return false;
  }
}

/**
 * Saves `document`, the version of the document as it is now, as a new snapshot of it. The snapshot
 * keeps that version itself: versions are never changed in place. Returns undefined when storage
 * refuses it.
 */
export function takeSnapshot(
  storage: DocumentStorage,
  documentId: string,
  document: FlowDocument,
  label?: string,
  createdAt = Date.now(),
  id = newStorageId(),
): StoredSnapshot | undefined {
  const snapshot: StoredSnapshot = { documentId, id, createdAt, label, document };
  return saveSnapshot(storage, snapshot) ? snapshot : undefined;
}

/**
 * Saves the snapshot with `label`, or with none when it is undefined. Returns the renamed snapshot,
 * or undefined when storage refuses it.
 */
export function renameSnapshot(
  storage: DocumentStorage,
  snapshot: StoredSnapshot,
  label: string | undefined,
): StoredSnapshot | undefined {
  const renamed = { ...snapshot, label };
  return saveSnapshot(storage, renamed) ? renamed : undefined;
}

/** Removes the saved snapshot. Returns false when storage refuses it. */
export function removeSnapshot(storage: DocumentStorage, documentId: string, id: string): boolean {
  try {
    storage.removeItem(`${keyPrefixOf(documentId)}${id}`);
    return true;
  } catch {
    return false;
  }
}

/**
 * Removes every saved snapshot of the document, those that fail the structure check included, so
 * that none is left behind without it. Returns false when storage refuses it.
 */
export function removeSnapshots(storage: DocumentStorage, documentId: string): boolean {
  try {
    for (const key of snapshotKeys(storage, documentId)) storage.removeItem(key);
    return true;
  } catch {
    return false;
  }
}
