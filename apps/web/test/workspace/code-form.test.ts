import type { FlowDocument } from "flowbraid";
import { describe, expect, it } from "vitest";
import {
  checkCode,
  documentCode,
  firstAddedNode,
  withoutFence,
} from "../../app/components/workspace/code-form";
import { settlementExample } from "../../app/samples/settlement";

const orders: FlowDocument = {
  format: "flowbraid",
  version: 1,
  name: "Orders",
  nodes: [
    { id: "orders", type: "app", name: "Orders" },
    { id: "order-events", type: "topic", name: "order-events" },
  ],
  edges: [{ id: "orders-events", from: "orders", to: "order-events", type: "publish" }],
};

function code(value: unknown): string {
  return JSON.stringify(value, null, 2);
}

/** The 1-based line of `offset`, counted apart from the code under test. */
function lineAt(text: string, offset: number): number {
  return text.slice(0, offset).split("\n").length;
}

describe("documentCode", () => {
  it("is the document as the code view shows it", () => {
    expect(documentCode(settlementExample)).toBe(JSON.stringify(settlementExample, null, 2));
  });
});

describe("firstAddedNode", () => {
  it("is the first node the saved document has that the shown one does not", () => {
    const added = {
      ...orders,
      nodes: [
        ...orders.nodes,
        { id: "payments", type: "app" as const, name: "Payments" },
        { id: "billing", type: "app" as const, name: "Billing" },
      ],
    };
    expect(firstAddedNode(orders, added)).toBe("payments");
  });

  it("counts a node whose id changed as added, and finds nothing when no node is new", () => {
    const [first, ...rest] = orders.nodes;
    if (!first) throw new Error("orders has nodes");
    expect(
      firstAddedNode(orders, { ...orders, nodes: [{ ...first, id: "orders-v2" }, ...rest] }),
    ).toBe("orders-v2");
    expect(firstAddedNode(orders, { ...orders, name: "Renamed" })).toBeUndefined();
    expect(firstAddedNode(orders, { ...orders, nodes: rest })).toBeUndefined();
  });
});

describe("checkCode", () => {
  it("finds nothing to save in the document as it is, however it is laid out", () => {
    for (const text of [documentCode(orders), JSON.stringify(orders), `${code(orders)}\n`]) {
      expect(checkCode(orders, text)).toEqual({ kind: "unchanged" });
    }
    // The warnings the document already has do not count either.
    expect(checkCode(settlementExample, JSON.stringify(settlementExample))).toEqual({
      kind: "unchanged",
    });
  });

  it("takes a changed document as the text has it, the order of its properties included", () => {
    const renamed = code({ ...orders, name: "Orders v2" });
    expect(checkCode(orders, renamed)).toEqual({ kind: "clean", document: JSON.parse(renamed) });
    const { name, ...rest } = orders;
    const check = checkCode(orders, code({ name, ...rest }));
    expect(check.kind).toBe("clean");
    if (check.kind !== "clean") return;
    expect(Object.keys(check.document)).toEqual(["name", "format", "version", "nodes", "edges"]);
  });

  it("points text that is not JSON at where reading stopped, and says what it needed", () => {
    const missingComma = code(orders).replace('"Orders",', '"Orders"');
    const stop = missingComma.indexOf('"nodes"');
    expect(checkCode(orders, missingComma)).toEqual({
      kind: "errors",
      problems: [
        {
          issue: expect.objectContaining({ code: "invalid-json" }),
          start: stop,
          end: stop,
          line: 5,
          column: 3,
          syntax: { reason: "comma-or-close", closer: "}" },
        },
      ],
    });
    const cut = code(orders).slice(0, -2);
    expect(checkCode(orders, cut)).toMatchObject({
      kind: "errors",
      problems: [
        {
          start: cut.length,
          line: lineAt(cut, cut.length),
          syntax: { reason: "comma-or-close", closer: "}" },
        },
      ],
    });
    const trailingComma = code(orders).replace('"type": "publish"', '"type": "publish",');
    const brace = trailingComma.indexOf("}", trailingComma.indexOf('"publish",'));
    expect(checkCode(orders, trailingComma)).toMatchObject({
      kind: "errors",
      problems: [{ start: brace, line: lineAt(trailingComma, brace), syntax: { reason: "key" } }],
    });
    const unclosed = code(orders).replace('"Orders",', '"Orders,');
    const end = unclosed.indexOf("\n", unclosed.indexOf('"Orders,'));
    expect(checkCode(orders, unclosed)).toMatchObject({
      kind: "errors",
      problems: [{ start: end, line: 4, syntax: { reason: "string" } }],
    });
  });

  it("leaves the reason out for text that is JSON", () => {
    const text = code({ ...orders, nodes: [{ id: "orders", type: "service", name: "Orders" }] });
    const check = checkCode(orders, text);
    expect(check.kind).toBe("errors");
    if (check.kind !== "errors") return;
    for (const problem of check.problems) expect(problem).not.toHaveProperty("syntax");
  });

  it("points a structure error at the value, or at the object that lacks a property", () => {
    const text = code({
      ...orders,
      nodes: [
        { id: "orders", type: "service", name: "Orders" },
        { id: "order-events", type: "topic" },
      ],
    });
    const type = text.indexOf('"type": "service"');
    const second = text.lastIndexOf("{", text.indexOf('"id": "order-events"'));
    expect(checkCode(orders, text)).toEqual({
      kind: "errors",
      problems: [
        {
          issue: expect.objectContaining({ code: "invalid-value", path: ["nodes", 0, "type"] }),
          start: type,
          end: type + '"type": "service"'.length,
          line: lineAt(text, type),
          column: 7,
        },
        {
          issue: expect.objectContaining({ code: "missing-property", path: ["nodes", 1, "name"] }),
          start: second,
          end: text.indexOf("}", second) + 1,
          line: lineAt(text, second),
          column: 5,
        },
      ],
    });
  });

  it("points a duplicate id at the second one", () => {
    const text = code({
      ...orders,
      nodes: [...orders.nodes, { id: "orders", type: "app", name: "Orders again" }],
    });
    const second = text.lastIndexOf('"id": "orders"');
    expect(checkCode(orders, text)).toMatchObject({
      kind: "errors",
      problems: [{ issue: { code: "duplicate-id" }, start: second, line: lineAt(text, second) }],
    });
  });

  it("lists errors before warnings, each in the order of the text", () => {
    const text = code({
      ...orders,
      edges: [
        { id: "reversed", from: "order-events", to: "orders", type: "publish" },
        { id: "missing", from: "orders", to: "payments", type: "publish" },
      ],
    });
    const check = checkCode(orders, text);
    expect(check.kind).toBe("errors");
    if (check.kind !== "errors") return;
    expect(check.problems.map((problem) => [problem.issue.code, problem.line])).toEqual([
      ["unknown-node", lineAt(text, text.indexOf('"to": "payments"'))],
      ["endpoint-pattern", lineAt(text, text.lastIndexOf("{", text.indexOf('"id": "reversed"')))],
    ]);
  });

  it("takes a document whose only problems are warnings, and says where they are", () => {
    const text = code({
      ...orders,
      edges: [{ id: "reversed", from: "order-events", to: "orders", type: "publish" }],
    });
    const edge = text.lastIndexOf("{", text.indexOf('"id": "reversed"'));
    expect(checkCode(orders, text)).toEqual({
      kind: "warnings",
      document: JSON.parse(text),
      problems: [
        expect.objectContaining({
          issue: expect.objectContaining({ code: "endpoint-pattern", path: ["edges", 0] }),
          start: edge,
          line: lineAt(text, edge),
        }),
      ],
    });
  });
});

