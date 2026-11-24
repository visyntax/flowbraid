import {
  type FlowDocument,
  type FlowEdge,
  renameEdge,
  updateEdge,
  validateDocument,
} from "flowbraid";
import { describe, expect, it } from "vitest";
import {
  edgeDraft,
  edgeDraftErrors,
  edgeFieldWarnings,
  editedEdgeDocument,
  removedEvents,
} from "../../app/components/workspace/edge-form";

const doc: FlowDocument = {
  format: "flowbraid",
  version: 1,
  nodes: [
    { id: "order", type: "app", name: "Order" },
    { id: "orders", type: "topic", name: "orders" },
    { id: "billing", type: "app", name: "Billing" },
  ],
  edges: [
    {
      id: "publish",
      from: "order",
      to: "orders",
      type: "publish",
      label: "  keeps spaces  ",
      events: ["OrderCreated", "OrderCancelled"],
      tags: ["a"],
      owner: "team",
    },
    { id: "subscribe", from: "orders", to: "billing", type: "subscribe" },
    { id: "depends", from: "billing", to: "order", type: "influence", events: ["Odd"] },
  ],
};

function edgeAt(document: FlowDocument, index: number): FlowEdge {
  const edge = document.edges[index];
  if (!edge) throw new Error(`No edge at ${index}`);
  return edge;
}

const publish = edgeAt(doc, 0);
const subscribe = edgeAt(doc, 1);
const depends = edgeAt(doc, 2);

describe("edgeDraft", () => {
  it("shows the edge's values, with defaults for what it leaves out", () => {
    expect(edgeDraft(publish)).toEqual({
      id: "publish",
      type: "publish",
      label: "  keeps spaces  ",
      description: "",
      events: ["OrderCreated", "OrderCancelled"],
      tags: ["a"],
      notes: "",
      snippets: [],
      links: [],
      metadata: "",
    });
    expect(edgeDraft(subscribe)).toMatchObject({ label: "", events: [], tags: [] });
  });
});

describe("editedEdgeDocument", () => {
  it("returns the document itself for an untouched draft", () => {
    for (const edge of doc.edges) expect(editedEdgeDocument(doc, edge, edgeDraft(edge))).toBe(doc);
  });

  it("writes notes, snippets, links and metadata and leaves the ends and events", () => {
    const described = updateEdge(doc, "subscribe", {
      metadata: { eventTypes: ["OrderCreated"], fifo: "true" },
    });
    const edge = edgeAt(described, 1);
    const draft = edgeDraft(edge);
    const edited = editedEdgeDocument(described, edge, {
      ...draft,
      notes: "Only new orders.",
      metadata: draft.metadata.replace('"OrderCreated"', '"OrderCreated", "OrderCancelled"'),
    });
    expect(edgeAt(edited, 1)).toEqual({
      id: "subscribe",
      from: "orders",
      to: "billing",
      type: "subscribe",
      metadata: { eventTypes: ["OrderCreated", "OrderCancelled"], fifo: "true" },
      notes: "Only new orders.",
    });
    expect(edited.edges[0]).toBe(described.edges[0]);
  });

  it("trims changed text and keeps untouched text exactly", () => {
    const edited = editedEdgeDocument(doc, publish, {
      ...edgeDraft(publish),
      description: "  Orders as they are placed  ",
    });
    expect(edgeAt(edited, 0)).toMatchObject({
      label: "  keeps spaces  ",
      description: "Orders as they are placed",
    });
  });

  it("removes emptied optional fields and keeps the ends and unknown properties", () => {
    const edited = editedEdgeDocument(doc, publish, {
      ...edgeDraft(publish),
      label: " ",
      events: [],
      tags: [],
    });
    expect(edgeAt(edited, 0)).toEqual({
      id: "publish",
      from: "order",
      to: "orders",
      type: "publish",
      owner: "team",
    });
  });

  it("cleans the events and never leaves an empty list", () => {
    const cleaned = editedEdgeDocument(doc, subscribe, {
      ...edgeDraft(subscribe),
      events: [" OrderCreated ", "", "OrderCancelled"],
    });
    expect(edgeAt(cleaned, 1).events).toEqual(["OrderCreated", "OrderCancelled"]);
    const blank = editedEdgeDocument(doc, subscribe, { ...edgeDraft(subscribe), events: [" "] });
    expect(blank).toBe(doc);
    expect(validateDocument(cleaned).issues.filter((issue) => issue.severity === "error")).toEqual(
      [],
    );
  });

  it("removes the events of a message edge switched to request or influence", () => {
    for (const type of ["request", "influence"] as const) {
      const edited = editedEdgeDocument(doc, publish, { ...edgeDraft(publish), type });
      expect(edgeAt(edited, 0).type).toBe(type);
      expect(Object.keys(edgeAt(edited, 0))).not.toContain("events");
      const warnings = edgeFieldWarnings(validateDocument(edited).issues, 0);
      expect(warnings.type?.map((issue) => issue.code) ?? []).not.toContain("non-message-events");
    }
  });

  it("keeps the events when the type goes back before saving", () => {
    const draft = { ...edgeDraft(publish), type: "influence" as const };
    expect(editedEdgeDocument(doc, publish, { ...draft, type: "publish" })).toBe(doc);
  });

  it("leaves the events an influence edge already has until its type changes", () => {
    const edited = editedEdgeDocument(doc, depends, {
      ...edgeDraft(depends),
      label: "Reads orders",
    });
    expect(edgeAt(edited, 2)).toMatchObject({ label: "Reads orders", events: ["Odd"] });
    const request = editedEdgeDocument(doc, depends, { ...edgeDraft(depends), type: "request" });
    expect(edgeAt(request, 2)).toMatchObject({ type: "request", events: ["Odd"] });
  });

  it("keeps those events when such an edge becomes a message edge", () => {
    const fromChannel: FlowDocument = { ...doc, edges: [{ ...depends, from: "orders" }] };
    const edge = edgeAt(fromChannel, 0);
    const edited = editedEdgeDocument(fromChannel, edge, { ...edgeDraft(edge), type: "subscribe" });
    expect(edgeAt(edited, 0)).toMatchObject({ type: "subscribe", events: ["Odd"] });
  });

  it("renames the edge and leaves the nodes alone", () => {
    const edited = editedEdgeDocument(doc, publish, { ...edgeDraft(publish), id: " order-out " });
    expect(edgeAt(edited, 0).id).toBe("order-out");
    expect(edited.nodes).toBe(doc.nodes);
  });

  it("keeps an untouched id exactly, spaces included", () => {
    const spaced = renameEdge(doc, "publish", " publish ");
    const edge = edgeAt(spaced, 0);
    expect(editedEdgeDocument(spaced, edge, edgeDraft(edge))).toBe(spaced);
    const edited = editedEdgeDocument(spaced, edge, { ...edgeDraft(edge), label: "changed" });
    expect(edgeAt(edited, 0)).toMatchObject({ id: " publish ", label: "changed" });
  });
});

