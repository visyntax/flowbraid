import { type FlowDocument, makeDocumentLink } from "flowbraid";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  type DocumentStorage,
  loadDocuments,
  readLastDocumentId,
} from "../../app/components/workspace/document-store";
import { importSharedDocument } from "../../app/components/workspace/share-import";
import { inventoryExample } from "../../app/samples/inventory";
import { settlementExample } from "../../app/samples/settlement";

function memoryStorage() {
  const items = new Map<string, string>();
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

function fullStorage(): DocumentStorage {
  return {
    ...memoryStorage(),
    setItem: () => {
      throw new DOMException("The quota has been exceeded.", "QuotaExceededError");
    },
  };
}

async function linkFor(doc: FlowDocument): Promise<string> {
  const made = await makeDocumentLink(doc);
  if (made.kind !== "made") throw new Error(`no link: ${made.kind}`);
  return made.hash;
}

const plainLink = (value: unknown) => `#json=${encodeURIComponent(JSON.stringify(value))}`;

describe("importSharedDocument", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("saves the link's document as a new document, the one the workspace opens next", async () => {
    const storage = memoryStorage();
    const imported = await importSharedDocument(await linkFor(settlementExample), storage);
    expect(imported?.kind).toBe("imported");
    const documents = loadDocuments(storage)?.documents ?? [];
    expect(documents.map((entry) => entry.document)).toStrictEqual([settlementExample]);
    expect(readLastDocumentId(storage)).toBe(documents[0]?.id);
    expect(imported?.kind === "imported" && imported.entry.id).toBe(documents[0]?.id);
  });

  it("adds another copy each time, and reads a plain link as well", async () => {
    // The list is in the order of saving; copies saved in the same millisecond would fall back to
    // the order of their random ids, so each copy is saved a millisecond after the one before.
    let now = Date.now();
    vi.spyOn(Date, "now").mockImplementation(() => now++);
    const storage = memoryStorage();
    const link = await linkFor(settlementExample);
    await importSharedDocument(link, storage);
    await importSharedDocument(link, storage);
    await importSharedDocument(plainLink(inventoryExample), storage);
    const documents = loadDocuments(storage)?.documents ?? [];
    expect(documents.map((entry) => entry.document.name)).toStrictEqual([
      settlementExample.name,
      settlementExample.name,
      inventoryExample.name,
    ]);
    expect(new Set(documents.map((entry) => entry.id)).size).toBe(3);
  });

  it("saves nothing when the address holds no link", async () => {
    for (const hash of ["", "#", "#main", "#share=abc"]) {
      const storage = memoryStorage();
      expect(await importSharedDocument(hash, storage)).toStrictEqual({ kind: "no-link" });
      expect(storage.items.size).toBe(0);
    }
  });

  it("says why a link gives no document, and saves nothing", async () => {
    const storage = memoryStorage();
    const broken = await importSharedDocument("#deflate=@@@", storage);
    expect(broken).toStrictEqual({ kind: "failed", failure: { kind: "broken" } });
    const notFlowbraid = await importSharedDocument(plainLink({ name: "Not one" }), storage);
    expect(notFlowbraid).toStrictEqual({ kind: "failed", failure: { kind: "not-flowbraid" } });
    const invalid = await importSharedDocument(
      plainLink({ ...inventoryExample, nodes: [{ id: "a", type: "server", name: "A" }] }),
      storage,
    );
    expect(invalid?.kind === "failed" && invalid.failure.kind).toBe("invalid");
    expect(storage.items.size).toBe(0);
  });

  it("says when storage refuses the copy", async () => {
    const imported = await importSharedDocument(await linkFor(settlementExample), fullStorage());
    expect(imported).toStrictEqual({ kind: "failed", failure: { kind: "storage" } });
  });

  it("saves nothing once the signal aborts while the link is read", async () => {
    const storage = memoryStorage();
    const controller = new AbortController();
    const link = await linkFor(settlementExample);
    const pending = importSharedDocument(link, storage, controller.signal);
    controller.abort();
    expect(await pending).toBeUndefined();
    expect(storage.items.size).toBe(0);
  });
});
