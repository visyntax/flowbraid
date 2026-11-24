import {
  addNode,
  compareDocuments,
  deleteGroup,
  deleteNode,
  type FlowDocument,
  renameEdge,
  renameGroup,
  renameNode,
  type ValidationIssue,
  validateDocument,
} from "flowbraid";
import { describe, expect, it } from "vitest";
import { changeMarks, comparisonDocument } from "../../app/components/graph/canvas-comparison";
import { buildCanvas, keepLayout, placedPositions } from "../../app/components/graph/canvas-model";
import { inventoryExample } from "../../app/samples/inventory";
import { settlementExample } from "../../app/samples/settlement";

function makeDocument(
  nodes: FlowDocument["nodes"],
  edges: FlowDocument["edges"] = [],
  extra: Partial<FlowDocument> = {},
): FlowDocument {
  return { format: "flowbraid", version: 1, nodes, edges, ...extra };
}

/** The document the canvas draws for comparing `before` with `after`, and the canvas itself. */
function compared(
  before: FlowDocument,
  after: FlowDocument,
  issues: readonly ValidationIssue[] = [],
) {
  const comparison = compareDocuments(before, after);
  const doc = comparisonDocument(before, after, comparison, "horizontal");
  return { doc, canvas: buildCanvas(doc, "horizontal", issues, changeMarks(comparison)) };
}

function byId<T extends { id: string }>(items: readonly T[], id: string): T {
  const item = items.find((candidate) => candidate.id === id);
  if (!item) throw new Error(`missing ${id}`);
  return item;
}

const app = (id: string, extra: object = {}) => ({
  id,
  type: "app" as const,
  name: id.toUpperCase(),
  ...extra,
});

describe("comparisonDocument", () => {
  it("draws the document as the canvas draws it when nothing differs", () => {
    // The settlement sample places every node; the inventory sample places none.
    for (const example of [settlementExample, inventoryExample]) {
      const issues = validateDocument(example).issues;
      const copy: FlowDocument = JSON.parse(JSON.stringify(example));
      expect(compared(copy, example, issues).canvas).toEqual(
        buildCanvas(example, "horizontal", issues),
      );
    }
  });

  it("marks each element with how it differs, a changed one with its properties once each", () => {
    const before = makeDocument(
      [
        app("a", { boundary: "p" }),
        app("b", { boundary: "p" }),
        { id: "t", type: "topic", name: "t", cluster: "k" },
        app("x"),
      ],
      [
        { id: "e1", from: "a", to: "t", type: "publish" },
        { id: "e2", from: "t", to: "b", type: "subscribe" },
        { id: "e3", from: "x", to: "a", type: "request" },
      ],
      { boundaries: [{ id: "p", name: "P" }], clusters: [{ id: "k", name: "K" }] },
    );
    const after = makeDocument(
      [
        app("a", {
          name: "A2",
          boundary: "p",
          tags: ["tier-1"],
          metadata: { owner: "payments", tier: "1" },
        }),
        app("b", { boundary: "p" }),
        { id: "t", type: "topic", name: "t", cluster: "k" },
        app("y"),
      ],
      [
        { id: "e1", from: "a", to: "t", type: "publish", label: "L" },
        { id: "e2", from: "t", to: "b", type: "subscribe" },
        { id: "e4", from: "y", to: "a", type: "request" },
      ],
      {
        boundaries: [
          { id: "p", name: "P", description: "Payments" },
          { id: "q", name: "Q" },
        ],
        clusters: [{ id: "k", name: "K" }],
      },
    );
    const { doc, canvas } = compared(before, after);

    // The document's own elements first, in its order, then the removed ones.
    expect(doc.nodes.map((node) => node.id)).toEqual(["a", "b", "t", "y", "x"]);
    expect(doc.edges.map((edge) => edge.id)).toEqual(["e1", "e2", "e4", "e3"]);
    expect(canvas.nodes.map((node) => [node.id, node.data.change])).toEqual([
      ["a", { kind: "changed", properties: ["name", "tags", "metadata"] }],
      ["b", undefined],
      ["t", undefined],
      ["y", { kind: "added", properties: [] }],
      ["x", { kind: "removed", properties: [] }],
    ]);
    expect(canvas.edges.map((edge) => [edge.id, edge.data?.change?.kind])).toEqual([
      ["e1", "changed"],
      ["e2", undefined],
      ["e4", "added"],
      ["e3", "removed"],
    ]);
    // A chip shows its edge's mark.
    const chips = canvas.edges.flatMap((edge) => edge.data?.labels ?? []);
    expect(byId(chips, "e1").change).toEqual({ kind: "changed", properties: ["label"] });
    // A boundary without members is not drawn; its mark is there for the list all the same.
    expect(canvas.boundaries.map((group) => [group.id, group.change])).toEqual([
      ["p", { kind: "changed", properties: ["description"] }],
    ]);
    const marks = changeMarks(compareDocuments(before, after));
    expect(marks.boundary.get("q")).toEqual({ kind: "added", properties: [] });
    expect(canvas.clusters.map((group) => [group.id, group.change])).toEqual([["k", undefined]]);
  });

  it("keeps the document's warnings and colors where its elements are", () => {
    const before = makeDocument(
      [
        app("n0", { boundary: "g0", position: { x: 0, y: 0 } }),
        // Only channels join a cluster, so the application warns.
        app("w", { cluster: "k", position: { x: 300, y: 0 } }),
        app("n1", { boundary: "g1", position: { x: 600, y: 0 } }),
      ],
      [],
      {
        boundaries: [
          { id: "g0", name: "G0" },
          { id: "g1", name: "G1" },
        ],
        clusters: [{ id: "k", name: "K" }],
      },
    );
    const after = deleteNode(deleteGroup(before, "boundary", "g0"), "n0");
    const issues = validateDocument(after).issues;
    const { canvas } = compared(before, after, issues);
    const plain = buildCanvas(after, "horizontal", issues);
    expect(byId(plain.nodes, "w").data.warnings).toBeGreaterThan(0);
    for (const node of plain.nodes) {
      expect(byId(canvas.nodes, node.id).data.warnings).toBe(node.data.warnings);
    }
    // G1 is drawn in the color its place now gives it; the removed G0 in the one it had.
    expect(canvas.boundaries.map((group) => [group.id, group.color, group.members])).toEqual([
      ["g1", "teal", ["n1"]],
      ["g0", "teal", ["n0"]],
    ]);
    expect(buildCanvas(before, "horizontal").boundaries.map((group) => group.color)).toEqual([
      "teal",
      "purple",
    ]);
  });
});

