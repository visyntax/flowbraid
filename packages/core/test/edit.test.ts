import { describe, expect, it } from "vitest";
import {
  addEdge,
  addGroup,
  addNode,
  canConnect,
  canStartEdge,
  deleteEdge,
  deleteGroup,
  deleteNode,
  type EdgeType,
  edgeTypes,
  edgeTypesBetween,
  type FlowDocument,
  flowEdgeTypes,
  flowTypeBetween,
  freezePositions,
  isRecommendedId,
  moveNode,
  nodeTypes,
  renameEdge,
  renameGroup,
  renameNode,
  suggestEdgeId,
  suggestGroupId,
  suggestNodeId,
  updateDocumentInfo,
  updateEdge,
  updateGroup,
  updateNode,
  validateDocument,
} from "../src";
import { commerceExample, inventoryExample, settlementExample } from "./fixtures";

function makeDocument(nodes: FlowDocument["nodes"], edges: FlowDocument["edges"]): FlowDocument {
  return { format: "flowbraid", version: 1, nodes, edges };
}

const doc = makeDocument(
  [
    { id: "a", type: "app", name: "A", position: { x: 10, y: 20, pinned: true }, owner: "team" },
    { id: "t", type: "topic", name: "T" },
    { id: "b", type: "app", name: "B" },
  ],
  [
    { id: "a-t", from: "a", to: "t", type: "publish" },
    { id: "t-b", from: "t", to: "b", type: "subscribe" },
    { id: "a-a", from: "a", to: "a", type: "influence" },
    { id: "b-a", from: "b", to: "a", type: "influence" },
  ],
);

describe("moveNode", () => {
  it("records whole coordinates and keeps unknown properties", () => {
    const moved = moveNode(doc, "a", { x: 40.4, y: -7.6 });
    expect(moved.nodes[0]).toEqual({
      id: "a",
      type: "app",
      name: "A",
      position: { x: 40, y: -8, pinned: true },
      owner: "team",
    });
  });

  it("adds a position to a node that has none", () => {
    expect(moveNode(doc, "t", { x: 1.5, y: 2 }).nodes[1]?.position).toEqual({ x: 2, y: 2 });
  });

  it("keeps the other nodes and the edges as they were", () => {
    const moved = moveNode(doc, "t", { x: 0, y: 0 });
    expect(moved.nodes[0]).toBe(doc.nodes[0]);
    expect(moved.nodes[2]).toBe(doc.nodes[2]);
    expect(moved.edges).toBe(doc.edges);
  });

  it("returns the document itself when nothing changes", () => {
    expect(moveNode(doc, "a", { x: 10.2, y: 19.8 })).toBe(doc);
    expect(moveNode(doc, "missing", { x: 0, y: 0 })).toBe(doc);
  });

  it("leaves the given document untouched", () => {
    const before = structuredClone(doc);
    moveNode(doc, "a", { x: 99, y: 99 });
    expect(doc).toEqual(before);
  });
});

describe("freezePositions", () => {
  const layout = new Map([
    ["a", { x: 500, y: 500 }],
    ["t", { x: 240.5, y: 30.2 }],
  ]);

  it("records positions only for nodes without one", () => {
    const frozen = freezePositions(doc, layout);
    expect(frozen.nodes[0]).toBe(doc.nodes[0]);
    expect(frozen.nodes[1]?.position).toEqual({ x: 241, y: 30 });
  });

  it("leaves nodes the layout does not cover without a position", () => {
    expect(freezePositions(doc, layout).nodes[2]?.position).toBeUndefined();
  });

  it("returns the document itself when every node has a position", () => {
    expect(freezePositions(commerceExample, new Map([["order-service", { x: 0, y: 0 }]]))).toBe(
      commerceExample,
    );
  });

  it("keeps a document valid", () => {
    const layoutOf = new Map(
      inventoryExample.nodes.map((node, index) => [node.id, { x: index * 300, y: 0 }]),
    );
    const frozen = freezePositions(inventoryExample, layoutOf);
    expect(frozen.nodes.every((node) => node.position !== undefined)).toBe(true);
    expect(validateDocument(frozen).issues).toEqual([]);
  });
});

describe("deleteNode", () => {
  it("removes the node with every edge that starts or ends at it", () => {
    const deleted = deleteNode(doc, "a");
    expect(deleted.nodes.map((node) => node.id)).toEqual(["t", "b"]);
    expect(deleted.edges.map((edge) => edge.id)).toEqual(["t-b"]);
  });

  it("keeps the remaining elements as they were", () => {
    const deleted = deleteNode(doc, "b");
    expect(deleted.nodes[0]).toBe(doc.nodes[0]);
    expect(deleted.edges[0]).toBe(doc.edges[0]);
  });

  it("leaves no edge pointing at a missing node", () => {
    for (const node of commerceExample.nodes) {
      const { issues } = validateDocument(deleteNode(commerceExample, node.id));
      expect(issues.filter((issue) => issue.code === "unknown-node")).toEqual([]);
    }
  });

  it("returns the document itself for an unknown id", () => {
    expect(deleteNode(doc, "missing")).toBe(doc);
  });
});

