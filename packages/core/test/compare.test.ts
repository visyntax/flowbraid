import { describe, expect, it } from "vitest";
import { compareDocuments, type FlowDocument, freezePositions, moveNode, renameNode } from "../src";
import {
  commerceExample,
  commercePlanExample,
  inventoryExample,
  settlementExample,
  trackingExample,
} from "./fixtures";

function makeDocument(extra: Partial<FlowDocument> = {}): FlowDocument {
  return {
    format: "flowbraid",
    version: 1,
    nodes: [
      { id: "orders", type: "app", name: "Orders" },
      { id: "orders.created", type: "topic", name: "orders.created", platform: "kafka" },
      { id: "billing", type: "app", name: "Billing" },
    ],
    edges: [
      {
        id: "orders-publish",
        from: "orders",
        to: "orders.created",
        type: "publish",
        events: ["OrderCreated"],
      },
      { id: "billing-subscribe", from: "orders.created", to: "billing", type: "subscribe" },
    ],
    ...extra,
  };
}

/** The base document with node `id` written as `node` gives it. */
function withNode(id: string, node: (current: FlowDocument["nodes"][number]) => object) {
  const base = makeDocument();
  return {
    ...base,
    nodes: base.nodes.map((current) => (current.id === id ? node(current) : current)),
  } as FlowDocument;
}

const noDifferences = { document: [], nodes: [], edges: [], boundaries: [], clusters: [] };

