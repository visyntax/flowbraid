import {
  addNode,
  type FlowDocument,
  type FlowNode,
  renameNode,
  updateNode,
  validateDocument,
} from "flowbraid";
import { describe, expect, it } from "vitest";
import {
  createdDocument,
  draftErrors,
  editedDocument,
  fieldWarnings,
  newNodeDraft,
  nodeDraft,
} from "../../app/components/workspace/node-form";

const doc: FlowDocument = {
  format: "flowbraid",
  version: 1,
  nodes: [
    {
      id: "order",
      type: "app",
      name: "Order",
      platform: "spring",
      description: "  keeps spaces  ",
      tags: ["a"],
      owner: "team",
      position: { x: 0, y: 0 },
    },
    { id: "orders", type: "topic", name: "orders" },
    { id: "billing", type: "app", name: "Billing" },
  ],
  edges: [
    { id: "publish", from: "order", to: "orders", type: "publish" },
    { id: "subscribe", from: "orders", to: "billing", type: "subscribe" },
  ],
};

function nodeAt(document: FlowDocument, index: number): FlowNode {
  const node = document.nodes[index];
  if (!node) throw new Error(`No node at ${index}`);
  return node;
}

const order = nodeAt(doc, 0);
const orders = nodeAt(doc, 1);
const billing = nodeAt(doc, 2);

describe("nodeDraft", () => {
  it("shows the node's values, with defaults for what it leaves out", () => {
    expect(nodeDraft(order)).toEqual({
      id: "order",
      type: "app",
      name: "Order",
      platform: "spring",
      external: false,
      boundary: { kind: "none" },
      cluster: { kind: "none" },
      description: "  keeps spaces  ",
      tags: ["a"],
      notes: "",
      snippets: [],
      links: [],
      metadata: "",
    });
    expect(nodeDraft(billing)).toMatchObject({ platform: "", description: "", tags: [] });
  });

  it("shows notes, snippets, links and metadata as the extras form does", () => {
    const snippet = { title: "Send", code: "send()", author: "me" };
    const node: FlowNode = {
      id: "n",
      type: "app",
      name: "N",
      notes: "First\nSecond",
      snippets: [snippet],
      links: [{ url: "https://example.com" }],
      metadata: { team: "payments" },
    };
    expect(nodeDraft(node)).toMatchObject({
      notes: "First\nSecond",
      snippets: [{ key: 0, title: "Send", language: "", code: "send()", source: snippet }],
      links: [{ key: 0, title: "", url: "https://example.com" }],
      metadata: '{\n  "team": "payments"\n}',
    });
  });
});