describe("comparison layout", () => {
  it("puts a removed node where the snapshot showed it, laid out automatically or not", () => {
    // The first edit of the graph records the layout the canvas showed, so the snapshot taken
    // before it and the document after it are laid out alike.
    const before = inventoryExample;
    const after = keepLayout((current) => deleteNode(current, "search-indexer"))(before);
    const shown = placedPositions(before, "horizontal");
    const { canvas } = compared(before, after);
    const ghost = byId(canvas.nodes, "search-indexer");
    expect(ghost.data.change?.kind).toBe("removed");
    expect(ghost.position).toEqual(shown.get("search-indexer"));
    for (const node of canvas.nodes) {
      const was = shown.get(node.id);
      expect(Math.abs(node.position.x - (was?.x ?? Number.NaN))).toBeLessThanOrEqual(0.5);
      expect(Math.abs(node.position.y - (was?.y ?? Number.NaN))).toBeLessThanOrEqual(0.5);
    }
    // Its edges, removed with it, are drawn to it.
    expect(
      canvas.edges
        .filter((edge) => edge.data?.change?.kind === "removed")
        .map((edge) => [edge.source, edge.target]),
    ).toEqual([
      ["inventory-updated", "search-indexer"],
      ["search-indexer", "products-index"],
    ]);
  });

  it("draws the document's own nodes where the canvas lays them out", () => {
    // A node added and placed, then undone: the snapshot has every position, the document none.
    const placed = { x: -800, y: -800 };
    const before = keepLayout((current) =>
      addNode(current, { id: "audit", type: "app", name: "Audit", position: placed }),
    )(inventoryExample);
    const { canvas } = compared(before, inventoryExample);
    const plain = buildCanvas(inventoryExample, "horizontal");
    for (const node of plain.nodes) {
      expect(byId(canvas.nodes, node.id).position).toEqual(node.position);
    }
    expect(byId(canvas.nodes, "audit").position).toEqual(placed);
  });

  it("moves a removed node off the node now in its place, and off the other removed ones", () => {
    const before = makeDocument([
      app("a", { position: { x: 0, y: 0 } }),
      app("c", { position: { x: 128, y: 128 } }),
    ]);
    // Renaming keeps the place, so the old id would sit right under the new one.
    const after = deleteNode(renameNode(before, "a", "b"), "c");
    const { canvas } = compared(before, after);
    expect(canvas.nodes.map((node) => [node.id, node.position, node.data.change?.kind])).toEqual([
      ["b", { x: 0, y: 0 }, "added"],
      ["a", { x: 128, y: 128 }, "removed"],
      ["c", { x: 256, y: 256 }, "removed"],
    ]);
  });

  it("takes ids that are Object.prototype names", () => {
    const before = makeDocument([app("__proto__"), app("constructor")]);
    const after = makeDocument([app("constructor")]);
    const { canvas } = compared(before, after);
    const ghost = byId(canvas.nodes, "__proto__");
    expect(ghost.data.change?.kind).toBe("removed");
    expect(Number.isFinite(ghost.position.x)).toBe(true);
  });
});