describe("deleteEdge", () => {
  it("removes only that edge", () => {
    const deleted = deleteEdge(doc, "a-a");
    expect(deleted.edges.map((edge) => edge.id)).toEqual(["a-t", "t-b", "b-a"]);
    expect(deleted.nodes).toBe(doc.nodes);
  });

  it("returns the document itself for an unknown id", () => {
    expect(deleteEdge(doc, "missing")).toBe(doc);
  });
});

describe("addNode", () => {
  it("adds the node after the others", () => {
    const added = addNode(doc, { id: "q", type: "queue", name: "Q" });
    expect(added.nodes.map((node) => node.id)).toEqual(["a", "t", "b", "q"]);
    expect(added.nodes[0]).toBe(doc.nodes[0]);
    expect(added.edges).toBe(doc.edges);
  });

  it("returns the document itself when another node has the id", () => {
    expect(addNode(doc, { id: "t", type: "queue", name: "Other" })).toBe(doc);
  });

  it("leaves the given document untouched", () => {
    const before = structuredClone(doc);
    addNode(doc, { id: "q", type: "queue", name: "Q" });
    expect(doc).toEqual(before);
  });
});

describe("updateNode", () => {
  it("sets the given properties and keeps the rest, unknown ones included", () => {
    const updated = updateNode(doc, "a", { name: "Alpha", platform: "spring", tags: ["x"] });
    expect(updated.nodes[0]).toEqual({
      id: "a",
      type: "app",
      name: "Alpha",
      position: { x: 10, y: 20, pinned: true },
      owner: "team",
      platform: "spring",
      tags: ["x"],
    });
  });

  it("removes a property given as undefined", () => {
    const withPlatform = updateNode(doc, "t", { platform: "kafka" });
    const removed = updateNode(withPlatform, "t", { platform: undefined });
    expect(removed.nodes[1]).toEqual({ id: "t", type: "topic", name: "T" });
    expect(Object.keys(removed.nodes[1] ?? {})).not.toContain("platform");
  });

  it("keeps the other nodes and the edges as they were", () => {
    const updated = updateNode(doc, "a", { description: "Orders" });
    expect(updated.nodes[1]).toBe(doc.nodes[1]);
    expect(updated.edges).toBe(doc.edges);
  });

  it("returns the document itself when nothing changes", () => {
    expect(updateNode(doc, "a", { name: "A" })).toBe(doc);
    expect(updateNode(doc, "t", { platform: undefined })).toBe(doc);
    const tagged = updateNode(doc, "a", { tags: ["x", "y"] });
    expect(updateNode(tagged, "a", { tags: ["x", "y"] })).toBe(tagged);
    expect(updateNode(doc, "missing", { name: "M" })).toBe(doc);
  });

  it("compares snippets, links and metadata by the objects themselves", () => {
    const snippet = { code: "x", author: "me" };
    const extras = updateNode(doc, "a", {
      notes: "Note",
      snippets: [snippet],
      links: [{ url: "https://example.com" }],
      metadata: { partitions: "12" },
    });
    const node = extras.nodes[0];
    expect(node).toMatchObject({
      notes: "Note",
      snippets: [snippet],
      metadata: { partitions: "12" },
    });
    expect(updateNode(extras, "a", { snippets: [snippet], metadata: node?.metadata })).toBe(extras);
    expect(updateNode(extras, "a", { snippets: [{ code: "x", author: "me" }] })).not.toBe(extras);
    expect(updateNode(extras, "a", { metadata: { partitions: "12" } })).not.toBe(extras);
    const removed = updateNode(extras, "a", { snippets: undefined, metadata: undefined });
    expect(Object.keys(removed.nodes[0] ?? {})).not.toContain("snippets");
    expect(Object.keys(removed.nodes[0] ?? {})).not.toContain("metadata");
  });

  it("leaves the given document untouched", () => {
    const before = structuredClone(doc);
    updateNode(doc, "a", { name: "Alpha", tags: ["x"] });
    expect(doc).toEqual(before);
  });
});