describe("editedDocument", () => {
  it("returns the document itself for an untouched draft", () => {
    for (const node of doc.nodes) expect(editedDocument(doc, node, nodeDraft(node))).toBe(doc);
  });

  it("trims changed text and keeps untouched text exactly", () => {
    const edited = editedDocument(doc, order, { ...nodeDraft(order), name: "  Order Service  " });
    expect(nodeAt(edited, 0)).toMatchObject({
      name: "Order Service",
      description: "  keeps spaces  ",
    });
  });

  it("removes emptied optional fields and keeps unknown properties", () => {
    const edited = editedDocument(doc, order, {
      ...nodeDraft(order),
      platform: "  ",
      description: "",
      tags: [],
    });
    expect(nodeAt(edited, 0)).toEqual({
      id: "order",
      type: "app",
      name: "Order",
      owner: "team",
      position: { x: 0, y: 0 },
    });
  });

  it("removes external when it is unchecked", () => {
    const external = updateNode(doc, "billing", { external: true });
    const edited = editedDocument(external, nodeAt(external, 2), {
      ...nodeDraft(nodeAt(external, 2)),
      external: false,
    });
    expect(Object.keys(nodeAt(edited, 2))).not.toContain("external");
  });

  it("cleans the tags", () => {
    const edited = editedDocument(doc, order, { ...nodeDraft(order), tags: [" x ", "", "y"] });
    expect(nodeAt(edited, 0).tags).toEqual(["x", "y"]);
  });

  it("changes a channel's type", () => {
    const edited = editedDocument(doc, orders, { ...nodeDraft(orders), type: "queue" });
    expect(nodeAt(edited, 1).type).toBe("queue");
  });

  it("writes notes, snippets, links and metadata with the other fields in one edit", () => {
    const edited = editedDocument(doc, order, {
      ...nodeDraft(order),
      name: "Order Service",
      notes: " Retries keep the order id. ",
      snippets: [{ key: 0, title: "", language: "kotlin", code: "  send()\n" }],
      links: [{ key: 0, title: "Runbook", url: " https://example.com/runbook " }],
      metadata: '{ "team": "orders", "partitions": "3" }',
    });
    expect(nodeAt(edited, 0)).toEqual({
      id: "order",
      type: "app",
      name: "Order Service",
      platform: "spring",
      description: "  keeps spaces  ",
      tags: ["a"],
      owner: "team",
      position: { x: 0, y: 0 },
      notes: "Retries keep the order id.",
      snippets: [{ language: "kotlin", code: "  send()\n" }],
      links: [{ title: "Runbook", url: "https://example.com/runbook" }],
      metadata: { team: "orders", partitions: "3" },
    });
    expect(edited.nodes[1]).toBe(doc.nodes[1]);
  });

  it("removes notes, snippets, links and metadata emptied in the draft", () => {
    const full = updateNode(doc, "billing", {
      notes: "Note",
      snippets: [{ code: "x" }],
      links: [{ url: "https://example.com" }],
      metadata: { team: "billing" },
    });
    const node = nodeAt(full, 2);
    const edited = editedDocument(full, node, {
      ...nodeDraft(node),
      notes: "",
      snippets: [],
      links: [],
      metadata: " ",
    });
    expect(nodeAt(edited, 2)).toEqual({ id: "billing", type: "app", name: "Billing" });
  });

  it("renames the node with its edges in the same edit", () => {
    const edited = editedDocument(doc, order, {
      ...nodeDraft(order),
      id: " order-service ",
      name: "Order Service",
    });
    expect(nodeAt(edited, 0)).toMatchObject({ id: "order-service", name: "Order Service" });
    expect(edited.edges[0]).toMatchObject({ from: "order-service", to: "orders" });
    expect(validateDocument(edited).issues.filter((issue) => issue.severity === "error")).toEqual(
      [],
    );
  });

  it("keeps an untouched id exactly, spaces included", () => {
    const spaced = renameNode(doc, "order", " order ");
    const node = nodeAt(spaced, 0);
    expect(editedDocument(spaced, node, nodeDraft(node))).toBe(spaced);
    const edited = editedDocument(spaced, node, { ...nodeDraft(node), description: "changed" });
    expect(nodeAt(edited, 0)).toMatchObject({ id: " order ", description: "changed" });
    expect(edited.edges[0]).toMatchObject({ from: " order " });
  });
});

