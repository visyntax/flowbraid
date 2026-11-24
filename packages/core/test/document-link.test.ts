import { randomBytes } from "node:crypto";
import { deflateSync } from "node:zlib";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  type FlowDocument,
  LINK_TEXT_MAX_BYTES,
  LINK_VALUE_MAX_CHARS,
  makeDocumentLink,
  readDocumentLink,
} from "../src";
import {
  commerceExample,
  commercePlanExample,
  inventoryExample,
  settlementExample,
  trackingExample,
} from "./fixtures";

const samples = [
  settlementExample,
  trackingExample,
  commerceExample,
  commercePlanExample,
  inventoryExample,
];

const ordersDocument: FlowDocument = {
  format: "flowbraid",
  version: 1,
  name: "Orders",
  nodes: [
    { id: "orders", type: "app", name: "Orders" },
    { id: "order-events", type: "topic", name: "order-events" },
  ],
  edges: [{ id: "orders-events", from: "orders", to: "order-events", type: "publish" }],
};

/** A `#json=` link made as the guide tells people to: `encodeURIComponent` of the JSON. */
function plainHash(value: unknown): string {
  return `#json=${encodeURIComponent(JSON.stringify(value))}`;
}

/** What `location.hash` gives for a `#json=` link typed into the address bar by hand. */
function typedHash(text: string): string {
  return new URL(`https://example.test/share#json=${text}`).hash;
}

/**
 * A `#deflate=` link made by a script with zlib. `padded` keeps the base64 padding, as Python's
 * `base64.urlsafe_b64encode` does.
 */