describe("renameNode", () => {
  it("renames the node and the ends of its edges", () => {
    const renamed = renameNode(doc, "a", "alpha");
    expect(renamed.nodes[0]).toEqual({ ...doc.nodes[0], id: "alpha" });
    expect(renamed.edges.map((edge) => [edge.id, edge.from, edge.to])).toEqual([
      ["a-t", "alpha", "t"],
      ["t-b", "t", "b"],
      ["a-a", "alpha", "alpha"],
      ["b-a", "b", "alpha"],
    ]);
    expect(renamed.edges[1]).toBe(doc.edges[1]);
    expect(renamed.nodes[1]).toBe(doc.nodes[1]);
  });

  it("returns the document itself when the new id is taken, empty or unchanged", () => {
    expect(renameNode(doc, "a", "t")).toBe(doc);
    expect(renameNode(doc, "a", "")).toBe(doc);
    expect(renameNode(doc, "a", "a")).toBe(doc);
    expect(renameNode(doc, "missing", "x")).toBe(doc);
  });

  it("leaves no edge pointing at a missing node", () => {
    for (const node of commerceExample.nodes) {
      const renamed = renameNode(commerceExample, node.id, `${node.id}-renamed`);
      expect(renamed).not.toBe(commerceExample);
      expect(validateDocument(renamed).issues).toEqual([]);
    }
  });

  it("leaves the given document untouched", () => {
    const before = structuredClone(doc);
    renameNode(doc, "a", "alpha");
    expect(doc).toEqual(before);
  });
});

describe("updateDocumentInfo", () => {
  it("sets the name and description and removes one given as undefined", () => {
    const named = updateDocumentInfo(doc, { name: "Flow", description: "About" });
    expect(named).toMatchObject({ name: "Flow", description: "About" });
    const unnamed = updateDocumentInfo(named, { name: undefined });
    expect(Object.keys(unnamed)).not.toContain("name");
    expect(unnamed.description).toBe("About");
  });

  it("sets and removes the environment, the point in time and the notes", () => {
    const described = updateDocumentInfo(doc, {
      environment: "staging",
      asOf: "v4.2",
      notes: "Covers the order events only.",
    });
    expect(described).toMatchObject({
      environment: "staging",
      asOf: "v4.2",
      notes: "Covers the order events only.",
    });
    const cleared = updateDocumentInfo(described, { environment: undefined, asOf: undefined });
    expect(Object.keys(cleared)).not.toContain("environment");
    expect(Object.keys(cleared)).not.toContain("asOf");
    expect(cleared.notes).toBe("Covers the order events only.");
  });

  it("sets and removes the links and the metadata by the objects themselves", () => {
    const link = { title: "Design", url: "https://example.com/design" };
    const links = [link];
    const tagged = updateDocumentInfo(doc, { links, metadata: { checklist: ["Topics"] } });
    expect(tagged.links).toBe(links);
    expect(tagged.metadata).toEqual({ checklist: ["Topics"] });
    expect(updateDocumentInfo(tagged, { links, metadata: tagged.metadata })).toBe(tagged);
    // A list is the same when it holds the same link objects; an equal new object is a change.
    expect(updateDocumentInfo(tagged, { links: [link] })).toBe(tagged);
    expect(updateDocumentInfo(tagged, { links: [{ ...link }] })).not.toBe(tagged);
    const removed = updateDocumentInfo(tagged, { links: undefined, metadata: undefined });
    expect(Object.keys(removed)).not.toContain("links");
    expect(Object.keys(removed)).not.toContain("metadata");
  });

  it("puts a field the document did not have where the format lists it", () => {
    const described = updateDocumentInfo(doc, {
      notes: "Order events.",
      name: "Flow",
      asOf: "v4.2",
    });
    expect(Object.keys(described)).toEqual([
      "format",
      "version",
      "name",
      "asOf",
      "notes",
      "nodes",
      "edges",
    ]);
    const tagged = updateDocumentInfo(described, {
      description: "About",
      metadata: { team: "payments" },
      status: "planned",
    });
    expect(Object.keys(tagged)).toEqual([
      "format",
      "version",
      "name",
      "description",
      "asOf",
      "status",
      "notes",
      "metadata",
      "nodes",
      "edges",
    ]);
  });

  it("keeps the places of the fields it had and of those unknown to the format", () => {
    const filed: FlowDocument = {
      format: "flowbraid",
      version: 1,
      name: "Flow",
      owner: "ops",
      nodes: [],
      edges: [],
      metadata: { team: "payments" },
    };
    const edited = updateDocumentInfo(filed, {
      description: "About",
      metadata: { team: "billing" },
    });
    expect(Object.keys(edited)).toEqual([
      "format",
      "version",
      "name",
      "owner",
      "description",
      "nodes",
      "edges",
      "metadata",
    ]);
  });

  it("keeps the rest of the document", () => {
    const renamed = updateDocumentInfo(settlementExample, { name: "Settlement" });
    expect(renamed.notes).toBe(settlementExample.notes);
    expect(renamed.links).toBe(settlementExample.links);
    expect(renamed.metadata).toBe(settlementExample.metadata);
    expect(renamed.nodes).toBe(settlementExample.nodes);
    expect(renamed.edges).toBe(settlementExample.edges);
  });

  it("returns the document itself when nothing changes", () => {
    expect(updateDocumentInfo(commerceExample, { name: "Commerce Event Flow" })).toBe(
      commerceExample,
    );
    expect(updateDocumentInfo(doc, { description: undefined })).toBe(doc);
  });
});