describe("createdDocument", () => {
  it("adds a node with the fields the form filled in and a whole position", () => {
    const created = createdDocument(
      doc,
      { ...newNodeDraft("topic", "payments"), name: " Payments ", platform: "kafka", tags: ["x"] },
      { x: 10.4, y: 20.6 },
    );
    expect(created.nodes.at(-1)).toEqual({
      id: "payments",
      type: "topic",
      name: "Payments",
      platform: "kafka",
      tags: ["x"],
      position: { x: 10, y: 21 },
    });
  });

  it("leaves out the fields left empty or at their defaults", () => {
    const created = createdDocument(
      doc,
      { ...newNodeDraft("app", "x"), name: "X" },
      { x: 0, y: 0 },
    );
    expect(created.nodes.at(-1)).toEqual({
      id: "x",
      type: "app",
      name: "X",
      position: { x: 0, y: 0 },
    });
  });

  it("writes external when it is checked", () => {
    const created = createdDocument(
      doc,
      { ...newNodeDraft("queue", "dlq"), name: "DLQ", external: true },
      { x: 0, y: 0 },
    );
    expect(created.nodes.at(-1)).toMatchObject({ external: true });
  });

  it("writes notes, snippets, links and metadata in the order the samples use", () => {
    const created = createdDocument(
      doc,
      {
        ...newNodeDraft("app", "ledger"),
        name: "Ledger",
        description: "Books",
        tags: ["finance"],
        notes: "Idempotent by event id.",
        snippets: [{ key: 0, title: "Book", language: "", code: "book()" }],
        links: [
          { key: 0, title: "", url: "https://example.com" },
          { key: 1, title: " ", url: "" },
        ],
        metadata: '{ "team": "finance" }',
      },
      { x: 0, y: 0 },
    );
    const node = created.nodes.at(-1);
    expect(node).toEqual({
      id: "ledger",
      type: "app",
      name: "Ledger",
      description: "Books",
      notes: "Idempotent by event id.",
      snippets: [{ title: "Book", code: "book()" }],
      links: [{ url: "https://example.com" }],
      tags: ["finance"],
      metadata: { team: "finance" },
      position: { x: 0, y: 0 },
    });
    expect(Object.keys(node ?? {})).toEqual([
      "id",
      "type",
      "name",
      "description",
      "notes",
      "snippets",
      "links",
      "tags",
      "metadata",
      "position",
    ]);
    expect(validateDocument(created)).toMatchObject({ valid: true });
  });

  it("leaves out notes, snippets, links and metadata left empty", () => {
    const created = createdDocument(
      doc,
      {
        ...newNodeDraft("app", "x"),
        name: "X",
        notes: "  ",
        snippets: [{ key: 0, title: "", language: "", code: "" }],
        metadata: "",
      },
      { x: 0, y: 0 },
    );
    expect(created.nodes.at(-1)).toEqual({
      id: "x",
      type: "app",
      name: "X",
      position: { x: 0, y: 0 },
    });
  });
});

describe("draftErrors", () => {
  it("finds nothing in a valid draft, the node's own id included", () => {
    expect(draftErrors(doc, nodeDraft(order), "order")).toEqual({});
  });

  it("blocks an empty or blank name and an empty id", () => {
    expect(draftErrors(doc, { ...nodeDraft(order), name: "   " }, "order")).toEqual({
      name: "empty",
    });
    expect(draftErrors(doc, { ...nodeDraft(order), id: " " }, "order")).toEqual({ id: "empty" });
  });

  it("blocks an id another node has", () => {
    expect(draftErrors(doc, { ...nodeDraft(order), id: " billing " }, "order")).toEqual({
      id: "taken",
    });
    expect(draftErrors(doc, newNodeDraft("app", "order"), undefined)).toEqual({
      name: "empty",
      id: "taken",
    });
  });

  it("checks the id as it would be saved, so an untouched one never blocks", () => {
    const twin = addNode(doc, { id: " order ", type: "app", name: "Spaced" });
    const spaced = nodeDraft(nodeAt(twin, 3));
    expect(draftErrors(twin, { ...spaced, name: "Renamed" }, " order ")).toEqual({});
    expect(draftErrors(twin, { ...spaced, id: " order" }, " order ")).toEqual({ id: "taken" });
  });
});

describe("fieldWarnings", () => {
  it("puts a warning beside the field its path points at, for the node at the index only", () => {
    const channel: FlowDocument = {
      ...updateNode(doc, "orders", { boundary: "ops" }),
      boundaries: [{ id: "ops", name: "Ops" }],
    };
    const { issues } = validateDocument(channel);
    expect(fieldWarnings(issues, 1).boundary?.map((issue) => issue.code)).toEqual([
      "channel-boundary",
    ]);
    expect(fieldWarnings(issues, 0)).toEqual({});
  });

  it("leaves errors out", () => {
    const dangling: FlowDocument = {
      ...doc,
      edges: [...doc.edges, { id: "dangling", from: "order", to: "missing", type: "publish" }],
    };
    expect(fieldWarnings(validateDocument(dangling).issues, 0)).toEqual({});
  });
});