describe("removedEvents", () => {
  it("counts the events saving removes from a message edge switched to request or influence", () => {
    expect(removedEvents(publish, { ...edgeDraft(publish), type: "request" })).toBe(2);
    expect(removedEvents(publish, { ...edgeDraft(publish), type: "influence" })).toBe(2);
  });

  it("counts nothing otherwise", () => {
    expect(removedEvents(publish, edgeDraft(publish))).toBe(0);
    expect(removedEvents(subscribe, { ...edgeDraft(subscribe), type: "influence" })).toBe(0);
    expect(removedEvents(depends, { ...edgeDraft(depends), label: "x" })).toBe(0);
    expect(removedEvents(depends, { ...edgeDraft(depends), type: "request" })).toBe(0);
  });
});

describe("edgeDraftErrors", () => {
  it("finds nothing in a valid draft, the edge's own id included", () => {
    expect(edgeDraftErrors(doc, edgeDraft(publish), "publish")).toEqual({});
  });

  it("blocks an empty id and one another edge has", () => {
    expect(edgeDraftErrors(doc, { ...edgeDraft(publish), id: "  " }, "publish")).toEqual({
      id: "empty",
    });
    expect(edgeDraftErrors(doc, { ...edgeDraft(publish), id: " subscribe " }, "publish")).toEqual({
      id: "taken",
    });
  });

  it("takes an id a node has", () => {
    expect(edgeDraftErrors(doc, { ...edgeDraft(publish), id: "order" }, "publish")).toEqual({});
  });

  it("checks the id as it would be saved, so an untouched one never blocks", () => {
    const twin = renameEdge(doc, "depends", " publish ");
    const spaced = edgeDraft(edgeAt(twin, 2));
    expect(edgeDraftErrors(twin, { ...spaced, label: "x" }, " publish ")).toEqual({});
    expect(edgeDraftErrors(twin, { ...spaced, id: "publish " }, " publish ")).toEqual({
      id: "taken",
    });
  });
});

describe("edgeFieldWarnings", () => {
  const codes = (issues: readonly { code: string }[] | undefined) =>
    issues?.map((issue) => issue.code);

  it("puts events on an influence edge beside the type, which hides them", () => {
    const { issues } = validateDocument(doc);
    expect(codes(edgeFieldWarnings(issues, 2).type)).toEqual(["non-message-events"]);
    expect(edgeFieldWarnings(issues, 0)).toEqual({});
  });

  it("puts an endpoint pattern beside the type", () => {
    const reversed = updateEdge(doc, "publish", { type: "subscribe" });
    const { issues } = validateDocument(reversed);
    expect(codes(edgeFieldWarnings(issues, 0).type)).toEqual(["endpoint-pattern"]);
  });

  it("leaves errors out", () => {
    const dangling: FlowDocument = {
      ...doc,
      edges: [...doc.edges, { id: "dangling", from: "order", to: "missing", type: "publish" }],
    };
    expect(edgeFieldWarnings(validateDocument(dangling).issues, 3)).toEqual({});
  });
});