describe("suggestNodeId", () => {
  it("turns the name into a lowercase id", () => {
    expect(suggestNodeId(doc, "Order Service", "app")).toBe("order-service");
  });

  it("keeps dots and underscores", () => {
    expect(suggestNodeId(doc, "orders.created.v1", "topic")).toBe("orders.created.v1");
    expect(suggestNodeId(doc, "email_send", "queue")).toBe("email_send");
  });

  it("joins other characters into one hyphen and trims separators", () => {
    expect(suggestNodeId(doc, "Payment API (v2)", "app")).toBe("payment-api-v2");
    expect(suggestNodeId(doc, "  x - y  ", "app")).toBe("x-y");
    expect(suggestNodeId(doc, "--Order--", "app")).toBe("order");
    expect(suggestNodeId(doc, ".hidden", "app")).toBe("hidden");
  });

  it("falls back to the node type when nothing is left", () => {
    expect(suggestNodeId(doc, "주문 서비스", "app")).toBe("app");
    expect(suggestNodeId(doc, "", "queue")).toBe("queue");
    expect(suggestNodeId(doc, "원장", "store")).toBe("store");
    expect(suggestNodeId(doc, "결제 v2", "topic")).toBe("v2");
  });

  it("adds a number while another node has the id", () => {
    expect(suggestNodeId(doc, "A", "app")).toBe("a-2");
    const withSecond = addNode(doc, { id: "a-2", type: "app", name: "A" });
    expect(suggestNodeId(withSecond, "A", "app")).toBe("a-3");
  });

  it("gives ids in the recommended form", () => {
    for (const name of ["Order Service", "Payment API (v2)", "주문", "..x..", "Ünicode name"]) {
      expect(isRecommendedId(suggestNodeId(doc, name, "app"))).toBe(true);
    }
  });
});

describe("addEdge", () => {
  it("adds the edge after the others", () => {
    const added = addEdge(doc, { id: "b-t", from: "b", to: "t", type: "publish" });
    expect(added.edges.map((edge) => edge.id)).toEqual(["a-t", "t-b", "a-a", "b-a", "b-t"]);
    expect(added.edges[0]).toBe(doc.edges[0]);
    expect(added.nodes).toBe(doc.nodes);
  });

  it("returns the document itself when another edge has the id", () => {
    expect(addEdge(doc, { id: "a-t", from: "b", to: "t", type: "publish" })).toBe(doc);
  });

  it("takes an id a node has, since node and edge ids are separate", () => {
    const added = addEdge(doc, { id: "a", from: "b", to: "t", type: "publish" });
    expect(added.edges.at(-1)?.id).toBe("a");
  });

  it("leaves the given document untouched", () => {
    const before = structuredClone(doc);
    addEdge(doc, { id: "b-t", from: "b", to: "t", type: "publish" });
    expect(doc).toEqual(before);
  });
});

describe("updateEdge", () => {
  const labeled = makeDocument(doc.nodes, [
    {
      id: "a-t",
      from: "a",
      to: "t",
      type: "publish",
      label: "  keeps  ",
      events: ["A"],
      owner: "team",
    },
  ]);

  it("sets the given properties and keeps the rest, ends and unknown ones included", () => {
    const updated = updateEdge(labeled, "a-t", { events: ["A", "B"], description: "Orders" });
    expect(updated.edges[0]).toEqual({
      id: "a-t",
      from: "a",
      to: "t",
      type: "publish",
      label: "  keeps  ",
      events: ["A", "B"],
      owner: "team",
      description: "Orders",
    });
  });

  it("removes a property given as undefined", () => {
    const updated = updateEdge(labeled, "a-t", { label: undefined, events: undefined });
    expect(updated.edges[0]).toEqual({
      id: "a-t",
      from: "a",
      to: "t",
      type: "publish",
      owner: "team",
    });
  });

  it("keeps the nodes and the other edges as they were", () => {
    const updated = updateEdge(doc, "t-b", { label: "Billing" });
    expect(updated.edges[0]).toBe(doc.edges[0]);
    expect(updated.nodes).toBe(doc.nodes);
  });

  it("returns the document itself when nothing changes", () => {
    expect(updateEdge(labeled, "a-t", { events: ["A"], label: "  keeps  " })).toBe(labeled);
    expect(updateEdge(doc, "a-t", { label: undefined })).toBe(doc);
    expect(updateEdge(doc, "missing", { label: "M" })).toBe(doc);
  });

  it("leaves the given document untouched", () => {
    const before = structuredClone(labeled);
    updateEdge(labeled, "a-t", { type: "influence", events: undefined });
    expect(labeled).toEqual(before);
  });
});