describe("compareDocuments", () => {
  it("finds no differences between a document and itself or a copy of it", () => {
    for (const example of [
      settlementExample,
      trackingExample,
      commerceExample,
      commercePlanExample,
      inventoryExample,
    ]) {
      expect(compareDocuments(example, example)).toEqual(noDifferences);
      const copy: FlowDocument = JSON.parse(JSON.stringify(example));
      expect(compareDocuments(example, copy)).toEqual(noDifferences);
    }
  });

  it("pairs elements by id: added, then removed, then changed, each in its version's order", () => {
    const node = (id: string, name = id.toUpperCase()) => ({ id, type: "app" as const, name });
    const before = makeDocument({
      nodes: [node("a"), node("b"), node("c"), node("x")],
      edges: [],
    });
    const after = makeDocument({
      nodes: [node("e"), node("c", "C2"), node("a"), node("d")],
      edges: [],
    });
    expect(compareDocuments(before, after).nodes).toEqual([
      { kind: "added", id: "e", after: node("e") },
      { kind: "added", id: "d", after: node("d") },
      { kind: "removed", id: "b", before: node("b") },
      { kind: "removed", id: "x", before: node("x") },
      {
        kind: "changed",
        id: "c",
        before: node("c"),
        after: node("c", "C2"),
        properties: [{ property: "name", before: "C", after: "C2" }],
      },
    ]);
  });

  it("shows a changed id as a removal and an addition, and the edges that follow it as changed", () => {
    const before = makeDocument();
    const after = renameNode(before, "billing", "billing-service");
    const comparison = compareDocuments(before, after);
    expect(comparison.nodes.map(({ kind, id }) => [kind, id])).toEqual([
      ["added", "billing-service"],
      ["removed", "billing"],
    ]);
    expect(comparison.edges).toEqual([
      {
        kind: "changed",
        id: "billing-subscribe",
        before: before.edges[1],
        after: after.edges[1],
        properties: [{ property: "to", before: "billing", after: "billing-service" }],
      },
    ]);
  });

  it("leaves out positions and the colors of boundaries and clusters", () => {
    // The first edit records where the canvas laid out the nodes that had no position.
    const points = new Map(
      inventoryExample.nodes.map((node, index) => [node.id, { x: index, y: 0 }]),
    );
    const placed = freezePositions(inventoryExample, points);
    expect(placed).not.toBe(inventoryExample);
    expect(compareDocuments(inventoryExample, placed)).toEqual(noDifferences);
    expect(
      compareDocuments(placed, moveNode(placed, "inventory-service", { x: 500, y: 80 })),
    ).toEqual(noDifferences);
    const colored = makeDocument({
      boundaries: [{ id: "ordering", name: "Ordering", color: "teal" }],
      clusters: [{ id: "kafka", name: "Kafka" }],
    });
    const recolored = makeDocument({
      boundaries: [{ id: "ordering", name: "Ordering" }],
      clusters: [{ id: "kafka", name: "Kafka", color: "pink" }],
    });
    expect(compareDocuments(colored, recolored)).toEqual(noDifferences);
  });

  it("reads a document's status left out as applied", () => {
    const applied = makeDocument({ status: "applied" });
    expect(compareDocuments(makeDocument(), applied)).toEqual(noDifferences);
    expect(compareDocuments(applied, makeDocument({ status: "planned" })).document).toEqual([
      { property: "status", before: "applied", after: "planned" },
    ]);
    expect(compareDocuments(makeDocument({ status: "planned" }), makeDocument()).document).toEqual([
      { property: "status", before: "planned", after: "applied" },
    ]);
  });

  it("reads an `external` left out as its default, and nothing else", () => {
    const after = makeDocument({
      nodes: [
        { id: "orders", type: "app", name: "Orders", platform: "", external: false },
        { id: "orders.created", type: "topic", name: "orders.created", platform: "kafka" },
        { id: "billing", type: "app", name: "Billing", external: true },
      ],
    });
    expect(
      compareDocuments(makeDocument(), after).nodes.map(
        (change) => change.kind === "changed" && change.properties,
      ),
    ).toEqual([
      [{ property: "platform", before: undefined, after: "" }],
      [{ property: "external", before: false, after: true }],
    ]);
  });

  it("compares tags and events as sets, and snippets and links in order", () => {
    const snippets = [{ code: "a" }, { code: "b", language: "json" }];
    const links = [
      { title: "Runbook", url: "https://example.com/runbook" },
      { url: "https://example.com/design" },
    ];
    const before = makeDocument({
      nodes: [{ id: "orders", type: "app", name: "Orders", tags: ["core", "payments", "core"] }],
      edges: [
        {
          id: "e",
          from: "orders",
          to: "orders.created",
          type: "publish",
          events: ["A", "B"],
          snippets,
          links,
        },
      ],
    });
    const same = makeDocument({
      nodes: [{ id: "orders", type: "app", name: "Orders", tags: ["payments", "core"] }],
      edges: [
        {
          id: "e",
          from: "orders",
          to: "orders.created",
          type: "publish",
          events: ["B", "A", "A"],
          // The same values in other objects, with their properties written in another order.
          snippets: [{ code: "a" }, { language: "json", code: "b" }],
          links: [
            { url: "https://example.com/runbook", title: "Runbook" },
            { url: "https://example.com/design" },
          ],
        },
      ],
    });
    expect(compareDocuments(before, same)).toEqual(noDifferences);

    const reordered = makeDocument({
      nodes: [{ id: "orders", type: "app", name: "Orders", tags: ["core", "payments", "audit"] }],
      edges: [
        {
          id: "e",
          from: "orders",
          to: "orders.created",
          type: "publish",
          events: ["A"],
          snippets: snippets.toReversed(),
          links: links.toReversed(),
        },
      ],
    });
    const comparison = compareDocuments(before, reordered);
    expect(
      comparison.nodes.map((change) => change.kind === "changed" && change.properties),
    ).toEqual([
      [
        {
          property: "tags",
          before: ["core", "payments", "core"],
          after: ["core", "payments", "audit"],
        },
      ],
    ]);
    expect(
      comparison.edges.flatMap((change) =>
        change.kind === "changed" ? change.properties.map(({ property }) => property) : [],
      ),
    ).toEqual(["events", "snippets", "links"]);

    // A list left out is not an empty list: only `external` has a default.
    const emptied = withNode("orders", (node) => ({ ...node, tags: [] }));
    expect(
      compareDocuments(makeDocument(), emptied).nodes.map(
        (change) => change.kind === "changed" && change.properties,
      ),
    ).toEqual([[{ property: "tags", before: undefined, after: [] }]]);
  });

  it("compares metadata key by key, in any key order, with lists in order", () => {
    const before = makeDocument({
      metadata: { partitions: "12", retention: "7d", owners: ["a", "b"], gone: "x" },
    });
    const after = makeDocument({
      metadata: { retention: "7d", partitions: "24", owners: ["b", "a"], added: "" },
    });
    expect(compareDocuments(before, after).document).toEqual([
      { property: "metadata", key: "partitions", before: "12", after: "24" },
      { property: "metadata", key: "owners", before: ["a", "b"], after: ["b", "a"] },
      { property: "metadata", key: "added", before: undefined, after: "" },
      { property: "metadata", key: "gone", before: "x", after: undefined },
    ]);
    // Metadata left out has no keys, as an empty object has none.
    expect(compareDocuments(makeDocument(), makeDocument({ metadata: {} }))).toEqual(noDifferences);
    const node = withNode("orders", (current) => ({ ...current, metadata: { team: "core" } }));
    expect(
      compareDocuments(makeDocument(), node).nodes.map(
        (change) => change.kind === "changed" && change.properties,
      ),
    ).toEqual([[{ property: "metadata", key: "team", before: undefined, after: "core" }]]);
  });

  it("compares the document's own properties in the format's order, then the unknown ones", () => {
    const before = {
      ...makeDocument({ name: "Orders", description: "Order events" }),
      "x-owner": "ordering",
    } as FlowDocument;
    const after = {
      "x-review": "done",
      ...makeDocument({
        notes: "Covers ordering only.",
        status: "planned",
        name: "Orders v2",
        asOf: "2026-10-14",
        environment: "production",
        links: [{ url: "https://example.com/design" }],
      }),
      "x-owner": "platform",
    } as FlowDocument;
    expect(compareDocuments(before, after).document).toEqual([
      { property: "name", before: "Orders", after: "Orders v2" },
      { property: "description", before: "Order events", after: undefined },
      { property: "environment", before: undefined, after: "production" },
      { property: "asOf", before: undefined, after: "2026-10-14" },
      { property: "status", before: "applied", after: "planned" },
      { property: "notes", before: undefined, after: "Covers ordering only." },
      { property: "links", before: undefined, after: [{ url: "https://example.com/design" }] },
      { property: "x-review", before: undefined, after: "done" },
      { property: "x-owner", before: "ordering", after: "platform" },
    ]);
  });

  it("compares an edge's ends and type under the same id, and properties the format does not know", () => {
    const before = makeDocument({
      nodes: [
        { id: "orders", type: "app", name: "Orders", "x-slo": { p99: 200, unit: "ms" } },
        { id: "billing", type: "app", name: "Billing", "x-team": "core", "x-note": null },
      ],
      edges: [{ id: "call", from: "orders", to: "billing", type: "request" }],
    });
    const after = makeDocument({
      nodes: [
        // The same object value, written in another order.
        { id: "orders", type: "app", name: "Orders", "x-slo": { unit: "ms", p99: 200 } },
        { id: "billing", type: "app", name: "Billing", "x-team": "payments" },
      ],
      edges: [{ id: "call", from: "billing", to: "orders", type: "influence" }],
    });
    const comparison = compareDocuments(before, after);
    expect(
      comparison.nodes.map((change) => change.kind === "changed" && change.properties),
    ).toEqual([
      [
        { property: "x-team", before: "core", after: "payments" },
        // null is a value, unlike a property left out.
        { property: "x-note", before: null, after: undefined },
      ],
    ]);
    expect(
      comparison.edges.map((change) => change.kind === "changed" && change.properties),
    ).toEqual([
      [
        { property: "from", before: "orders", after: "billing" },
        { property: "to", before: "billing", after: "orders" },
        { property: "type", before: "request", after: "influence" },
      ],
    ]);
  });

  it("reads properties and metadata keys named __proto__ as the document's own", () => {
    // JSON.parse keeps "__proto__" as an own property, as a file or browser storage gives it.
    const before: FlowDocument = JSON.parse(
      '{"format":"flowbraid","version":1,"metadata":{"__proto__":"a"},' +
        '"nodes":[{"id":"n","type":"app","name":"N","__proto__":{"x":1}},{"id":"m","type":"app","name":"M"}],' +
        '"edges":[]}',
    );
    const after: FlowDocument = JSON.parse(
      '{"format":"flowbraid","version":1,"metadata":{"__proto__":"b"},' +
        '"nodes":[{"id":"n","type":"app","name":"N"},{"id":"m","type":"app","name":"M","metadata":{"__proto__":["c"]}}],' +
        '"edges":[]}',
    );
    const comparison = compareDocuments(before, after);
    expect(comparison.document).toEqual([
      { property: "metadata", key: "__proto__", before: "a", after: "b" },
    ]);
    expect(
      comparison.nodes.map((change) => change.kind === "changed" && change.properties),
    ).toEqual([
      [{ property: "__proto__", before: { x: 1 }, after: undefined }],
      [{ property: "metadata", key: "__proto__", before: undefined, after: ["c"] }],
    ]);
    // An object without its own "__proto__" does not differ by the one it inherits.
    expect(compareDocuments(after, JSON.parse(JSON.stringify(after)))).toEqual(noDifferences);
  });

  it("compares boundaries and clusters by id, and a node's membership as its property", () => {
    const before = makeDocument({
      boundaries: [{ id: "ordering", name: "Ordering", color: "teal" }],
    });
    const after = makeDocument({
      nodes: [
        { id: "orders", type: "app", name: "Orders", boundary: "ordering" },
        {
          id: "orders.created",
          type: "topic",
          name: "orders.created",
          platform: "kafka",
          cluster: "kafka",
        },
        { id: "billing", type: "app", name: "Billing" },
      ],
      boundaries: [{ id: "ordering", name: "Ordering", color: "pink", tags: ["core"] }],
      clusters: [{ id: "kafka", name: "Kafka" }],
    });
    const comparison = compareDocuments(before, after);
    expect(comparison.boundaries).toEqual([
      {
        kind: "changed",
        id: "ordering",
        before: before.boundaries?.[0],
        after: after.boundaries?.[0],
        properties: [{ property: "tags", before: undefined, after: ["core"] }],
      },
    ]);
    expect(comparison.clusters).toEqual([
      { kind: "added", id: "kafka", after: { id: "kafka", name: "Kafka" } },
    ]);
    expect(
      comparison.nodes.map((change) => change.kind === "changed" && change.properties),
    ).toEqual([
      [{ property: "boundary", before: undefined, after: "ordering" }],
      [{ property: "cluster", before: undefined, after: "kafka" }],
    ]);
  });
});
