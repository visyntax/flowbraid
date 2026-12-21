import { deleteNode, type FlowDocument, paletteColors, renameNode, updateNode } from "flowbraid";
import { describe, expect, it } from "vitest";
import {
  autoLayout,
  BOUNDARY_LABEL_SPACE,
  BOUNDARY_PADDING,
  boundaryBox,
  buildCanvas,
  carryOverEdges,
  carryOverNodes,
  connectCandidates,
  freeSpot,
  keepCodeLayout,
  keepLayout,
  PARALLEL_GAP,
  parallelOffset,
  placedPositions,
  relatedTo,
  relationTypeBetween,
} from "../../app/components/graph/canvas-model";
import { unusedPaletteColor } from "../../app/components/graph/palette";

function makeDocument(nodes: FlowDocument["nodes"], edges: FlowDocument["edges"]): FlowDocument {
  return { format: "flowbraid", version: 1, nodes, edges };
}

describe("boundaries", () => {
  const doc: FlowDocument = {
    ...makeDocument(
      [
        { id: "a", type: "app", name: "A", boundary: "payments" },
        { id: "b", type: "app", name: "B", boundary: "payments" },
        { id: "c", type: "app", name: "C", boundary: "billing" },
        { id: "s", type: "store", name: "S", boundary: "billing" },
        { id: "t", type: "topic", name: "T", boundary: "payments" },
        { id: "d", type: "app", name: "D" },
        { id: "m", type: "app", name: "M", boundary: "missing" },
      ],
      [],
    ),
    boundaries: [
      { id: "payments", name: "Payments" },
      { id: "billing", name: "Billing", color: "pink" },
      { id: "empty", name: "Empty", color: "blue" },
    ],
  };
  const canvas = buildCanvas(doc, "horizontal");

  it("draws the boundaries that have members in them, around those members", () => {
    expect(canvas.boundaries).toEqual([
      {
        kind: "boundary",
        id: "payments",
        index: 0,
        name: "Payments",
        color: "teal",
        description: undefined,
        tags: [],
        issues: [],
        members: ["a", "b"],
      },
      {
        kind: "boundary",
        id: "billing",
        index: 1,
        name: "Billing",
        color: "pink",
        description: undefined,
        tags: [],
        issues: [],
        members: ["c", "s"],
      },
    ]);
  });

  it("brings a boundary's members, their edges and their neighbors together", () => {
    const linked = buildCanvas(
      {
        ...doc,
        edges: [
          { id: "ab", from: "a", to: "t", type: "publish" },
          { id: "dc", from: "d", to: "c", type: "influence" },
        ],
      },
      "horizontal",
    );
    const related = relatedTo(
      { kind: "boundary", id: "payments" },
      linked.edges,
      linked.boundaries,
    );
    expect([...related.nodes].sort()).toEqual(["a", "b", "t"]);
    expect([...related.edges]).toEqual(["ab"]);
  });

  it("marks the member applications and data stores only", () => {
    const boundary = Object.fromEntries(canvas.nodes.map((node) => [node.id, node.data.boundary]));
    expect(boundary.a).toEqual({ id: "payments", name: "Payments", color: "teal" });
    expect(boundary.c?.color).toBe("pink");
    expect(boundary.s).toEqual({ id: "billing", name: "Billing", color: "pink" });
    expect([boundary.t, boundary.d, boundary.m]).toEqual([undefined, undefined, undefined]);
  });

  it("hands out the palette by place to boundaries without a known color", () => {
    const named = buildCanvas(
      {
        ...doc,
        boundaries: [
          { id: "payments", name: "Payments", color: "slate" },
          { id: "billing", name: "Billing", color: "blue" },
        ],
      },
      "horizontal",
    );
    expect(named.boundaries.map((boundary) => boundary.color)).toEqual(["slate", "purple"]);
  });

  it("gives a new group the first palette color no boundary or cluster is drawn with", () => {
    expect(unusedPaletteColor(makeDocument([], []), "boundary")).toBe("teal");
    // Drawn teal and olive by their places, and pink by name; blue is no palette color.
    expect(unusedPaletteColor(doc, "boundary")).toBe("purple");
    const clustered = { ...doc, clusters: [{ id: "k", name: "K", color: "purple" }] };
    expect(unusedPaletteColor(clustered, "boundary")).toBe("green");
    expect(unusedPaletteColor(clustered, "cluster")).toBe("green");
    const drawn = paletteColors.map((color, index) => ({ id: `b${index}`, name: "B", color }));
    const full = { ...makeDocument([], []), boundaries: drawn };
    expect(unusedPaletteColor({ ...full, boundaries: drawn.slice(1) }, "boundary")).toBe("teal");
    // With every color drawn, the color the new group's place among its kind would give it.
    expect(unusedPaletteColor(full, "boundary")).toBe(paletteColors[0]);
    const more = { ...full, boundaries: [...drawn, { id: "x", name: "X" }] };
    expect(unusedPaletteColor(more, "boundary")).toBe(paletteColors[1]);
    expect(unusedPaletteColor(more, "cluster")).toBe(paletteColors[0]);
  });

  it("leaves room around the members and above them for the name", () => {
    expect(boundaryBox([])).toBeUndefined();
    expect(
      boundaryBox([
        { x: 0, y: 100, width: 224, height: 96 },
        { x: 300, y: 0, width: 224, height: 96 },
      ]),
    ).toEqual({
      x: -BOUNDARY_PADDING,
      y: -BOUNDARY_PADDING - BOUNDARY_LABEL_SPACE,
      width: 524 + 2 * BOUNDARY_PADDING,
      height: 196 + 2 * BOUNDARY_PADDING + BOUNDARY_LABEL_SPACE,
    });
  });
});