describe("renameEdge", () => {
  it("renames only that edge", () => {
    const renamed = renameEdge(doc, "a-t", "publish-t");
    expect(renamed.edges[0]).toEqual({ ...doc.edges[0], id: "publish-t" });
    expect(renamed.edges[1]).toBe(doc.edges[1]);
    expect(renamed.nodes).toBe(doc.nodes);
  });

  it("returns the document itself when the new id is taken, empty or unchanged", () => {
    expect(renameEdge(doc, "a-t", "t-b")).toBe(doc);
    expect(renameEdge(doc, "a-t", "")).toBe(doc);
    expect(renameEdge(doc, "a-t", "a-t")).toBe(doc);
    expect(renameEdge(doc, "missing", "x")).toBe(doc);
  });

  it("takes an id a node has", () => {
    expect(renameEdge(doc, "a-t", "t").edges[0]?.id).toBe("t");
  });
});

describe("suggestEdgeId", () => {
  it("joins the ends and the type", () => {
    expect(suggestEdgeId(commerceExample, "billing-service", "publish", "orders-created")).toBe(
      "billing-service-publish-orders-created",
    );
  });

  it("follows the recommended pattern the way node ids do", () => {
    expect(suggestEdgeId(doc, "Order Service", "subscribe", "orders.created.v1")).toBe(
      "order-service-subscribe-orders.created.v1",
    );
    expect(suggestEdgeId(doc, "결제", "influence", "정산")).toBe("influence");
    for (const [from, to] of [
      ["주문", "orders"],
      [" a ", "B"],
      ["x--", "--y"],
    ] as const) {
      expect(isRecommendedId(suggestEdgeId(doc, from, "publish", to))).toBe(true);
    }
  });

  it("adds a number while another edge has the id", () => {
    expect(suggestEdgeId(commerceExample, "order-service", "publish", "orders-created")).toBe(
      "order-service-publish-orders-created-2",
    );
    const twice = addEdge(doc, { id: "a-publish-t", from: "a", to: "t", type: "publish" });
    const thrice = addEdge(twice, { id: "a-publish-t-2", from: "a", to: "t", type: "publish" });
    expect(suggestEdgeId(thrice, "a", "publish", "t")).toBe("a-publish-t-3");
  });

  it("ignores node ids", () => {
    const named = addNode(doc, { id: "b-influence-a", type: "app", name: "Odd" });
    expect(suggestEdgeId(named, "b", "influence", "a")).toBe("b-influence-a");
  });
});

/**
 * `doc` with boundary "p" holding applications a and b and "s" holding none, and cluster "k"
 * holding topic t and "c" holding none.
 */
const grouped: FlowDocument = {
  ...doc,
  nodes: doc.nodes.map((node) =>
    node.type === "app" ? { ...node, boundary: "p" } : { ...node, cluster: "k" },
  ),
  boundaries: [
    { id: "p", name: "Payments", color: "teal", owner: "team" },
    { id: "s", name: "Settlement" },
  ],
  clusters: [
    { id: "k", name: "kafka-prod", color: "olive" },
    { id: "c", name: "sqs-prod" },
  ],
};

describe("addGroup", () => {
  it("adds the group after the others of its kind, and the list to a document without one", () => {
    const added = addGroup(grouped, "boundary", { id: "o", name: "Ops" });
    expect(added.boundaries?.map((boundary) => boundary.id)).toEqual(["p", "s", "o"]);
    expect(added.boundaries?.[0]).toBe(grouped.boundaries?.[0]);
    expect(added.clusters).toBe(grouped.clusters);
    expect(added.nodes).toBe(grouped.nodes);
    expect(addGroup(grouped, "cluster", { id: "r", name: "rabbit" }).clusters).toHaveLength(3);
    const first = addGroup(doc, "boundary", { id: "o", name: "Ops" });
    expect(first.boundaries).toEqual([{ id: "o", name: "Ops" }]);
    expect(Object.keys(first).slice(-2)).toEqual(["edges", "boundaries"]);
    const cluster = addGroup(first, "cluster", { id: "k", name: "kafka" });
    expect(Object.keys(cluster).slice(-2)).toEqual(["boundaries", "clusters"]);
  });

  it("returns the document itself when another group of the kind has the id", () => {
    expect(addGroup(grouped, "boundary", { id: "s", name: "Other" })).toBe(grouped);
    expect(addGroup(grouped, "cluster", { id: "k", name: "Other" })).toBe(grouped);
  });

  it("takes an id a node or a group of the other kind has, since those ids are separate", () => {
    expect(addGroup(grouped, "boundary", { id: "a", name: "A" }).boundaries).toHaveLength(3);
    expect(addGroup(grouped, "cluster", { id: "p", name: "P" }).clusters).toHaveLength(3);
  });
});

