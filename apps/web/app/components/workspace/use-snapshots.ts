import type { FlowDocument } from "flowbraid";
import { useEffect, useState } from "react";
import type { DocumentStorage } from "./document-store";
import {
  loadSnapshots,
  removeSnapshot,
  removeSnapshots,
  renameSnapshot,
  type StoredSnapshot,
  takeSnapshot,
} from "./snapshot-store";

/**
 * The snapshots of the documents shown so far, each document's read from storage the first time it
 * is shown. Taking, renaming and deleting a snapshot saves at once and says whether storage took
 * it; the list follows. None of it is in the documents' undo histories, like adding or deleting a
 * document. A reload reads them again, so another tab's snapshots show after one.
 */
export function useSnapshots(storage: DocumentStorage, documentId: string) {
  const [lists, setLists] = useState<ReadonlyMap<string, readonly StoredSnapshot[]>>(
    () => new Map(),
  );
  const list = lists.get(documentId);
  useEffect(() => {
    if (list !== undefined) return;
    const loaded = loadSnapshots(storage, documentId);
    for (const key of loaded?.skippedKeys ?? []) {
      console.warn(`Flowbraid: "${key}" in this browser's storage is not a readable snapshot.`);
    }
    setLists((current) => new Map(current).set(documentId, loaded?.snapshots ?? []));
  }, [storage, documentId, list]);

  const update = (
    id: string,
    change: (snapshots: readonly StoredSnapshot[]) => readonly StoredSnapshot[],
  ) => setLists((current) => new Map(current).set(id, change(current.get(id) ?? [])));

  return {
    /** The shown document's snapshots, the newest first; undefined until they are read. */
    list,
    /** Takes a snapshot of `document`, the shown document as it is now. */
    take(document: FlowDocument, label: string | undefined): boolean {
      const snapshot = takeSnapshot(storage, documentId, document, label);
      if (!snapshot) return false;
      update(documentId, (current) => [snapshot, ...current]);
      return true;
    },
    rename(snapshot: StoredSnapshot, label: string | undefined): boolean {
      const renamed = renameSnapshot(storage, snapshot, label);
      if (!renamed) return false;
      update(snapshot.documentId, (current) =>
        current.map((each) => (each.id === snapshot.id ? renamed : each)),
      );
      return true;
    },
    remove(snapshot: StoredSnapshot): boolean {
      if (!removeSnapshot(storage, snapshot.documentId, snapshot.id)) return false;
      update(snapshot.documentId, (current) => current.filter((each) => each.id !== snapshot.id));
      return true;
    },
    /** Removes the snapshots of a document that was just deleted, readable or not. */
    removeAll(id: string): void {
      removeSnapshots(storage, id);
      setLists((current) => {
        const next = new Map(current);
        next.delete(id);
        return next;
      });
    },
  };
}
