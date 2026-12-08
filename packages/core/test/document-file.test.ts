import { describe, expect, it } from "vitest";
import { documentFileName, documentFileText, readDocumentFile } from "../src";
import { settlementExample } from "./fixtures";

function fileText(value: unknown): string {
  return `${JSON.stringify(value, null, 2)}\n`;
}

function ordersDocument(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    format: "flowbraid",
    version: 1,
    name: "Orders",
    nodes: [
      { id: "orders", type: "app", name: "Orders" },
      { id: "order-events", type: "topic", name: "order-events" },
    ],
    edges: [{ id: "orders-events", from: "orders", to: "order-events", type: "publish" }],
    ...overrides,
  };
}

// Unknown properties in among the known ones, and properties out of the format's order.
const extendedText = fileText({
  name: "Orders",
  "x-owner": "team-commerce",
  format: "flowbraid",
  version: 1,
  nodes: [
    { "x-color": "#fff", name: "Orders", type: "app", id: "orders", position: { y: 2, x: 1 } },
    { id: "order-events", type: "topic", name: "order-events", platform: "kafka" },
  ],
  edges: [{ type: "publish", to: "order-events", from: "orders", id: "e", "x-weight": 2 }],
  asOf: "2026-10-07",
});

describe("document files", () => {
  it("names the file after the document as the list shows it", () => {
    const untitled = "Untitled document";
    expect(documentFileName("Payment Settlement Flow", untitled)).toBe(
      "Payment Settlement Flow.json",
    );
    expect(documentFileName("결제 정산 흐름", untitled)).toBe("결제 정산 흐름.json");
    expect(documentFileName("주문: v2 / 초안?", untitled)).toBe("주문 v2 초안.json");
    expect(documentFileName('a\\b*c"d<e>f|g', untitled)).toBe("a b c d e f g.json");
    expect(documentFileName("tab\there\nand\u007fthere", untitled)).toBe("tab here and there.json");
    expect(documentFileName(" ..hidden. name.. ", untitled)).toBe("hidden. name.json");
    expect(documentFileName(undefined, untitled)).toBe("Untitled document.json");
    expect(documentFileName("", "제목 없는 문서")).toBe("제목 없는 문서.json");
    expect(documentFileName(" ?*. ", untitled)).toBe("Untitled document.json");
  });

  it("writes the document as the code view shows it, with a final newline", () => {
    expect(documentFileText(settlementExample)).toBe(
      `${JSON.stringify(settlementExample, null, 2)}\n`,
    );
  });

  it("refuses text that is not JSON", () => {
    // A code fence is read past only in the code modal.
    const fenced = `\`\`\`json\n${fileText(ordersDocument())}\`\`\`\n`;
    for (const text of ["", "{", "flowbraid", '{"format": "flowbraid",}', fenced]) {
      expect(readDocumentFile(text)).toEqual({
        document: undefined,
        failure: { kind: "not-json" },
      });
    }
  });

  it("refuses JSON that is not a Flowbraid document", () => {
    const texts = [
      "[]",
      "42",
      "null",
      '"text"',
      "{}",
      fileText({ ...ordersDocument(), format: "event-flow" }),
      fileText({ ...ordersDocument(), format: undefined }),
    ];
    for (const text of texts) {
      expect(readDocumentFile(text).failure).toEqual({ kind: "not-flowbraid" });
    }
  });

  it("refuses a version this app cannot read, whatever else is wrong", () => {
    expect(readDocumentFile(fileText(ordersDocument({ version: 2 }))).failure).toEqual({
      kind: "unsupported-version",
      version: 2,
      supported: [1],
    });
    expect(
      readDocumentFile(fileText(ordersDocument({ version: 2, nodes: undefined }))).failure,
    ).toEqual({ kind: "unsupported-version", version: 2, supported: [1] });
  });

  it("refuses a document with structure errors and lists them", () => {
    const text = fileText(
      ordersDocument({
        nodes: [
          { id: "orders", type: "app" },
          { id: "orders", type: "topic", name: "order-events" },
        ],
      }),
    );
    expect(readDocumentFile(text).failure).toEqual({
      kind: "invalid",
      issues: [
        expect.objectContaining({ code: "missing-property", path: ["nodes", 0, "name"] }),
        expect.objectContaining({ code: "duplicate-id", path: ["nodes", 1, "id"] }),
      ],
    });
  });

  it("refuses a document with reference errors and lists only the errors", () => {
    const text = fileText(
      ordersDocument({
        edges: [
          { id: "missing", from: "orders", to: "payments", type: "publish" },
          { id: "loop", from: "orders", to: "orders", type: "publish" },
          { id: "reversed", from: "order-events", to: "orders", type: "publish" },
        ],
      }),
    );
    expect(readDocumentFile(text).failure).toEqual({
      kind: "invalid",
      issues: [
        expect.objectContaining({ code: "unknown-node", path: ["edges", 0, "to"] }),
        expect.objectContaining({ code: "self-loop", path: ["edges", 1] }),
      ],
    });
  });

  it("takes a document whose only issues are warnings", () => {
    const value = ordersDocument({
      edges: [{ id: "reversed", from: "order-events", to: "orders", type: "publish" }],
    });
    expect(readDocumentFile(fileText(value))).toEqual({ document: value, failure: undefined });
  });

  it("writes a read document back as the same text, unknown properties and order included", () => {
    const read = readDocumentFile(extendedText);
    expect(read.failure).toBeUndefined();
    if (!read.document) return;
    expect(documentFileText(read.document)).toBe(extendedText);
  });
});