describe("updateGroup", () => {
  it("sets the given properties and keeps the rest, unknown ones included", () => {
    const updated = updateGroup(grouped, "boundary", "p", { name: "Pay", tags: ["core"] });
    expect(updated.boundaries?.[0]).toEqual({
      id: "p",
      name: "Pay",
      color: "teal",
      owner: "team",
      tags: ["core"],
    });
    expect(updated.boundaries?.[1]).toBe(grouped.boundaries?.[1]);
    expect(updated.clusters).toBe(grouped.clusters);
    expect(updated.nodes).toBe(grouped.nodes);
    const cluster = updateGroup(grouped, "cluster", "c", { description: "AWS" });
    expect(cluster.clusters?.[1]).toEqual({ id: "c", name: "sqs-prod", description: "AWS" });
    expect(cluster.boundaries).toBe(grouped.boundaries);
  });

  it("removes a property given as undefined", () => {
    const removed = updateGroup(grouped, "boundary", "p", { color: undefined });
    expect(Object.keys(removed.boundaries?.[0] ?? {})).toEqual(["id", "name", "owner"]);
  });

  it("returns the document itself when nothing changes", () => {
    expect(updateGroup(grouped, "boundary", "p", { name: "Payments" })).toBe(grouped);
    expect(updateGroup(grouped, "boundary", "s", { color: undefined })).toBe(grouped);
    expect(updateGroup(grouped, "boundary", "missing", { name: "M" })).toBe(grouped);
    expect(updateGroup(grouped, "cluster", "p", { name: "M" })).toBe(grouped);
    expect(updateGroup(doc, "boundary", "p", { name: "M" })).toBe(doc);
  });
});

describe("deleteGroup", () => {
  it("removes the group and the membership of its nodes, which stay", () => {
    const deleted = deleteGroup(grouped, "boundary", "p");
    expect(deleted.boundaries?.map((boundary) => boundary.id)).toEqual(["s"]);
    expect(deleted.nodes.map((node) => node.id)).toEqual(["a", "t", "b"]);
    expect(deleted.nodes[0]).toEqual(doc.nodes[0]);
    expect(Object.keys(deleted.nodes[0] ?? {})).toEqual(Object.keys(doc.nodes[0] ?? {}));
    expect(deleted.nodes[1]).toBe(grouped.nodes[1]);
    expect(deleted.edges).toBe(grouped.edges);
    expect(deleted.clusters).toBe(grouped.clusters);
    const cluster = deleteGroup(grouped, "cluster", "k");
    expect(cluster.clusters?.map((each) => each.id)).toEqual(["c"]);
    expect(cluster.nodes[1]).toEqual(doc.nodes[1]);
    expect(cluster.nodes[0]).toBe(grouped.nodes[0]);
  });

  it("empties the property of a node of the other type that names the group too", () => {
    const channel = updateNode(grouped, "t", { boundary: "s" });
    expect(deleteGroup(channel, "boundary", "s").nodes[1]).toEqual(grouped.nodes[1]);
    const app = updateNode(grouped, "a", { cluster: "c" });
    expect(deleteGroup(app, "cluster", "c").nodes[0]).toEqual(grouped.nodes[0]);
  });

  it("leaves no list behind with the last group of a kind", () => {
    const single = deleteGroup(grouped, "cluster", "c");
    const none = deleteGroup(single, "cluster", "k");
    expect(Object.keys(none)).not.toContain("clusters");
    expect(none.boundaries).toBe(grouped.boundaries);
  });

  it("leaves no node pointing at a missing group", () => {
    for (const boundary of grouped.boundaries ?? []) {
      expect(validateDocument(deleteGroup(grouped, "boundary", boundary.id)).issues).toEqual([]);
    }
    for (const cluster of grouped.clusters ?? []) {
      expect(validateDocument(deleteGroup(grouped, "cluster", cluster.id)).issues).toEqual([]);
    }
  });

  it("returns the document itself for an unknown id", () => {
    expect(deleteGroup(grouped, "boundary", "missing")).toBe(grouped);
    expect(deleteGroup(grouped, "cluster", "p")).toBe(grouped);
    expect(deleteGroup(doc, "boundary", "p")).toBe(doc);
  });

  it("leaves the given document untouched", () => {
    const before = structuredClone(grouped);
    deleteGroup(grouped, "boundary", "p");
    deleteGroup(grouped, "cluster", "k");
    expect(grouped).toEqual(before);
  });
});

