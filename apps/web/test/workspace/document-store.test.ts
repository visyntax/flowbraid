import type { FlowDocument } from "flowbraid";
import { describe, expect, it } from "vitest";
import {
  createStoredDocument,
  type DocumentStorage,
  documentToOpen,
  importDocument,
  loadDocuments,
  openDocumentStorage,
  readLastDocumentId,
  removeDocument,
  saveDocument,
  writeLastDocumentId,
} from "../../app/components/workspace/document-store";
import { commerceExample } from "../../app/samples/commerce";

function memoryStorage(initial: Record<string, string> = {}) {
  const items = new Map(Object.entries(initial));
  return {
    items,
    get length() {
      return items.size;
    },
    key: (index: number) => [...items.keys()][index] ?? null,
    getItem: (key: string) => items.get(key) ?? null,
    setItem: (key: string, value: string) => {
      items.set(key, value);
    },
    removeItem: (key: string) => {
      items.delete(key);
    },
  } satisfies DocumentStorage & { items: Map<string, string> };
}

function blockedStorage(): DocumentStorage {
  const fail = () => {
    throw new DOMException("The operation is insecure.", "SecurityError");
  };
  return {
    get length(): number {
      return fail();
    },
    key: fail,
    getItem: fail,
    setItem: fail,
    removeItem: fail,
  };
}

function documentNamed(name: string): FlowDocument {
  return {
    format: "flowbraid",
    version: 1,
    name,
    nodes: [{ id: "a", type: "app", name: "A" }],
    edges: [],
  };
}

