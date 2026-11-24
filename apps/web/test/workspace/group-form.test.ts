import { type FlowDocument, type FlowGroup, validateDocument } from "flowbraid";
import { describe, expect, it } from "vitest";
import {
  editedGroupDocument,
  groupDraft,
  groupDraftErrors,
  groupFieldWarnings,
} from "../../app/components/workspace/group-form";

const doc: FlowDocument = {
  format: "flowbraid",
  version: 1,
  nodes: [
    { id: "checkout", type: "app", name: "Checkout", boundary: "payments" },
    { id: "orders", type: "topic", name: "orders", cluster: "kafka" },
    { id: "fraud", type: "app", name: "Fraud", boundary: "payments" },
  ],
  edges: [],
  boundaries: [
    {
      id: "payments",
      name: "Payments",
      description: "  keeps spaces  ",
      tags: ["core"],
      metadata: { team: "payments", seats: "4" },
      color: "teal",
      owner: "platform",
    },
    { id: "ops", name: "Ops", color: "rainbow" },
  ],
  clusters: [
    { id: "kafka", name: "kafka-prod", color: "olive" },
    { id: "payments", name: "Payments queues", color: "amber" },
  ],
};

function groupAt(list: readonly FlowGroup[] | undefined, index: number): FlowGroup {
  const group = list?.[index];
  if (!group) throw new Error(`No group at ${index}`);
  return group;
}

const payments = groupAt(doc.boundaries, 0);
const ops = groupAt(doc.boundaries, 1);
const kafka = groupAt(doc.clusters, 0);

describe("groupDraft", () => {
  it("shows the group's values, with empty ones for what it leaves out", () => {
    expect(groupDraft(payments)).toEqual({
      id: "payments",
      name: "Payments",
      color: "teal",
      description: "  keeps spaces  ",
      tags: ["core"],
      metadata: '{\n  "team": "payments",\n  "seats": "4"\n}',
    });
    expect(groupDraft({ id: "x", name: "X" })).toEqual({
      id: "x",
      name: "X",
      color: "",
      description: "",
      tags: [],
      metadata: "",
    });
  });
});

describe("editedGroupDocument", () => {
  it("returns the document itself for an untouched draft", () => {
    expect(editedGroupDocument(doc, "boundary", payments, groupDraft(payments))).toBe(doc);
    expect(editedGroupDocument(doc, "cluster", kafka, groupDraft(kafka))).toBe(doc);
  });

  it("trims changed text, keeps untouched text exactly and keeps unknown properties", () => {
    const edited = editedGroupDocument(doc, "boundary", payments, {
      ...groupDraft(payments),
      name: "  Pay  ",
    });
    expect(edited.boundaries?.[0]).toEqual({ ...payments, name: "Pay" });
    expect(edited.boundaries?.[1]).toBe(ops);
    expect(edited.clusters).toBe(doc.clusters);
    expect(edited.nodes).toBe(doc.nodes);
  });

  it("removes emptied optional fields and cleans the tags", () => {
    const edited = editedGroupDocument(doc, "boundary", payments, {
      ...groupDraft(payments),
      description: " ",
      tags: [" core ", "", "money"],
      metadata: "",
    });
    expect(edited.boundaries?.[0]).toEqual({
      id: "payments",
      name: "Payments",
      tags: ["core", "money"],
      color: "teal",
      owner: "platform",
    });
  });

  it("sets a palette color, and writes the metadata as written, lists as lists", () => {
    const edited = editedGroupDocument(doc, "boundary", ops, {
      ...groupDraft(ops),
      color: "slate",
      metadata: '{ "seats": "2", "owners": ["finance", "risk"] }',
    });
    expect(edited.boundaries?.[1]).toEqual({
      id: "ops",
      name: "Ops",
      color: "slate",
      metadata: { seats: "2", owners: ["finance", "risk"] },
    });
  });

  it("renames the group with the nodes in it in the same edit, its kind only", () => {
    const edited = editedGroupDocument(doc, "boundary", payments, {
      ...groupDraft(payments),
      id: " pay ",
    });
    expect(edited.boundaries?.[0]?.id).toBe("pay");
    expect(edited.nodes.map((node) => node.boundary)).toEqual(["pay", undefined, "pay"]);
    expect(edited.clusters?.[1]?.id).toBe("payments");
    const cluster = editedGroupDocument(doc, "cluster", kafka, { ...groupDraft(kafka), id: "k" });
    expect(cluster.nodes.map((node) => node.cluster)).toEqual([undefined, "k", undefined]);
    expect(validateDocument(cluster).issues.map((issue) => issue.code)).toEqual([
      "unknown-color",
      "unknown-color",
    ]);
  });
});

describe("groupDraftErrors", () => {
  it("finds nothing in a valid draft, the group's own id included", () => {
    expect(groupDraftErrors(doc, "boundary", groupDraft(payments), "payments")).toEqual({});
    expect(groupDraftErrors(doc, "cluster", groupDraft(kafka), "kafka")).toEqual({});
  });

  it("blocks an empty name, an empty id, an id another group of the kind has and metadata it cannot save", () => {
    const draft = groupDraft(payments);
    expect(groupDraftErrors(doc, "boundary", { ...draft, name: " " }, "payments")).toEqual({
      name: "empty",
    });
    expect(groupDraftErrors(doc, "boundary", { ...draft, id: "  " }, "payments")).toEqual({
      id: "empty",
    });
    expect(groupDraftErrors(doc, "boundary", { ...draft, id: "ops " }, "payments")).toEqual({
      id: "taken",
    });
    expect(groupDraftErrors(doc, "boundary", { ...draft, metadata: "[1]" }, "payments")).toEqual({
      metadata: "not-object",
    });
    expect(
      groupDraftErrors(doc, "boundary", { ...draft, metadata: '{ "seats": 4 }' }, "payments"),
    ).toEqual({ metadata: "not-text" });
    const cluster = groupDraft(kafka);
    expect(groupDraftErrors(doc, "cluster", { ...cluster, id: "payments" }, "kafka")).toEqual({
      id: "taken",
    });
  });

  it("takes an id a node or a group of the other kind has", () => {
    const draft = groupDraft(payments);
    expect(groupDraftErrors(doc, "boundary", { ...draft, id: "checkout" }, "payments")).toEqual({});
    expect(groupDraftErrors(doc, "boundary", { ...draft, id: "kafka" }, "payments")).toEqual({});
  });
});

describe("groupFieldWarnings", () => {
  it("puts a color outside the palette beside the color, for the group's own kind", () => {
    const { issues } = validateDocument(doc);
    expect(groupFieldWarnings(issues, "boundary", 1).color?.map((issue) => issue.code)).toEqual([
      "unknown-color",
    ]);
    expect(groupFieldWarnings(issues, "boundary", 0)).toEqual({});
    expect(groupFieldWarnings(issues, "cluster", 1).color?.map((issue) => issue.path)).toEqual([
      ["clusters", 1, "color"],
    ]);
    const fixed = editedGroupDocument(doc, "boundary", ops, { ...groupDraft(ops), color: "green" });
    expect(groupFieldWarnings(validateDocument(fixed).issues, "boundary", 1)).toEqual({});
  });
});
