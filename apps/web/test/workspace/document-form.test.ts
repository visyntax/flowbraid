import {
  compareDocuments,
  type FlowDocument,
  updateDocumentInfo,
  validateDocument,
} from "flowbraid";
import { describe, expect, it } from "vitest";
import {
  copiedDocument,
  copyDraft,
  documentChanges,
  documentDraft,
  newDocument,
  newDocumentDraft,
} from "../../app/components/workspace/document-form";
import { newLinkDraft } from "../../app/components/workspace/extras-form";
import { commerceExample, commercePlanExample } from "../../app/samples/commerce";
import { inventoryExample } from "../../app/samples/inventory";
import { settlementExample } from "../../app/samples/settlement";
import { trackingExample } from "../../app/samples/tracking";

describe("documentDraft", () => {
  it("shows the document's own fields, empty when the document has none", () => {
    expect(documentDraft(settlementExample)).toEqual({
      name: "Payment Settlement Flow",
      description: settlementExample.description,
      environment: "production",
      asOf: "2026-09-10",
      planned: false,
      notes: settlementExample.notes,
      links: (settlementExample.links ?? []).map((link, key) => ({
        key,
        title: link.title ?? "",
        url: link.url,
        source: link,
      })),
      metadata: JSON.stringify(settlementExample.metadata, null, 2),
    });
    expect(documentDraft(newDocument(newDocumentDraft()))).toEqual(newDocumentDraft());
  });

  it("shows a planned document as planned", () => {
    expect(documentDraft(commercePlanExample).planned).toBe(true);
    expect(documentDraft({ ...commerceExample, status: "applied" }).planned).toBe(false);
  });
});

describe("documentChanges", () => {
  it("changes nothing for an untouched draft", () => {
    for (const example of [
      commerceExample,
      commercePlanExample,
      inventoryExample,
      settlementExample,
      trackingExample,
    ]) {
      expect(documentChanges(example, documentDraft(example))).toEqual({});
    }
  });

  it("writes a plan's status where the format lists it, and removes it when unmarked", () => {
    const changes = documentChanges(commerceExample, {
      ...documentDraft(commerceExample),
      planned: true,
    });
    expect(changes).toEqual({ status: "planned" });
    expect(Object.keys(updateDocumentInfo(commerceExample, changes))).toEqual([
      "format",
      "version",
      "name",
      "description",
      "environment",
      "asOf",
      "status",
      "notes",
      "nodes",
      "edges",
    ]);
    const unmarked = documentChanges(commercePlanExample, {
      ...documentDraft(commercePlanExample),
      planned: false,
    });
    expect(unmarked).toEqual({ status: undefined });
    expect(Object.keys(updateDocumentInfo(commercePlanExample, unmarked))).not.toContain("status");
  });

  it("keeps an applied status the form left alone", () => {
    const applied: FlowDocument = { ...commerceExample, status: "applied" };
    expect(documentChanges(applied, { ...documentDraft(applied), name: "Orders" })).toEqual({
      name: "Orders",
    });
  });

  it("reads only the document's notes and links, not a top-level snippets the format lacks", () => {
    const odd: FlowDocument = { ...settlementExample, snippets: "memo" };
    expect(documentDraft(odd)).toEqual(documentDraft(settlementExample));
    expect(documentChanges(odd, documentDraft(odd))).toEqual({});
    const renamed = updateDocumentInfo(
      odd,
      documentChanges(odd, { ...documentDraft(odd), name: "Settlement" }),
    );
    expect(renamed.snippets).toBe("memo");
  });

  it("trims a changed environment and point in time, and removes an emptied one", () => {
    const changes = documentChanges(settlementExample, {
      ...documentDraft(settlementExample),
      environment: " staging ",
      asOf: " ",
    });
    expect(changes).toEqual({ environment: "staging", asOf: undefined });
    expect(Object.keys(changes)).toEqual(["environment", "asOf"]);
    const edited = updateDocumentInfo(settlementExample, changes);
    expect(edited.environment).toBe("staging");
    expect(Object.keys(edited)).not.toContain("asOf");
  });

  it("writes the notes and links as an element's, keeping untouched links the same objects", () => {
    const draft = documentDraft(settlementExample);
    const added = {
      ...newLinkDraft(draft.links),
      title: "Dashboard",
      url: " https://example.com/dashboard ",
    };
    const changes = documentChanges(settlementExample, {
      ...draft,
      notes: " Covers the settlement only. ",
      links: [...draft.links, added],
    });
    expect(changes.notes).toBe("Covers the settlement only.");
    expect(changes.links?.[0]).toBe(settlementExample.links?.[0]);
    expect(changes.links?.[2]).toEqual({
      title: "Dashboard",
      url: "https://example.com/dashboard",
    });
    const emptied = documentChanges(settlementExample, { ...draft, notes: "", links: [] });
    expect(emptied).toEqual({ notes: undefined, links: undefined });
    expect(Object.keys(updateDocumentInfo(settlementExample, emptied))).not.toContain("links");
  });

  it("trims a changed name and removes an emptied description", () => {
    const changes = documentChanges(commerceExample, {
      ...documentDraft(commerceExample),
      name: "  Orders  ",
      description: " ",
    });
    expect(changes).toEqual({ name: "Orders", description: undefined });
    const edited = updateDocumentInfo(commerceExample, changes);
    expect(edited.name).toBe("Orders");
    expect(Object.keys(edited)).not.toContain("description");
    expect(edited.notes).toBe(commerceExample.notes);
  });

  it("keeps untouched text exactly", () => {
    const spaced = updateDocumentInfo(commerceExample, { description: "  spaced  " });
    expect(documentChanges(spaced, { ...documentDraft(spaced), name: "Orders" })).toEqual({
      name: "Orders",
    });
  });

  it("writes changed metadata, lists as lists, and keeps the rest of the document", () => {
    const draft = documentDraft(settlementExample);
    const changes = documentChanges(settlementExample, {
      ...draft,
      metadata: JSON.stringify({ ...settlementExample.metadata, owner: "finance" }, null, 2),
    });
    expect(changes.metadata).toEqual({ ...settlementExample.metadata, owner: "finance" });
    expect(changes.metadata?.checklist).toEqual(settlementExample.metadata?.checklist);
    const edited = updateDocumentInfo(settlementExample, changes);
    expect(edited.nodes).toBe(settlementExample.nodes);
    expect(edited.name).toBe(settlementExample.name);
  });

  it("keeps the metadata object for the same value laid out otherwise, and removes emptied metadata", () => {
    const draft = documentDraft(settlementExample);
    const relaid = JSON.stringify(settlementExample.metadata);
    expect(documentChanges(settlementExample, { ...draft, metadata: relaid })).toEqual({});
    const emptied = documentChanges(settlementExample, { ...draft, metadata: "  " });
    expect(emptied).toEqual({ metadata: undefined });
    expect(Object.keys(updateDocumentInfo(settlementExample, emptied))).not.toContain("metadata");
  });
});