describe("document store", () => {
  it("loads saved documents in the order they were created and ignores other keys", () => {
    const storage = memoryStorage({ "flowbraid-drag-locked": "true" });
    saveDocument(storage, { id: "c", createdAt: 30, document: documentNamed("Third") });
    saveDocument(storage, { id: "b", createdAt: 10, document: documentNamed("First of two") });
    saveDocument(storage, { id: "a", createdAt: 10, document: documentNamed("First") });
    expect(loadDocuments(storage)).toEqual({
      documents: [
        { id: "a", createdAt: 10, document: documentNamed("First") },
        { id: "b", createdAt: 10, document: documentNamed("First of two") },
        { id: "c", createdAt: 30, document: documentNamed("Third") },
      ],
      skippedKeys: [],
    });
  });

  it("stores one key per document and replaces it when the document is saved again", () => {
    const storage = memoryStorage();
    saveDocument(storage, { id: "a", createdAt: 1, document: documentNamed("Before") });
    saveDocument(storage, { id: "a", createdAt: 1, document: documentNamed("After") });
    expect([...storage.items.keys()]).toEqual(["flowbraid-document:a"]);
    expect(loadDocuments(storage)?.documents).toEqual([
      { id: "a", createdAt: 1, document: documentNamed("After") },
    ]);
  });

  it("keeps properties the format does not know, and the order of all properties", () => {
    const document = {
      format: "flowbraid",
      "x-owner": "payments",
      version: 1,
      name: "Extended",
      nodes: [{ "x-team": "core", name: "A", type: "app", id: "a" }],
      edges: [],
    } as FlowDocument;
    // A copy saved and loaded again, as after importing a file and reloading.
    const storage = memoryStorage();
    importDocument(storage, document, 1, "a");
    const loaded = loadDocuments(storage)?.documents[0]?.document;
    expect(loaded).toEqual(document);
    expect(JSON.stringify(loaded)).toBe(JSON.stringify(document));
  });

  it("leaves entries that fail the structure check out of the list and keeps them in storage", () => {
    const storage = memoryStorage({
      "flowbraid-document:not-json": "{",
      "flowbraid-document:no-date": JSON.stringify({ document: documentNamed("No date") }),
      "flowbraid-document:bad-date": JSON.stringify({
        createdAt: "1",
        document: documentNamed("Bad date"),
      }),
      "flowbraid-document:bad-format": JSON.stringify({
        createdAt: 1,
        document: { ...documentNamed("Other format"), format: "other" },
      }),
      "flowbraid-document:future": JSON.stringify({
        createdAt: 1,
        document: { ...documentNamed("Future"), version: 2 },
      }),
    });
    // Reference errors are not structure errors: such a document opens and shows its warnings.
    const dangling: FlowDocument = {
      ...documentNamed("Dangling"),
      edges: [{ id: "a-t", from: "a", to: "missing", type: "publish" }],
    };
    saveDocument(storage, { id: "dangling", createdAt: 2, document: dangling });
    const before = new Map(storage.items);
    const loaded = loadDocuments(storage);
    expect(loaded?.documents).toEqual([{ id: "dangling", createdAt: 2, document: dangling }]);
    expect(loaded?.skippedKeys.toSorted()).toEqual([
      "flowbraid-document:bad-date",
      "flowbraid-document:bad-format",
      "flowbraid-document:future",
      "flowbraid-document:no-date",
      "flowbraid-document:not-json",
    ]);
    expect(storage.items).toEqual(before);
  });

  it("removes a saved document and nothing else", () => {
    const storage = memoryStorage({ "flowbraid-drag-locked": "true" });
    saveDocument(storage, { id: "a", createdAt: 1, document: documentNamed("A") });
    saveDocument(storage, { id: "b", createdAt: 2, document: documentNamed("B") });
    expect(removeDocument(storage, "a")).toBe(true);
    expect(loadDocuments(storage)?.documents.map((entry) => entry.id)).toEqual(["b"]);
    expect(storage.items.get("flowbraid-drag-locked")).toBe("true");
  });

  it("remembers the document opened last", () => {
    const storage = memoryStorage();
    expect(readLastDocumentId(storage)).toBeUndefined();
    writeLastDocumentId(storage, "b");
    expect(readLastDocumentId(storage)).toBe("b");
  });

  it("opens the document opened last while it exists, otherwise the first one", () => {
    const documents = [
      { id: "a", createdAt: 1, document: documentNamed("A") },
      { id: "b", createdAt: 2, document: documentNamed("B") },
    ];
    expect(documentToOpen(documents, "b")).toBe(documents[1]);
    expect(documentToOpen(documents, "deleted")).toBe(documents[0]);
    expect(documentToOpen(documents, undefined)).toBe(documents[0]);
    expect(documentToOpen([], "b")).toBeUndefined();
  });

  it("copies a sample so that editing the copy leaves the sample as it is", () => {
    const names = commerceExample.nodes.map((node) => node.name);
    const copy = createStoredDocument(commerceExample, 5, "copy");
    expect(copy).toEqual({ id: "copy", createdAt: 5, document: commerceExample });
    for (const node of copy.document.nodes) node.name = "Changed";
    expect(commerceExample.nodes.map((node) => node.name)).toEqual(names);
  });

  it("gives each new document its own id", () => {
    const first = createStoredDocument(commerceExample);
    const second = createStoredDocument(commerceExample);
    expect(first.id).toMatch(/^[0-9a-f]{16}$/);
    expect(second.id).not.toBe(first.id);
  });

  it("imports a copy as a new document to open next", () => {
    const storage = memoryStorage();
    saveDocument(storage, { id: "a", createdAt: 1, document: documentNamed("A") });
    const copy = importDocument(storage, commerceExample, 7, "copy");
    expect(copy).toEqual({ id: "copy", createdAt: 7, document: commerceExample });
    expect(copy?.document).not.toBe(commerceExample);
    expect(loadDocuments(storage)?.documents.map((entry) => entry.id)).toEqual(["a", "copy"]);
    expect(readLastDocumentId(storage)).toBe("copy");
  });

  it("reports blocked or full storage instead of throwing", () => {
    expect(openDocumentStorage()).toBeUndefined(); // No window, as on the server.
    expect(openDocumentStorage(() => null)).toBeUndefined();
    expect(
      openDocumentStorage(() => {
        throw new DOMException("The operation is insecure.", "SecurityError");
      }),
    ).toBeUndefined();
    const blocked = blockedStorage();
    expect(loadDocuments(blocked)).toBeUndefined();
    expect(saveDocument(blocked, createStoredDocument(commerceExample))).toBe(false);
    expect(removeDocument(blocked, "a")).toBe(false);
    expect(importDocument(blocked, commerceExample)).toBeUndefined();
    expect(readLastDocumentId(blocked)).toBeUndefined();
    expect(() => writeLastDocumentId(blocked, "a")).not.toThrow();
  });
});