describe("clusters", () => {
  const doc: FlowDocument = {
    ...makeDocument(
      [
        { id: "a", type: "app", name: "A", boundary: "payments", cluster: "kafka" },
        { id: "t", type: "topic", name: "T", cluster: "kafka" },
        { id: "q", type: "queue", name: "Q", cluster: "kafka" },
        { id: "r", type: "queue", name: "R", cluster: "sqs" },
        { id: "u", type: "topic", name: "U" },
        { id: "m", type: "topic", name: "M", cluster: "missing" },
        { id: "s", type: "store", name: "S", cluster: "kafka" },
      ],
      [
        { id: "at", from: "a", to: "t", type: "publish" },
        { id: "qr", from: "q", to: "r", type: "route" },
        { id: "ru", from: "r", to: "u", type: "route" },
      ],
    ),
    boundaries: [{ id: "payments", name: "Payments" }],
    clusters: [
      { id: "kafka", name: "kafka-prod", description: "Kafka", tags: ["prod"] },
      { id: "sqs", name: "sqs-prod", color: "slate" },
      { id: "empty", name: "Empty" },
    ],
  };
  const canvas = buildCanvas(doc, "horizontal");

  it("knows the clusters that have channels in them, with those channels", () => {
    expect(canvas.clusters).toEqual([
      {
        kind: "cluster",
        id: "kafka",
        index: 0,
        name: "kafka-prod",
        color: "teal",
        description: "Kafka",
        tags: ["prod"],
        issues: [],
        members: ["t", "q"],
      },
      expect.objectContaining({ id: "sqs", color: "slate", members: ["r"] }),
    ]);
  });

  it("marks the member channels only, by place among the clusters as boundaries are", () => {
    const cluster = Object.fromEntries(canvas.nodes.map((node) => [node.id, node.data.cluster]));
    expect(cluster.t).toEqual({ id: "kafka", name: "kafka-prod", color: "teal" });
    expect(cluster.r?.color).toBe("slate");
    expect([cluster.a, cluster.u, cluster.m, cluster.s]).toEqual([
      undefined,
      undefined,
      undefined,
      undefined,
    ]);
    // The first boundary and the first cluster share the first palette color.
    expect(canvas.nodes[0]?.data.boundary?.color).toBe("teal");
  });

  it("brings a cluster's channels, their edges and their neighbors together", () => {
    const groups = [...canvas.boundaries, ...canvas.clusters];
    const related = relatedTo({ kind: "cluster", id: "kafka" }, canvas.edges, groups);
    expect([...related.nodes].sort()).toEqual(["a", "q", "r", "t"]);
    expect([...related.edges].sort()).toEqual(["at", "qr"]);
    const none = relatedTo({ kind: "cluster", id: "empty" }, canvas.edges, groups);
    expect([none.nodes.size, none.edges.size]).toEqual([0, 0]);
  });
});