describe("code fences", () => {
  const renamed = code({ ...orders, name: "Orders v2" });

  it("blank out one fence around the whole text, keeping its length and lines", () => {
    for (const text of [
      `\`\`\`json\n${renamed}\n\`\`\``,
      `\`\`\`\n${renamed}\n\`\`\`\n`,
      `\n  \`\`\`JSON  \n${renamed}\n\`\`\`\n\n`,
      `\`\`\`\`json\n${renamed}\n\`\`\`\``,
    ]) {
      const read = withoutFence(text);
      expect(read.length).toBe(text.length);
      expect(read.split("\n").length).toBe(text.split("\n").length);
      expect(read).not.toContain("`");
      expect(JSON.parse(read)).toEqual(JSON.parse(renamed));
    }
  });

  it("keep a CRLF text's carriage returns", () => {
    const text = `\`\`\`json\n${renamed}\n\`\`\`\n`.replace(/\n/g, "\r\n");
    const read = withoutFence(text);
    expect(read.length).toBe(text.length);
    expect(read.split("\r\n").length).toBe(text.split("\r\n").length);
    expect(JSON.parse(read)).toEqual(JSON.parse(renamed));
  });

  it("are left alone unless the first and the last lines with text are both fences", () => {
    for (const text of [
      renamed,
      `\`\`\`json\n${renamed}`,
      `${renamed}\n\`\`\``,
      `Here is the document:\n\`\`\`json\n${renamed}\n\`\`\``,
      `\`\`\`json\n${renamed}\n\`\`\`\nSave it in the code editor.`,
      "```json```",
      "```",
      "",
    ]) {
      expect(withoutFence(text)).toBe(text);
    }
  });

  it("are read past when saving, as the document inside says", () => {
    expect(checkCode(orders, `\`\`\`json\n${renamed}\n\`\`\``)).toEqual({
      kind: "clean",
      document: JSON.parse(renamed),
    });
    const crlf = `\`\`\`\r\n${renamed.replace(/\n/g, "\r\n")}\r\n\`\`\``;
    expect(checkCode(orders, crlf)).toEqual({ kind: "clean", document: JSON.parse(renamed) });
    expect(checkCode(orders, `\`\`\`json\n${documentCode(orders)}\n\`\`\``)).toEqual({
      kind: "unchanged",
    });
  });

  it("leave the lines and columns of a problem inside as they are in the text", () => {
    const text = `\`\`\`json\n${code(orders).replace('"Orders",', '"Orders"')}\n\`\`\``;
    const stop = text.indexOf('"nodes"');
    expect(checkCode(orders, text)).toMatchObject({
      kind: "errors",
      problems: [
        { start: stop, line: lineAt(text, stop), column: 3, syntax: { reason: "comma-or-close" } },
      ],
    });
    const warned = `\`\`\`json\n${code({
      ...orders,
      edges: [{ id: "reversed", from: "order-events", to: "orders", type: "publish" }],
    })}\n\`\`\``;
    const edge = warned.lastIndexOf("{", warned.indexOf('"id": "reversed"'));
    expect(checkCode(orders, warned)).toMatchObject({
      kind: "warnings",
      problems: [{ issue: { code: "endpoint-pattern" }, start: edge, line: lineAt(warned, edge) }],
    });
  });

  it("are not read past when only an opening one is there", () => {
    const text = `\`\`\`json\n${renamed}`;
    expect(checkCode(orders, text)).toMatchObject({
      kind: "errors",
      problems: [{ issue: { code: "invalid-json" }, line: 1 }],
    });
  });
});