describe("the boundary of a node", () => {
  /** `doc` with Order in boundary "sales" and an empty boundary "ops" after it. */
  const bounded: FlowDocument = {
    ...updateNode(doc, "order", { boundary: "sales" }),
    boundaries: [
      { id: "sales", name: "Sales", color: "purple" },
      { id: "ops", name: "Ops" },
    ],
  };
  const boundedOrder = nodeAt(bounded, 0);

  it("shows the boundary a node names, or none", () => {
    expect(nodeDraft(boundedOrder).boundary).toEqual({ kind: "id", id: "sales" });
    expect(nodeDraft(billing).boundary).toEqual({ kind: "none" });
  });

  it("moves a node to another boundary or out of its own, and leaves an untouched one", () => {
    const moved = editedDocument(bounded, boundedOrder, {
      ...nodeDraft(boundedOrder),
      boundary: { kind: "id", id: "ops" },
    });
    expect(moved.nodes[0]?.boundary).toBe("ops");
    expect(moved.boundaries).toBe(bounded.boundaries);
    const left = editedDocument(bounded, boundedOrder, {
      ...nodeDraft(boundedOrder),
      boundary: { kind: "none" },
    });
    expect(Object.keys(left.nodes[0] ?? {})).not.toContain("boundary");
    // A boundary left without members stays.
    expect(left.boundaries).toBe(bounded.boundaries);
    const channel = updateNode(bounded, "orders", { boundary: "ops" });
    const untouched = nodeDraft(nodeAt(channel, 1));
    expect(editedDocument(channel, nodeAt(channel, 1), untouched)).toBe(channel);
  });

  it("creates a new boundary with the node in one edit: after the others, in an unused color", () => {
    const edited = editedDocument(bounded, nodeAt(bounded, 2), {
      ...nodeDraft(billing),
      name: "Billing 2",
      boundary: { kind: "new", name: "  Finance Ops " },
    });
    expect(edited.boundaries).toEqual([
      ...(bounded.boundaries ?? []),
      { id: "finance-ops", name: "Finance Ops", color: "teal" },
    ]);
    expect(edited.nodes[2]).toEqual({
      id: "billing",
      type: "app",
      name: "Billing 2",
      boundary: "finance-ops",
    });
    expect(validateDocument(edited)).toMatchObject({ valid: true });
  });

  it("gives a new boundary an id no other boundary has", () => {
    const edited = editedDocument(bounded, nodeAt(bounded, 2), {
      ...nodeDraft(billing),
      boundary: { kind: "new", name: "Sales" },
    });
    expect(edited.boundaries?.at(-1)).toMatchObject({ id: "sales-2", name: "Sales" });
    expect(edited.nodes[2]?.boundary).toBe("sales-2");
  });

  it("writes a new node's boundary after external, creating a new one too", () => {
    const created = createdDocument(
      bounded,
      {
        ...newNodeDraft("app", "audit"),
        name: "Audit",
        external: true,
        description: "Logs",
        boundary: { kind: "id", id: "ops" },
      },
      { x: 0, y: 0 },
    );
    expect(Object.keys(created.nodes.at(-1) ?? {})).toEqual([
      "id",
      "type",
      "name",
      "external",
      "boundary",
      "description",
      "position",
    ]);
    const withNew = createdDocument(
      doc,
      { ...newNodeDraft("app", "audit"), name: "Audit", boundary: { kind: "new", name: "결제" } },
      { x: 0, y: 0 },
    );
    expect(withNew.boundaries).toEqual([{ id: "boundary", name: "결제", color: "teal" }]);
    expect(withNew.nodes.at(-1)?.boundary).toBe("boundary");
  });

  it("blocks a new boundary without a name", () => {
    const draft = nodeDraft(boundedOrder);
    expect(
      draftErrors(bounded, { ...draft, boundary: { kind: "new", name: " " } }, "order"),
    ).toEqual({
      boundary: "empty",
    });
    expect(
      draftErrors(bounded, { ...draft, boundary: { kind: "new", name: "X" } }, "order"),
    ).toEqual({});
  });

  it("puts the warning about a channel in a boundary beside the boundary", () => {
    const channel = updateNode(bounded, "orders", { boundary: "ops" });
    const { issues } = validateDocument(channel);
    expect(fieldWarnings(issues, 1).boundary?.map((issue) => issue.code)).toEqual([
      "channel-boundary",
    ]);
  });
});