describe("autoLayout", () => {
  function expectDistinctPositions(edges: FlowDocument["edges"]) {
    const ids = ["orders", "payments", "settlement"];
    const doc = makeDocument(
      ids.map((id) => ({ id, type: "app", name: id })),
      edges,
    );
    const positions = autoLayout(doc, "horizontal");
    expect(new Set(positions.keys())).toEqual(new Set(ids));
    const coordinates = new Set<string>();
    for (const { x, y } of positions.values()) {
      expect(Number.isFinite(x)).toBe(true);
      expect(Number.isFinite(y)).toBe(true);
      coordinates.add(`${x},${y}`);
    }
    expect(coordinates.size).toBe(ids.length);
  }

  it.each([3, 4, 5])("places every node with %i parallel requests", (count) => {
    expectDistinctPositions([
      ...Array.from({ length: count }, (_, index) => ({
        id: `call-${index}`,
        from: "orders",
        to: "payments",
        type: "request" as const,
      })),
      { id: "report", from: "settlement", to: "payments", type: "request" },
    ]);
  });

  it("places every node with parallel requests in both directions", () => {
    expectDistinctPositions([
      { id: "approve", from: "orders", to: "payments", type: "request" },
      { id: "cancel", from: "orders", to: "payments", type: "request" },
      { id: "notify", from: "payments", to: "orders", type: "request" },
      { id: "settle", from: "orders", to: "settlement", type: "request" },
    ]);
  });

  it("places nodes whose ids collide with Object.prototype names", () => {
    const ids = ["constructor", "toString", "__proto__", "hasOwnProperty", "valueOf"];
    const doc = makeDocument(
      ids.map((id) => ({ id, type: "app", name: id })),
      ids.slice(1).map((id, index) => ({
        id: `e-${index}`,
        from: ids[index] ?? "",
        to: id,
        type: "influence",
      })),
    );
    const positions = autoLayout(doc, "horizontal");
    expect(positions.size).toBe(ids.length);
    for (const id of ids) {
      const position = positions.get(id);
      expect(position).toBeDefined();
      expect(Number.isFinite(position?.x)).toBe(true);
      expect(Number.isFinite(position?.y)).toBe(true);
    }
    const xs = ids.map((id) => positions.get(id)?.x);
    expect(new Set(xs).size).toBe(ids.length);
  });

  it("is used only for nodes without a recorded position", () => {
    const doc = makeDocument(
      [
        { id: "a", type: "app", name: "A", position: { x: 10, y: 20 } },
        { id: "t", type: "topic", name: "T" },
      ],
      [{ id: "e", from: "a", to: "t", type: "publish" }],
    );
    const { nodes } = buildCanvas(doc, "horizontal");
    expect(nodes[0]?.position).toEqual({ x: 10, y: 20 });
    expect(Number.isFinite(nodes[1]?.position.x)).toBe(true);
  });
});