describe("renameGroup", () => {
  it("renames the group and the property of its nodes", () => {
    const renamed = renameGroup(grouped, "boundary", "p", "pay");
    expect(renamed.boundaries?.[0]).toEqual({ ...grouped.boundaries?.[0], id: "pay" });
    expect(renamed.nodes.map((node) => node.boundary)).toEqual(["pay", undefined, "pay"]);
    expect(renamed.nodes[1]).toBe(grouped.nodes[1]);
    expect(renamed.boundaries?.[1]).toBe(grouped.boundaries?.[1]);
    expect(renamed.clusters).toBe(grouped.clusters);
    expect(validateDocument(renamed).issues).toEqual([]);
    const cluster = renameGroup(grouped, "cluster", "k", "kafka");
    expect(cluster.nodes.map((node) => node.cluster)).toEqual([undefined, "kafka", undefined]);
    expect(validateDocument(cluster).issues).toEqual([]);
  });

  it("leaves a group of the other kind with the same id alone", () => {
    const same = addGroup(grouped, "cluster", { id: "p", name: "P" });
    const renamed = renameGroup(same, "boundary", "p", "pay");
    expect(renamed.clusters?.[2]?.id).toBe("p");
  });

  it("returns the document itself when the new id is taken, empty or unchanged", () => {
    expect(renameGroup(grouped, "boundary", "p", "s")).toBe(grouped);
    expect(renameGroup(grouped, "boundary", "p", "")).toBe(grouped);
    expect(renameGroup(grouped, "boundary", "p", "p")).toBe(grouped);
    expect(renameGroup(grouped, "boundary", "missing", "x")).toBe(grouped);
    expect(renameGroup(grouped, "cluster", "p", "x")).toBe(grouped);
  });

  it("takes an id a node or a group of the other kind has", () => {
    expect(renameGroup(grouped, "boundary", "s", "a").boundaries?.[1]?.id).toBe("a");
    expect(renameGroup(grouped, "cluster", "c", "p").clusters?.[1]?.id).toBe("p");
  });

  it("leaves the given document untouched", () => {
    const before = structuredClone(grouped);
    renameGroup(grouped, "boundary", "p", "pay");
    expect(grouped).toEqual(before);
  });
});

describe("suggestGroupId", () => {
  it("makes the id from the name the way node ids are made", () => {
    expect(suggestGroupId(grouped, "boundary", "Order Platform (v2)")).toBe("order-platform-v2");
    expect(suggestGroupId(grouped, "boundary", "결제 시스템")).toBe("boundary");
    expect(suggestGroupId(grouped, "cluster", "운영 카프카")).toBe("cluster");
    expect(isRecommendedId(suggestGroupId(grouped, "boundary", " ..x.. "))).toBe(true);
  });

  it("adds a number while another group of the kind has the id, and ignores other ids", () => {
    expect(suggestGroupId(grouped, "boundary", "P")).toBe("p-2");
    expect(suggestGroupId(grouped, "boundary", "A")).toBe("a");
    expect(suggestGroupId(grouped, "boundary", "K")).toBe("k");
    expect(suggestGroupId(grouped, "cluster", "K")).toBe("k-2");
    const twice = addGroup(grouped, "boundary", { id: "boundary", name: "결제" });
    expect(suggestGroupId(twice, "boundary", "정산")).toBe("boundary-2");
  });
});

