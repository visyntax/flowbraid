import type { FlowDocument } from "flowbraid";
import { describe, expect, it } from "vitest";
import {
  type DocumentStorage,
  loadDocuments,
  saveDocument,
} from "../../app/components/workspace/document-store";
import {
  loadSnapshots,
  removeSnapshot,
  removeSnapshots,
  renameSnapshot,
  saveSnapshot,
  takeSnapshot,
} from "../../app/components/workspace/snapshot-store";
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

describe("snapshot store", () => {
  it("loads only the document's snapshots, the newest first", () => {
    const storage = memoryStorage({ "flowbraid-drag-locked": "true" });
    saveDocument(storage, { id: "doc", createdAt: 1, document: documentNamed("Now") });
    takeSnapshot(storage, "doc", documentNamed("First"), undefined, 10, "s1");
    takeSnapshot(storage, "doc", documentNamed("Third"), "Before the release", 30, "s3");
    takeSnapshot(storage, "doc", documentNamed("Second of two"), undefined, 20, "s2b");
    takeSnapshot(storage, "doc", documentNamed("Second"), undefined, 20, "s2a");
    takeSnapshot(storage, "other", documentNamed("Other"), undefined, 40, "o1");
    // A document whose id starts with this one's and a colon is another document.
    takeSnapshot(storage, "doc:copy", documentNamed("Copy"), undefined, 50, "c1");
    expect(loadSnapshots(storage, "doc")).toEqual({
      snapshots: [
        {
          documentId: "doc",
          id: "s3",
          createdAt: 30,
          label: "Before the release",
          document: documentNamed("Third"),
        },
        { documentId: "doc", id: "s2a", createdAt: 20, document: documentNamed("Second") },
        { documentId: "doc", id: "s2b", createdAt: 20, document: documentNamed("Second of two") },
        { documentId: "doc", id: "s1", createdAt: 10, document: documentNamed("First") },
      ],
      skippedKeys: [],
    });
    expect(loadSnapshots(storage, "doc:copy")?.snapshots.map((snapshot) => snapshot.id)).toEqual([
      "c1",
    ]);
    expect(loadSnapshots(storage, "none")).toEqual({ snapshots: [], skippedKeys: [] });
    // Snapshots are not documents.
    expect(loadDocuments(storage)?.documents.map((entry) => entry.id)).toEqual(["doc"]);
  });

  it("stores one key per snapshot beside its document, with a label only when it has one", () => {
    const storage = memoryStorage();
    const snapshot = takeSnapshot(storage, "doc", documentNamed("Then"), undefined, 5, "s1");
    expect(snapshot).toEqual({
      documentId: "doc",
      id: "s1",
      createdAt: 5,
      document: documentNamed("Then"),
    });
    expect([...storage.items.keys()]).toEqual(["flowbraid-snapshot:doc:s1"]);
    expect(JSON.parse(storage.items.get("flowbraid-snapshot:doc:s1") ?? "")).toEqual({
      createdAt: 5,
      document: documentNamed("Then"),
    });
    expect(Object.keys(JSON.parse(storage.items.get("flowbraid-snapshot:doc:s1") ?? ""))).toEqual([
      "createdAt",
      "document",
    ]);
  });

  it("keeps the version it is given, and saved and loaded again, its properties and their order", () => {
    const document = {
      format: "flowbraid",
      "x-owner": "payments",
      version: 1,
      name: "Extended",
      nodes: [{ "x-team": "core", name: "A", type: "app", id: "a" }],
      edges: [],
    } as FlowDocument;
    const storage = memoryStorage();
    expect(takeSnapshot(storage, "doc", document, undefined, 1, "s1")?.document).toBe(document);
    const loaded = loadSnapshots(storage, "doc")?.snapshots[0]?.document;
    expect(loaded).toEqual(document);
    expect(JSON.stringify(loaded)).toBe(JSON.stringify(document));
  });

  it("renames a snapshot in its key, and takes the label away when given none", () => {
    const storage = memoryStorage();
    const snapshot = takeSnapshot(storage, "doc", documentNamed("Then"), "Draft", 5, "s1");
    if (!snapshot) throw new Error("The snapshot was not taken.");
    const renamed = renameSnapshot(storage, snapshot, "Before the release");
    expect(renamed).toEqual({ ...snapshot, label: "Before the release" });
    expect(loadSnapshots(storage, "doc")?.snapshots).toEqual([renamed]);
    const unnamed = renamed && renameSnapshot(storage, renamed, undefined);
    expect(unnamed?.label).toBeUndefined();
    expect(loadSnapshots(storage, "doc")?.snapshots).toEqual([
      { documentId: "doc", id: "s1", createdAt: 5, document: documentNamed("Then") },
    ]);
    expect([...storage.items.keys()]).toEqual(["flowbraid-snapshot:doc:s1"]);
  });

  it("leaves entries that fail the structure check out of the list and keeps them in storage", () => {
    const storage = memoryStorage({
      "flowbraid-snapshot:doc:not-json": "{",
      "flowbraid-snapshot:doc:no-date": JSON.stringify({ document: documentNamed("No date") }),
      "flowbraid-snapshot:doc:bad-label": JSON.stringify({
        createdAt: 1,
        label: 12,
        document: documentNamed("Bad label"),
      }),
      "flowbraid-snapshot:doc:bad-format": JSON.stringify({
        createdAt: 1,
        document: { ...documentNamed("Other format"), format: "other" },
      }),
      "flowbraid-snapshot:doc:old-metadata": JSON.stringify({
        createdAt: 1,
        document: { ...documentNamed("Old metadata"), metadata: { partitions: 12 } },
      }),
    });
    takeSnapshot(storage, "doc", documentNamed("Readable"), "", 2, "readable");
    const before = new Map(storage.items);
    const loaded = loadSnapshots(storage, "doc");
    expect(loaded?.snapshots).toEqual([
      {
        documentId: "doc",
        id: "readable",
        createdAt: 2,
        label: "",
        document: documentNamed("Readable"),
      },
    ]);
    expect(loaded?.skippedKeys.toSorted()).toEqual([
      "flowbraid-snapshot:doc:bad-format",
      "flowbraid-snapshot:doc:bad-label",
      "flowbraid-snapshot:doc:no-date",
      "flowbraid-snapshot:doc:not-json",
      "flowbraid-snapshot:doc:old-metadata",
    ]);
    expect(storage.items).toEqual(before);
  });

  it("removes one snapshot, or every snapshot of a document, readable or not, and nothing else", () => {
    const storage = memoryStorage({
      "flowbraid-drag-locked": "true",
      "flowbraid-snapshot:doc:broken": "{",
    });
    saveDocument(storage, { id: "doc", createdAt: 1, document: documentNamed("Now") });
    takeSnapshot(storage, "doc", documentNamed("First"), undefined, 10, "s1");
    takeSnapshot(storage, "doc", documentNamed("Second"), undefined, 20, "s2");
    takeSnapshot(storage, "other", documentNamed("Other"), undefined, 30, "o1");
    takeSnapshot(storage, "doc:copy", documentNamed("Copy"), undefined, 40, "c1");
    expect(removeSnapshot(storage, "doc", "s1")).toBe(true);
    expect(loadSnapshots(storage, "doc")?.snapshots.map((snapshot) => snapshot.id)).toEqual(["s2"]);
    expect(removeSnapshots(storage, "doc")).toBe(true);
    expect([...storage.items.keys()].toSorted()).toEqual([
      "flowbraid-document:doc",
      "flowbraid-drag-locked",
      "flowbraid-snapshot:doc:copy:c1",
      "flowbraid-snapshot:other:o1",
    ]);
  });

  it("gives each new snapshot its own id", () => {
    const storage = memoryStorage();
    const first = takeSnapshot(storage, "doc", commerceExample);
    const second = takeSnapshot(storage, "doc", commerceExample);
    expect(first?.id).toMatch(/^[0-9a-f]{16}$/);
    expect(second?.id).not.toBe(first?.id);
    expect(loadSnapshots(storage, "doc")?.snapshots).toHaveLength(2);
  });

  it("reports blocked or full storage instead of throwing", () => {
    const blocked = blockedStorage();
    const snapshot = { documentId: "doc", id: "s1", createdAt: 1, document: commerceExample };
    expect(loadSnapshots(blocked, "doc")).toBeUndefined();
    expect(takeSnapshot(blocked, "doc", commerceExample)).toBeUndefined();
    expect(saveSnapshot(blocked, snapshot)).toBe(false);
    expect(renameSnapshot(blocked, snapshot, "Renamed")).toBeUndefined();
    expect(removeSnapshot(blocked, "doc", "s1")).toBe(false);
    expect(removeSnapshots(blocked, "doc")).toBe(false);
  });
});