function scriptHash(bytes: string | Uint8Array, padded = false): string {
  const packed = deflateSync(typeof bytes === "string" ? Buffer.from(bytes) : bytes);
  const value = padded
    ? packed.toString("base64").replace(/\+/g, "-").replace(/\//g, "_")
    : packed.toString("base64url");
  return `#deflate=${value}`;
}

async function madeHash(doc: FlowDocument): Promise<string> {
  const made = await makeDocumentLink(doc);
  if (made.kind !== "made") throw new Error(`No link made: ${made.kind}`);
  return made.hash;
}

async function failureOf(hash: string) {
  return (await readDocumentLink(hash))?.failure;
}

/** The document comes back equal, and as the same JSON text, so with its properties' order. */
async function expectSameDocument(hash: string, doc: unknown): Promise<void> {
  const read = await readDocumentLink(hash);
  expect(read?.failure).toBeUndefined();
  expect(read?.document).toStrictEqual(doc);
  expect(JSON.stringify(read?.document)).toBe(JSON.stringify(doc));
}

/** The document with notes of `count` characters, each one UTF-8 byte that encoding keeps. */
function withNotes(count: number): FlowDocument {
  return { ...ordersDocument, notes: "x".repeat(count) };
}

const emptyNotesText = JSON.stringify(withNotes(0));

/** The document whose JSON is `bytes` long. */
function documentOfSize(bytes: number): FlowDocument {
  return withNotes(bytes - emptyNotesText.length);
}

describe("document links", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("brings each sample back through a made link and a #json= link", async () => {
    for (const doc of samples) {
      const hash = await madeHash(doc);
      expect(hash).toMatch(/^#deflate=[A-Za-z0-9_-]+$/);
      await expectSameDocument(hash, doc);
      await expectSameDocument(plainHash(doc), doc);
    }
  });

  it("keeps unknown properties, the properties' order, Korean, emoji and __proto__ keys", async () => {
    // JSON.parse keeps "__proto__" as an own property, as a file or a link gives it.
    const text =
      '{"name":"결제 정산 흐름 💸","x-owner":"결제팀","format":"flowbraid","version":1,' +
      '"description":"주문이 들어오면 정산까지 🧾","metadata":{"__proto__":"a","팀":["결제","정산"]},' +
      '"nodes":[{"x-color":"#fff","name":"주문","type":"app","id":"orders","position":{"y":2,"x":1}},' +
      '{"id":"order-events","type":"topic","name":"주문 이벤트"}],' +
      '"edges":[{"type":"publish","to":"order-events","from":"orders","id":"e","x-weight":2}]}';
    for (const hash of [await madeHash(JSON.parse(text)), `#json=${encodeURIComponent(text)}`]) {
      const read = await readDocumentLink(hash);
      expect(JSON.stringify(read?.document)).toBe(text);
      expect(Object.hasOwn(read?.document?.metadata ?? {}, "__proto__")).toBe(true);
    }
  });

  it("brings back %, +, & and # in a #json= value made with encodeURIComponent", async () => {
    const doc: FlowDocument = {
      ...ordersDocument,
      description: "A%20B, 100%25, 100%, a+b, c&d, e#f",
      links: [{ url: "https://example.test/a%2Fb?q=a+b&r=%25#top" }],
    };
    await expectSameDocument(plainHash(doc), doc);
  });

  it("reads JSON typed into the address bar, whose % keeps its percent-encoding meaning", async () => {
    // The address bar percent-encodes the spaces, the quotes and the Korean; + and & stay.
    const typed = (description: string) =>
      typedHash(JSON.stringify({ ...ordersDocument, name: "주문 흐름", description }));
    expect(typed("a+b").includes("%22")).toBe(true);
    expect((await readDocumentLink(typed("a+b, c&d, 100%25")))?.document).toStrictEqual({
      ...ordersDocument,
      name: "주문 흐름",
      description: "a+b, c&d, 100%",
    });
    expect((await readDocumentLink(typed("A%20B")))?.document?.description).toBe("A B");
    expect(await failureOf(typed("100%"))).toEqual({ kind: "broken" });
  });

  it("reads #deflate= links a script makes with zlib, with or without padding", async () => {
    let padded = 0;
    for (const doc of samples) {
      const text = JSON.stringify(doc);
      await expectSameDocument(scriptHash(text), doc);
      const hash = scriptHash(text, true);
      if (hash.endsWith("=")) padded += 1;
      await expectSameDocument(hash, doc);
    }
    expect(padded).toBeGreaterThan(0);
    // "flowbraid" packs to 17 bytes, so its padded value ends in one "=".
    const single = scriptHash("flowbraid", true);
    expect(single).toMatch(/[^=]=$/);
    expect(await failureOf(single)).toEqual({ kind: "not-json" });
  });

  it("finds no link without #deflate= or #json=", async () => {
    for (const hash of ["", "#", "#deflate", "#json", "#xml=<a/>", "#/share", "#d=z1.eJyrVk"]) {
      expect(await readDocumentLink(hash)).toBeUndefined();
    }
  });

  it("calls a value broken when it does not decode", async () => {
    const value = (await madeHash(inventoryExample)).slice("#deflate=".length);
    const at = (index: number, text: string) =>
      `#deflate=${value.slice(0, index)}${text}${value.slice(index + 1)}`;
    const hashes = [
      "#deflate=",
      // Not base64url, or = other than up to two at the end
      at(8, "+"),
      at(8, "/"),
      at(8, " "),
      at(8, "%41"),
      at(8, "="),
      `#deflate=${value}===`,
      // A length that leaves 1 when divided by 4
      `#deflate=${value.slice(0, 41)}`,
      // Cut short, not compressed, not UTF-8
      `#deflate=${value.slice(0, 4 * Math.floor(value.length / 8))}`,
      `#deflate=${Buffer.from("hello, world").toString("base64url")}`,
      scriptHash(new Uint8Array([0x7b, 0xff, 0x7d])),
      // Percent-encoding that does not decode
      "#json=%E0%A4%A",
      "#json=%7B%22a%22%3A100%%7D",
    ];
    for (const hash of hashes) {
      expect(await failureOf(hash)).toEqual({ kind: "broken" });
    }
  });

  it("refuses the text a link holds as a file's", async () => {
    expect(await failureOf("#json=")).toEqual({ kind: "not-json" });
    expect(await failureOf("#json=flowbraid")).toEqual({ kind: "not-json" });
    expect(await failureOf(scriptHash("flowbraid"))).toEqual({ kind: "not-json" });
    expect(await failureOf(plainHash({ a: 1 }))).toEqual({ kind: "not-flowbraid" });
    expect(await failureOf(plainHash({ ...ordersDocument, version: 2 }))).toEqual({
      kind: "unsupported-version",
      version: 2,
      supported: [1],
    });
    const duplicate = {
      ...ordersDocument,
      nodes: [...ordersDocument.nodes, { id: "orders", type: "app", name: "Orders 2" }],
    };
    expect(await failureOf(scriptHash(JSON.stringify(duplicate)))).toEqual({
      kind: "invalid",
      issues: [expect.objectContaining({ code: "duplicate-id", path: ["nodes", 2, "id"] })],
    });
  });

  it("does not decode a value longer than the limit, and decodes one at the limit", async () => {
    const empty = encodeURIComponent(emptyNotesText).length;
    const plainOfLength = (length: number) => plainHash(withNotes(length - empty));
    for (const length of [LINK_VALUE_MAX_CHARS - 1, LINK_VALUE_MAX_CHARS]) {
      const hash = plainOfLength(length);
      expect(hash.length - "#json=".length).toBe(length);
      expect((await readDocumentLink(hash))?.document?.notes?.length).toBeGreaterThan(0);
    }
    const tooLong = plainOfLength(LINK_VALUE_MAX_CHARS + 1);
    expect(tooLong.length - "#json=".length).toBe(LINK_VALUE_MAX_CHARS + 1);
    expect(await failureOf(tooLong)).toEqual({ kind: "too-long" });

    // A #deflate= value that decodes to 0x00 bytes passes the length check and fails to unpack.
    expect(await failureOf(`#deflate=${"A".repeat(LINK_VALUE_MAX_CHARS)}`)).toEqual({
      kind: "broken",
    });
    expect(await failureOf(`#deflate=${"A".repeat(LINK_VALUE_MAX_CHARS + 1)}`)).toEqual({
      kind: "too-long",
    });
  });

  it("stops unpacking past the size limit, and takes a document of the limit's size", async () => {
    // Spaces after the JSON pack small and unpack large.
    const text = JSON.stringify(ordersDocument);
    const hashOfSize = (bytes: number) => scriptHash(text + " ".repeat(bytes - text.length));
    for (const bytes of [LINK_TEXT_MAX_BYTES - 1, LINK_TEXT_MAX_BYTES]) {
      expect((await readDocumentLink(hashOfSize(bytes)))?.document).toStrictEqual(ordersDocument);
    }
    const tooLarge = hashOfSize(LINK_TEXT_MAX_BYTES + 1);
    expect(tooLarge.length).toBeLessThan(LINK_VALUE_MAX_CHARS);
    expect(await failureOf(tooLarge)).toEqual({ kind: "too-large" });
  });

  it("makes no link the reader would refuse for its size", async () => {
    for (const bytes of [LINK_TEXT_MAX_BYTES - 1, LINK_TEXT_MAX_BYTES]) {
      const doc = documentOfSize(bytes);
      expect(new TextEncoder().encode(JSON.stringify(doc)).byteLength).toBe(bytes);
      await expectSameDocument(await madeHash(doc), doc);
    }
    // Repeated notes: the value would be short, but the reader would refuse to unpack it.
    expect(await makeDocumentLink(documentOfSize(LINK_TEXT_MAX_BYTES + 1))).toEqual({
      kind: "too-large",
      limit: "size",
    });
    // Random notes hardly compress, so their value is longer than the limit.
    const notes = randomBytes(LINK_VALUE_MAX_CHARS).toString("base64url");
    expect(await makeDocumentLink({ ...ordersDocument, notes })).toEqual({
      kind: "too-large",
      limit: "length",
    });
  });

  it("reads #json= links but not #deflate= ones in a browser without DecompressionStream", async () => {
    const hash = await madeHash(inventoryExample);
    vi.stubGlobal("DecompressionStream", undefined);
    expect(await failureOf(hash)).toEqual({ kind: "unsupported-browser" });
    await expectSameDocument(plainHash(inventoryExample), inventoryExample);
  });

  it("makes no link in a browser without CompressionStream", async () => {
    vi.stubGlobal("CompressionStream", undefined);
    expect(await makeDocumentLink(inventoryExample)).toEqual({ kind: "unsupported-browser" });
  });
});