describe("comparison edges", () => {
  const pair = makeDocument(
    [
      app("a", { position: { x: 0, y: 0 } }),
      { id: "t", type: "topic", name: "t", position: { x: 400, y: 0 } },
    ],
    [{ id: "p", from: "a", to: "t", type: "publish" }],
  );

  it("spreads a removed edge beside the edges between the same nodes", () => {
    const { canvas } = compared(pair, renameEdge(pair, "p", "p2"));
    expect(
      canvas.edges.map((edge) => [
        edge.id,
        edge.data?.parallelIndex,
        edge.data?.parallelCount,
        edge.data?.change?.kind,
      ]),
    ).toEqual([
      ["p2", 0, 2, "added"],
      ["p", 1, 2, "removed"],
    ]);
    expect(canvas.edges[0]?.data?.labels.map((label) => [label.id, label.change?.kind])).toEqual([
      ["p2", "added"],
      ["p", "removed"],
    ]);
  });

  it("draws an edge to the renamed node it ends at now", () => {
    const { canvas } = compared(pair, renameNode(pair, "t", "t2"));
    const edge = byId(canvas.edges, "p");
    expect([edge.source, edge.target]).toEqual(["a", "t2"]);
    expect(edge.data?.change).toEqual({ kind: "changed", properties: ["to"] });
    // The topic under its old id stands apart, with no edge of its own.
    expect(byId(canvas.nodes, "t").data.change?.kind).toBe("removed");
    expect(canvas.edges.filter((each) => each.target === "t" || each.source === "t")).toEqual([]);
  });
});

describe("comparison groups", () => {
  it("keeps a removed member inside its boundary", () => {
    const before = makeDocument(
      [
        app("a", { boundary: "p", position: { x: 0, y: 0 } }),
        app("b", { boundary: "p", position: { x: 0, y: 200 } }),
      ],
      [],
      { boundaries: [{ id: "p", name: "P" }] },
    );
    const { canvas } = compared(before, deleteNode(before, "b"));
    expect(canvas.boundaries.map((group) => [group.id, group.members, group.change])).toEqual([
      ["p", ["a", "b"], undefined],
    ]);
    expect(byId(canvas.nodes, "b").data.boundary?.id).toBe("p");
  });

  it("draws a removed boundary around its removed members only", () => {
    const before = makeDocument(
      [
        app("c", { boundary: "q", position: { x: 0, y: 0 } }),
        app("d", { boundary: "q", position: { x: 0, y: 200 } }),
        app("e", { boundary: "r", position: { x: 400, y: 0 } }),
      ],
      [],
      {
        boundaries: [
          { id: "q", name: "Q" },
          { id: "r", name: "R" },
        ],
      },
    );
    // Deleting a boundary keeps its members and empties their property.
    const after = deleteNode(
      deleteGroup(deleteGroup(before, "boundary", "q"), "boundary", "r"),
      "d",
    );
    const { canvas } = compared(before, after);
    expect(canvas.boundaries.map((group) => [group.id, group.members, group.change?.kind])).toEqual(
      [["q", ["d"], "removed"]],
    );
    expect(byId(canvas.nodes, "c").data.change).toEqual({
      kind: "changed",
      properties: ["boundary"],
    });
    expect(byId(canvas.nodes, "c").data.boundary).toBeUndefined();
    expect(changeMarks(compareDocuments(before, after)).boundary.get("r")?.kind).toBe("removed");
  });

  it("draws only the new boundary of a renamed one", () => {
    const before = makeDocument([app("a", { boundary: "p", position: { x: 0, y: 0 } })], [], {
      boundaries: [{ id: "p", name: "P" }],
    });
    const { canvas } = compared(before, renameGroup(before, "boundary", "p", "p2"));
    expect(canvas.boundaries.map((group) => [group.id, group.members, group.change?.kind])).toEqual(
      [["p2", ["a"], "added"]],
    );
    expect(byId(canvas.nodes, "a").data.change).toEqual({
      kind: "changed",
      properties: ["boundary"],
    });
  });

  it("keeps a removed channel in its cluster", () => {
    const before = makeDocument(
      [
        app("a", { position: { x: 0, y: 0 } }),
        { id: "t", type: "topic", name: "t", cluster: "k", position: { x: 400, y: 0 } },
      ],
      [{ id: "p", from: "a", to: "t", type: "publish" }],
      { clusters: [{ id: "k", name: "K", color: "pink" }] },
    );
    const { canvas } = compared(before, deleteNode(before, "t"));
    expect(canvas.clusters.map((group) => [group.id, group.members, group.change])).toEqual([
      ["k", ["t"], undefined],
    ]);
    expect(byId(canvas.nodes, "t").data.cluster).toEqual({ id: "k", name: "K", color: "pink" });
  });
});