describe("placedPositions", () => {
  it("matches where the canvas draws every node", () => {
    const doc = makeDocument(
      [
        { id: "a", type: "app", name: "A", position: { x: 10, y: 20 } },
        { id: "t", type: "topic", name: "T" },
        { id: "b", type: "app", name: "B" },
      ],
      [
        { id: "p", from: "a", to: "t", type: "publish" },
        { id: "s", from: "t", to: "b", type: "subscribe" },
      ],
    );
    const placed = placedPositions(doc, "horizontal");
    expect(placed.get("a")).toEqual({ x: 10, y: 20 });
    for (const node of buildCanvas(doc, "horizontal").nodes) {
      expect(placed.get(node.id)).toEqual(node.position);
    }
  });
});

describe("parallelOffset", () => {
  const limit = 48;

  it("keeps a single edge centered", () => {
    expect(parallelOffset(0, 1, limit)).toBe(0);
  });

  it("spreads a few edges by the default gap", () => {
    expect([0, 1, 2].map((index) => parallelOffset(index, 3, limit))).toEqual([
      -PARALLEL_GAP,
      0,
      PARALLEL_GAP,
    ]);
  });

  it("shrinks the gap so every edge of a dense pair stays within the limit", () => {
    const offsets = [...Array(8).keys()].map((index) => parallelOffset(index, 8, limit));
    expect(new Set(offsets).size).toBe(8);
    expect(Math.min(...offsets)).toBe(-limit);
    expect(Math.max(...offsets)).toBe(limit);
  });

  it("keeps the offsets centered when there is no room to spread them", () => {
    expect([0, 1].map((index) => parallelOffset(index, 2, 0))).toEqual([-0, 0]);
  });
});

describe("buildCanvas parallel edges", () => {
  it("does not combine different node pairs whose ids contain separators", () => {
    const doc = makeDocument(
      ["a", "b\nc", "a\nb", "c"].map((id) => ({
        id,
        type: "app",
        name: id,
        position: { x: 0, y: 0 },
      })),
      [
        { id: "first", from: "a", to: "b\nc", type: "influence", label: "First pair" },
        { id: "second", from: "a\nb", to: "c", type: "influence", label: "Second pair" },
      ],
    );
    const { edges } = buildCanvas(doc, "horizontal");
    expect(edges.map((edge) => edge.data?.parallelCount)).toEqual([1, 1]);
    expect(edges.map((edge) => edge.data?.labels.map((label) => label.id))).toEqual([
      ["first"],
      ["second"],
    ]);
  });

  it("indexes edges between the same pair regardless of direction", () => {
    const doc = makeDocument(
      [
        { id: "a", type: "app", name: "A", position: { x: 0, y: 0 } },
        { id: "t", type: "topic", name: "T", position: { x: 400, y: 0 } },
      ],
      [
        { id: "p", from: "a", to: "t", type: "publish" },
        { id: "s", from: "t", to: "a", type: "subscribe" },
        { id: "i", from: "a", to: "a", type: "influence" },
      ],
    );
    const { edges } = buildCanvas(doc, "horizontal");
    expect(edges.map((edge) => edge.data)).toEqual([
      expect.objectContaining({ parallelIndex: 0, parallelCount: 2 }),
      expect.objectContaining({ parallelIndex: 1, parallelCount: 2 }),
      expect.objectContaining({ parallelIndex: 0, parallelCount: 1, loopIndex: 0 }),
    ]);
  });
});

describe("parallel line order", () => {
  it("uses the displayed direction groups when the document interleaves directions", () => {
    const doc = makeDocument(
      ["a", "z"].map((id) => ({ id, type: "app", name: id, position: { x: 0, y: 0 } })),
      [
        { id: "z-a-first", from: "z", to: "a", type: "influence" },
        { id: "a-z-first", from: "a", to: "z", type: "influence" },
        { id: "z-a-second", from: "z", to: "a", type: "influence" },
        { id: "a-z-second", from: "a", to: "z", type: "influence" },
      ],
    );
    const originalOrder = doc.edges.map((edge) => edge.id);
    const { edges } = buildCanvas(doc, "horizontal");
    expect(edges.map((edge) => edge.data?.parallelIndex)).toEqual([0, 2, 1, 3]);
    for (const edge of edges) {
      expect(edge.data?.labels.map((label) => label.id)).toEqual([
        "z-a-first",
        "z-a-second",
        "a-z-first",
        "a-z-second",
      ]);
      expect(edge.data?.labels[edge.data.parallelIndex]?.id).toBe(edge.id);
    }
    expect(doc.edges.map((edge) => edge.id)).toEqual(originalOrder);
  });
});