describe("newDocument", () => {
  it("makes a valid empty document with the draft's name and description", () => {
    const doc = newDocument({
      ...newDocumentDraft(),
      name: " Payments ",
      description: "Card payments",
    });
    expect(doc).toEqual({
      format: "flowbraid",
      version: 1,
      name: "Payments",
      description: "Card payments",
      nodes: [],
      edges: [],
    });
    expect(validateDocument(doc)).toMatchObject({ valid: true, issues: [] });
  });

  it("leaves out the fields left empty", () => {
    const blank = { ...newLinkDraft([]), title: " ", url: " " };
    expect(
      newDocument({
        ...newDocumentDraft(),
        name: " ",
        environment: " ",
        notes: "\n",
        links: [blank],
        metadata: " ",
      }),
    ).toEqual({ format: "flowbraid", version: 1, nodes: [], edges: [] });
  });

  it("writes the fields the draft fills in, in the format's order", () => {
    const doc = newDocument({
      ...newDocumentDraft(),
      name: "Payments",
      environment: "staging",
      asOf: " v4.2 ",
      planned: true,
      notes: "Card payments only.",
      links: [{ ...newLinkDraft([]), url: "https://example.com/design" }],
      metadata: '{ "team": "payments", "checklist": ["Who owns it?"] }',
    });
    expect(doc).toMatchObject({
      asOf: "v4.2",
      status: "planned",
      links: [{ url: "https://example.com/design" }],
      metadata: { team: "payments", checklist: ["Who owns it?"] },
    });
    expect(Object.keys(doc)).toEqual([
      "format",
      "version",
      "name",
      "environment",
      "asOf",
      "status",
      "notes",
      "links",
      "metadata",
      "nodes",
      "edges",
    ]);
    expect(validateDocument(doc)).toMatchObject({ valid: true, issues: [] });
  });
});

describe("copying a document", () => {
  it("starts from the source's own fields under the name given", () => {
    expect(copyDraft(commercePlanExample, "Commerce Event Flow v2 copy")).toEqual({
      ...documentDraft(commercePlanExample),
      name: "Commerce Event Flow v2 copy",
    });
  });

  it("keeps the graph, the positions and the properties the format does not know", () => {
    const source: FlowDocument = { ...settlementExample, owner: "finance" };
    const copy = copiedDocument(source, {
      ...copyDraft(source, "Settlement plan"),
      asOf: "2026-12",
      planned: true,
    });
    expect(copy).toMatchObject({
      name: "Settlement plan",
      asOf: "2026-12",
      status: "planned",
      owner: "finance",
    });
    expect(Object.keys(copy)).toEqual([
      ...Object.keys(source).slice(0, 6),
      "status",
      ...Object.keys(source).slice(6),
    ]);
    const { document, ...elements } = compareDocuments(source, copy);
    expect(elements).toEqual({ nodes: [], edges: [], boundaries: [], clusters: [] });
    expect(document.map(({ property }) => property)).toEqual(["name", "asOf", "status"]);
    expect(copy.nodes.map((node) => node.position)).toEqual(
      source.nodes.map((node) => node.position),
    );
    expect(source.name).toBe("Payment Settlement Flow");
  });
});