describe("connection rules", () => {
  const app = { id: "app", type: "app" } as const;
  const other = { id: "other", type: "app" } as const;
  const topic = { id: "topic", type: "topic" } as const;
  const otherTopic = { id: "topic-2", type: "topic" } as const;
  const queue = { id: "queue", type: "queue" } as const;
  const store = { id: "store", type: "store" } as const;
  const otherStore = { id: "store-2", type: "store" } as const;
  const nodes = [app, other, topic, otherTopic, queue, store, otherStore];

  it("starts flow and request edges where the format's normal pattern starts them", () => {
    expect(canStartEdge("publish", "app")).toBe(true);
    expect(canStartEdge("publish", "topic")).toBe(false);
    expect(canStartEdge("subscribe", "queue")).toBe(true);
    expect(canStartEdge("subscribe", "app")).toBe(false);
    expect(canStartEdge("route", "topic")).toBe(true);
    expect(canStartEdge("route", "store")).toBe(true);
    expect(canStartEdge("route", "app")).toBe(false);
    expect(canStartEdge("write", "app")).toBe(true);
    expect(canStartEdge("write", "store")).toBe(false);
    expect(canStartEdge("read", "store")).toBe(true);
    expect(canStartEdge("read", "app")).toBe(false);
    expect(canStartEdge("request", "app")).toBe(true);
    expect(canStartEdge("request", "queue")).toBe(false);
  });

  it("starts influence anywhere", () => {
    for (const type of nodeTypes) expect(canStartEdge("influence", type)).toBe(true);
  });

  it("connects the normal patterns and a node to itself only by influence", () => {
    expect(canConnect("publish", app, queue)).toBe(true);
    expect(canConnect("publish", topic, app)).toBe(false);
    expect(canConnect("subscribe", queue, app)).toBe(true);
    expect(canConnect("route", topic, queue)).toBe(true);
    expect(canConnect("route", topic, topic)).toBe(false);
    expect(canConnect("route", store, topic)).toBe(true);
    expect(canConnect("route", queue, store)).toBe(true);
    expect(canConnect("route", store, otherStore)).toBe(true);
    expect(canConnect("route", store, store)).toBe(false);
    expect(canConnect("write", app, store)).toBe(true);
    expect(canConnect("write", store, app)).toBe(false);
    expect(canConnect("read", store, app)).toBe(true);
    expect(canConnect("read", app, store)).toBe(false);
    expect(canConnect("request", app, other)).toBe(true);
    expect(canConnect("request", app, app)).toBe(false);
    expect(canConnect("request", app, topic)).toBe(false);
    expect(canConnect("influence", topic, topic)).toBe(true);
    expect(canConnect("influence", app, other)).toBe(true);
  });

  it("connects exactly what validation accepts without a warning", () => {
    const named = nodes.map((node) => ({ ...node, name: node.id }));
    for (const type of edgeTypes) {
      for (const from of nodes) {
        for (const to of nodes) {
          const edges = [{ id: "e", from: from.id, to: to.id, type }];
          const { issues } = validateDocument(makeDocument(named, edges));
          expect(canConnect(type, from, to), `${type} ${from.id} → ${to.id}`).toBe(
            issues.length === 0,
          );
          if (canConnect(type, from, to)) expect(canStartEdge(type, from.type)).toBe(true);
        }
      }
    }
  });

  it("offers at most one flow type between two nodes, or request, and influence", () => {
    expect(edgeTypesBetween(app, topic)).toEqual(["publish", "influence"]);
    expect(edgeTypesBetween(queue, other)).toEqual(["subscribe", "influence"]);
    expect(edgeTypesBetween(topic, queue)).toEqual(["route", "influence"]);
    expect(edgeTypesBetween(store, topic)).toEqual(["route", "influence"]);
    expect(edgeTypesBetween(store, otherStore)).toEqual(["route", "influence"]);
    expect(edgeTypesBetween(app, store)).toEqual(["write", "influence"]);
    expect(edgeTypesBetween(store, other)).toEqual(["read", "influence"]);
    expect(edgeTypesBetween(app, other)).toEqual(["request", "influence"]);
    expect(edgeTypesBetween(topic, topic)).toEqual(["influence"]);
    expect(edgeTypesBetween(store, store)).toEqual(["influence"]);
    expect(edgeTypesBetween(app, app)).toEqual(["influence"]);
  });

  it("lets the two ends decide the flow type", () => {
    expect(flowTypeBetween(app, topic)).toBe("publish");
    expect(flowTypeBetween(queue, other)).toBe("subscribe");
    expect(flowTypeBetween(topic, queue)).toBe("route");
    expect(flowTypeBetween(store, queue)).toBe("route");
    expect(flowTypeBetween(store, otherStore)).toBe("route");
    expect(flowTypeBetween(app, store)).toBe("write");
    expect(flowTypeBetween(store, other)).toBe("read");
    expect(flowTypeBetween(app, other)).toBeUndefined();
    expect(flowTypeBetween(topic, topic)).toBeUndefined();
    expect(flowTypeBetween(store, store)).toBeUndefined();
    const flows: readonly EdgeType[] = flowEdgeTypes;
    for (const from of nodes) {
      for (const to of nodes) {
        const types = edgeTypesBetween(from, to).filter((type) => flows.includes(type));
        expect(flowTypeBetween(from, to), `${from.id} → ${to.id}`).toBe(types[0]);
      }
    }
  });
});