describe("rebuilding from a changed document", () => {
  const doc = makeDocument(
    [
      { id: "a", type: "app", name: "A", position: { x: 0, y: 0 } },
      { id: "t", type: "topic", name: "T", position: { x: 300, y: 0 } },
    ],
    [{ id: "p", from: "a", to: "t", type: "publish" }],
  );
  const shown = buildCanvas(doc, "horizontal");
  const [app, topic] = shown.nodes;
  if (!app || !topic) throw new Error("expected two nodes");
  const shownNodes = [
    { ...app, position: { x: 50, y: 50 }, measured: { width: 224, height: 80 }, selected: true },
    { ...topic, measured: { width: 200, height: 72 } },
  ];

  it("keeps the measured size and the selection of the nodes", () => {
    const changed = {
      ...doc,
      nodes: doc.nodes.map((node) => (node.id === "a" ? { ...node, name: "A2" } : node)),
    };
    const [nextApp, nextTopic] = carryOverNodes(
      buildCanvas(changed, "horizontal").nodes,
      shownNodes,
    );
    expect(nextApp).toMatchObject({
      data: { name: "A2" },
      measured: { width: 224, height: 80 },
      selected: true,
    });
    expect(nextTopic?.measured).toEqual({ width: 200, height: 72 });
    expect(nextTopic?.selected).toBeUndefined();
  });

  it("takes the positions from the document", () => {
    const [nextApp] = carryOverNodes(shown.nodes, shownNodes);
    expect(nextApp?.position).toEqual({ x: 0, y: 0 });
  });

  it("drops removed nodes and adds new ones as they are", () => {
    const changed = makeDocument(
      [
        { id: "t", type: "topic", name: "T", position: { x: 300, y: 0 } },
        { id: "b", type: "app", name: "B", position: { x: 600, y: 0 } },
      ],
      [],
    );
    const next = carryOverNodes(buildCanvas(changed, "horizontal").nodes, shownNodes);
    expect(next.map((node) => node.id)).toEqual(["t", "b"]);
    expect(next[1]?.measured).toBeUndefined();
  });

  it("keeps the selection of the edges", () => {
    const shownEdges = shown.edges.map((edge) => ({ ...edge, selected: true }));
    const [edge] = carryOverEdges(buildCanvas(doc, "horizontal").edges, shownEdges);
    expect(edge?.selected).toBe(true);
    expect(carryOverEdges(buildCanvas(doc, "horizontal").edges, shown.edges)[0]?.selected).toBe(
      undefined,
    );
  });

  it("keeps the measured size and the selection of a renamed node", () => {
    const [renamed, nextTopic] = carryOverNodes(
      buildCanvas(renameNode(doc, "a", "alpha"), "horizontal").nodes,
      shownNodes,
    );
    expect(renamed).toMatchObject({
      id: "alpha",
      measured: { width: 224, height: 80 },
      selected: true,
    });
    expect(nextTopic?.measured).toEqual({ width: 200, height: 72 });
  });

  it("does not take a removed node's size for the node now at its index", () => {
    const [nextTopic] = carryOverNodes(
      buildCanvas(deleteNode(doc, "a"), "horizontal").nodes,
      shownNodes,
    );
    expect(nextTopic).toMatchObject({ id: "t", measured: { width: 200, height: 72 } });
    expect(nextTopic?.selected).toBeUndefined();
  });
});