describe("the cluster of a node", () => {
  /**
   * `doc` with Order in boundary "sales", the topic in cluster "kafka", and an empty cluster "sqs".
   */
  const clustered: FlowDocument = {
    ...updateNode(updateNode(doc, "order", { boundary: "sales" }), "orders", { cluster: "kafka" }),
    boundaries: [{ id: "sales", name: "Sales", color: "purple" }],
    clusters: [
      { id: "kafka", name: "kafka-prod", color: "teal" },
      { id: "sqs", name: "sqs-prod" },
    ],
  };
  const topic = nodeAt(clustered, 1);

  it("shows the cluster a node names, or none", () => {
    expect(nodeDraft(topic).cluster).toEqual({ kind: "id", id: "kafka" });
    expect(nodeDraft(nodeAt(clustered, 0)).cluster).toEqual({ kind: "none" });
  });

  it("moves a channel to another cluster or out of its own, and leaves an untouched one", () => {
    const moved = editedDocument(clustered, topic, {
      ...nodeDraft(topic),
      cluster: { kind: "id", id: "sqs" },
    });
    expect(moved.nodes[1]?.cluster).toBe("sqs");
    expect(moved.clusters).toBe(clustered.clusters);
    const left = editedDocument(clustered, topic, {
      ...nodeDraft(topic),
      cluster: { kind: "none" },
    });
    expect(Object.keys(left.nodes[1] ?? {})).not.toContain("cluster");
    expect(left.clusters).toBe(clustered.clusters);
    const app = updateNode(clustered, "billing", { cluster: "sqs" });
    const untouched = nodeDraft(nodeAt(app, 2));
    expect(editedDocument(app, nodeAt(app, 2), untouched)).toBe(app);
  });

  it("creates a new cluster with the channel in one edit, in a color no boundary or cluster has", () => {
    const edited = editedDocument(clustered, topic, {
      ...nodeDraft(topic),
      cluster: { kind: "new", name: " Kafka DR " },
    });
    // Purple and teal are named; the cluster without a color is drawn purple by its place.
    expect(edited.clusters).toEqual([
      ...(clustered.clusters ?? []),
      { id: "kafka-dr", name: "Kafka DR", color: "olive" },
    ]);
    expect(edited.nodes[1]?.cluster).toBe("kafka-dr");
    expect(edited.boundaries).toBe(clustered.boundaries);
    expect(validateDocument(edited).issues).toEqual([]);
  });

  it("writes a new channel's cluster after external, creating a new one too", () => {
    const created = createdDocument(
      clustered,
      {
        ...newNodeDraft("queue", "audit"),
        name: "audit",
        external: true,
        description: "Logs",
        cluster: { kind: "id", id: "sqs" },
      },
      { x: 0, y: 0 },
    );
    expect(Object.keys(created.nodes.at(-1) ?? {})).toEqual([
      "id",
      "type",
      "name",
      "external",
      "cluster",
      "description",
      "position",
    ]);
    const withNew = createdDocument(
      doc,
      {
        ...newNodeDraft("topic", "audit"),
        name: "audit",
        cluster: { kind: "new", name: "카프카" },
      },
      { x: 0, y: 0 },
    );
    expect(withNew.clusters).toEqual([{ id: "cluster", name: "카프카", color: "teal" }]);
    expect(withNew.nodes.at(-1)?.cluster).toBe("cluster");
  });

  it("blocks a new cluster without a name", () => {
    const draft = nodeDraft(topic);
    expect(
      draftErrors(clustered, { ...draft, cluster: { kind: "new", name: " " } }, "orders"),
    ).toEqual({ cluster: "empty" });
    expect(
      draftErrors(clustered, { ...draft, cluster: { kind: "new", name: "X" } }, "orders"),
    ).toEqual({});
  });

  it("puts the warning about an application in a cluster beside the cluster", () => {
    const app = updateNode(clustered, "billing", { cluster: "sqs" });
    const { issues } = validateDocument(app);
    expect(fieldWarnings(issues, 2).cluster?.map((issue) => issue.code)).toEqual([
      "non-channel-cluster",
    ]);
  });
});
