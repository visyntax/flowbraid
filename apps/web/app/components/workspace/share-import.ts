import { readDocumentLink } from "flowbraid";
import { type DocumentStorage, importDocument, type StoredDocument } from "./document-store";
import type { ShareFailure } from "./share-message";

/** What copying a share link's document into the workspace did. */
export type SharedImport =
  /** The address's part from "#" holds no link. */
  | { kind: "no-link" }
  /** The copy, saved as a new document and remembered as the one opened last. */
  | { kind: "imported"; entry: StoredDocument }
  /** The link gave no document, or storage refused the copy. */
  | { kind: "failed"; failure: ShareFailure };

/**
 * Reads the document a share link carries in the address's part from "#" and saves a copy of it
 * the way the samples page saves one: a new document even when one of the same name is there,
 * remembered as the one opened last, so that the workspace opens it next. Once `signal` aborts, as
 * when the page goes away while the link is read, nothing is saved and the result is undefined.
 */
export async function importSharedDocument(
  hash: string,
  storage: DocumentStorage,
  signal?: AbortSignal,
): Promise<SharedImport | undefined> {
  const result = await readDocumentLink(hash);
  if (signal?.aborted) return undefined;
  if (!result) return { kind: "no-link" };
  if (!result.document) return { kind: "failed", failure: result.failure };
  const entry = importDocument(storage, result.document);
  return entry ? { kind: "imported", entry } : { kind: "failed", failure: { kind: "storage" } };
}