describe("keepLayout", () => {
  const unplaced = makeDocument(
    [
      { id: "a", type: "app", name: "A" },
      { id: "t", type: "topic", name: "T" },
    ],
    [{ id: "p", from: "a", to: "t", type: "publish" }],
  );

  it("records the shown layout in the same step as the edit", () => {
    const edited = keepLayout((current) => updateNode(current, "a", { name: "A2" }))(unplaced);
    const layout = placedPositions(unplaced, "horizontal");
    expect(edited.nodes.map((node) => node.position)).toEqual(
      unplaced.nodes.map((node) => {
        const point = layout.get(node.id);
        return point && { x: Math.round(point.x), y: Math.round(point.y) };
      }),
    );
    expect(edited.nodes[0]?.name).toBe("A2");
  });

  it("records nothing for an edit that changes nothing", () => {
    expect(keepLayout((current) => current)(unplaced)).toBe(unplaced);
  });
});

describe("keepCodeLayout", () => {
  const unplaced = makeDocument(
    [
      { id: "a", type: "app", name: "A" },
      { id: "t", type: "topic", name: "T" },
    ],
    [{ id: "p", from: "a", to: "t", type: "publish" }],
  );
  const rounded = (point: { x: number; y: number } | undefined) =>
    point && { x: Math.round(point.x), y: Math.round(point.y) };
  function positionOf(doc: FlowDocument, id: string): { x: number; y: number } {
    const position = doc.nodes.find((node) => node.id === id)?.position;
    if (!position) throw new Error(`no position for ${id}`);
    return position;
  }
  const overlap = (one: { x: number; y: number }, other: { x: number; y: number }) =>
    one.x < other.x + 224 && other.x < one.x + 224 && one.y < other.y + 96 && other.y < one.y + 96;

  it("keeps the shown place of the nodes the text leaves without a position", () => {
    const next = makeDocument(
      [...unplaced.nodes, { id: "s", type: "app", name: "S" }],
      [...unplaced.edges, { id: "q", from: "t", to: "s", type: "subscribe" }],
    );
    const saved = keepCodeLayout(unplaced, next);
    const shown = placedPositions(unplaced, "horizontal");
    expect(positionOf(saved, "a")).toEqual(rounded(shown.get("a")));
    expect(positionOf(saved, "t")).toEqual(rounded(shown.get("t")));
    for (const id of ["a", "t"])
      expect(overlap(positionOf(saved, "s"), positionOf(saved, id))).toBe(false);
  });

  it("moves a new node down and to the right off a node at its place in the layout", () => {
    const loose = makeDocument(
      [
        { id: "a", type: "app", name: "A", position: { x: 0, y: 0 } },
        { id: "n", type: "app", name: "N" },
      ],
      [],
    );
    // The automatic layout does not look at recorded positions, so `a` can be put in n's way.
    const slot = rounded(placedPositions(loose, "horizontal").get("n"));
    if (!slot) throw new Error("no slot for n");
    const blocked = makeDocument(
      [{ id: "a", type: "app", name: "A", position: slot }, ...loose.nodes.slice(1)],
      [],
    );
    const saved = keepCodeLayout(makeDocument(blocked.nodes.slice(0, 1), []), blocked);
    const placed = positionOf(saved, "n");
    expect(overlap(placed, slot)).toBe(false);
    expect(placed.x - slot.x).toBe(placed.y - slot.y);
  });

  it("gives back the shown place of a node whose position the text removed", () => {
    const shown = makeDocument(
      [{ id: "a", type: "app", name: "A", position: { x: 10, y: 20 } }],
      [],
    );
    const next = makeDocument([{ id: "a", type: "app", name: "A2" }], []);
    expect(positionOf(keepCodeLayout(shown, next), "a")).toEqual({ x: 10, y: 20 });
  });

  it("places a node whose id changed as a new one", () => {
    const shown = makeDocument(
      [{ id: "a", type: "app", name: "A", position: { x: 500, y: 500 } }],
      [],
    );
    const next = makeDocument([{ id: "b", type: "app", name: "A" }], []);
    expect(positionOf(keepCodeLayout(shown, next), "b")).toEqual(
      rounded(placedPositions(next, "horizontal").get("b")),
    );
  });

  it("returns a document whose nodes all have a position as it is", () => {
    const next = makeDocument([{ id: "a", type: "app", name: "A", position: { x: 1, y: 2 } }], []);
    expect(keepCodeLayout(unplaced, next)).toBe(next);
  });
});

describe("freeSpot", () => {
  const size = { width: 224, height: 96 };
  const node = { x: 0, y: 0, width: 224, height: 96 };

  it("keeps a free point", () => {
    expect(freeSpot({ x: 400, y: 400 }, size, [node])).toEqual({ x: 400, y: 400 });
  });

  it("moves down and to the right until the node overlaps nothing", () => {
    const spot = freeSpot({ x: 0, y: 0 }, size, [node]);
    expect(spot.x).toBe(spot.y);
    expect(spot.y).toBeGreaterThanOrEqual(node.height + 16);
    expect(freeSpot({ x: 0, y: 0 }, size, [node], 32)).toEqual({ x: 128, y: 128 });
  });

  it("stays at the point when no spot within reach is free", () => {
    const wall = { x: -1000, y: -1000, width: 5000, height: 5000 };
    expect(freeSpot({ x: 10, y: 20 }, size, [wall])).toEqual({ x: 10, y: 20 });
  });
});

describe("relationship tools", () => {
  const app = { id: "app", type: "app", name: "App" } as const;
  const other = { id: "other", type: "app", name: "Other" } as const;
  const topic = { id: "topic", type: "topic", name: "Topic" } as const;
  const queue = { id: "queue", type: "queue", name: "Queue" } as const;
  const store = { id: "store", type: "store", name: "Store" } as const;
  const doc = makeDocument([app, other, topic, queue, store], []);

  it("starts a flow or an influence at any node", () => {
    expect([...connectCandidates(doc, { tool: "flow" })]).toEqual([
      "app",
      "other",
      "topic",
      "queue",
      "store",
    ]);
    expect([...connectCandidates(doc, { tool: "influence" })]).toEqual([
      "app",
      "other",
      "topic",
      "queue",
      "store",
    ]);
  });

  it("ends a flow where its two ends make a flow type", () => {
    expect([...connectCandidates(doc, { tool: "flow", source: "app" })]).toEqual([
      "topic",
      "queue",
      "store",
    ]);
    expect([...connectCandidates(doc, { tool: "flow", source: "topic" })]).toEqual([
      "app",
      "other",
      "queue",
      "store",
    ]);
    expect([...connectCandidates(doc, { tool: "flow", source: "store" })]).toEqual([
      "app",
      "other",
      "topic",
      "queue",
    ]);
    expect(relationTypeBetween("flow", app, topic)).toBe("publish");
    expect(relationTypeBetween("flow", queue, other)).toBe("subscribe");
    expect(relationTypeBetween("flow", topic, queue)).toBe("route");
    expect(relationTypeBetween("flow", store, topic)).toBe("route");
    expect(relationTypeBetween("flow", app, store)).toBe("write");
    expect(relationTypeBetween("flow", store, other)).toBe("read");
    expect(relationTypeBetween("flow", app, other)).toBeUndefined();
  });

  it("starts and ends a request only at applications, never the start itself", () => {
    expect([...connectCandidates(doc, { tool: "request" })]).toEqual(["app", "other"]);
    expect([...connectCandidates(doc, { tool: "request", source: "app" })]).toEqual(["other"]);
    expect(relationTypeBetween("request", app, other)).toBe("request");
    expect(relationTypeBetween("request", app, app)).toBeUndefined();
    expect(relationTypeBetween("request", app, topic)).toBeUndefined();
  });

  it("ends an influence anywhere, the start included", () => {
    expect([...connectCandidates(doc, { tool: "influence", source: "app" })]).toEqual([
      "app",
      "other",
      "topic",
      "queue",
      "store",
    ]);
    expect(relationTypeBetween("influence", app, app)).toBe("influence");
  });
});
