import { updateDocumentInfo, updateEdge, updateNode, validateDocument } from "flowbraid";
import { describe, expect, it } from "vitest";
import {
  type Extras,
  type ExtrasDraft,
  type ExtrasFieldsDraft,
  extrasChanges,
  extrasDraft,
  extrasErrors,
  extrasSummary,
  metadataDraft,
  metadataError,
  newLinkDraft,
  newSnippetDraft,
  opensAsLink,
  savedMetadata,
} from "../../app/components/workspace/extras-form";
import { settlementExample } from "../../app/samples/settlement";

const element: Extras = {
  notes: "  keeps spaces  ",
  snippets: [
    { title: "Publish", language: "kotlin", code: "  outbox.enqueue()\n", author: "me" },
    { code: "SELECT 1" },
  ],
  links: [
    { title: "Repository", url: "https://example.com/repo", checked: true },
    { url: "example.com/docs" },
  ],
  metadata: {
    partitions: "24",
    fifo: "true",
    consumers: ["ledger", "fraud"],
    retention: "7d",
  },
};

function edit(draft: ExtrasDraft, changes: Partial<ExtrasDraft>): ExtrasDraft {
  return { ...draft, ...changes };
}

describe("extrasDraft", () => {
  it("shows the properties, with each item made from its own object", () => {
    const draft = extrasDraft(element);
    expect(draft.notes).toBe("  keeps spaces  ");
    expect(draft.snippets).toEqual([
      {
        key: 0,
        title: "Publish",
        language: "kotlin",
        code: "  outbox.enqueue()\n",
        source: element.snippets?.[0],
      },
      { key: 1, title: "", language: "", code: "SELECT 1", source: element.snippets?.[1] },
    ]);
    expect(draft.links).toEqual([
      { key: 0, title: "Repository", url: "https://example.com/repo", source: element.links?.[0] },
      { key: 1, title: "", url: "example.com/docs", source: element.links?.[1] },
    ]);
  });

  it("shows the metadata as JSON indented by two spaces", () => {
    expect(extrasDraft(element).metadata).toBe(JSON.stringify(element.metadata, null, 2));
    expect(metadataDraft({ team: "payments" })).toBe('{\n  "team": "payments"\n}');
  });

  it("shows empty fields for what the element leaves out", () => {
    expect(extrasDraft({})).toEqual({ notes: "", snippets: [], links: [], metadata: "" });
  });
});

describe("newSnippetDraft and newLinkDraft", () => {
  it("make empty items with a key no other item has", () => {
    const draft = extrasDraft(element);
    expect(newSnippetDraft(draft.snippets)).toEqual({ key: 2, title: "", language: "", code: "" });
    expect(newSnippetDraft([])).toMatchObject({ key: 0 });
    // After the first of two links is removed, the new one must not take the remaining key.
    expect(newLinkDraft(draft.links.slice(1))).toEqual({ key: 2, title: "", url: "" });
  });
});

describe("extrasChanges", () => {
  it("changes nothing for an untouched draft", () => {
    expect(extrasChanges(element, extrasDraft(element))).toEqual({});
    expect(extrasChanges({}, extrasDraft({}))).toEqual({});
    for (const node of settlementExample.nodes) {
      expect(extrasChanges(node, extrasDraft(node))).toEqual({});
    }
    for (const edge of settlementExample.edges) {
      expect(extrasChanges(edge, extrasDraft(edge))).toEqual({});
    }
  });

  it("leaves the document itself when an untouched draft is applied", () => {
    for (const node of settlementExample.nodes) {
      const changes = extrasChanges(node, extrasDraft(node));
      expect(updateNode(settlementExample, node.id, changes)).toBe(settlementExample);
    }
  });

  it("trims changed notes and removes emptied ones", () => {
    const draft = extrasDraft(element);
    expect(extrasChanges(element, edit(draft, { notes: "  Line one\n\nLine two\n" }))).toEqual({
      notes: "Line one\n\nLine two",
    });
    const emptied = extrasChanges(element, edit(draft, { notes: " \n " }));
    expect(emptied).toEqual({ notes: undefined });
    expect("notes" in emptied).toBe(true);
  });

  it("writes only the changed texts over a snippet, keeping unknown properties and order", () => {
    const draft = extrasDraft(element);
    const [first, second] = draft.snippets;
    if (!first || !second) throw new Error("Two snippets expected");
    const changes = extrasChanges(
      element,
      edit(draft, { snippets: [{ ...first, title: "  Enqueue  " }, second] }),
    );
    const saved = changes.snippets?.[0];
    expect(saved).toEqual({
      title: "Enqueue",
      language: "kotlin",
      code: "  outbox.enqueue()\n",
      author: "me",
    });
    expect(Object.keys(saved ?? {})).toEqual(["title", "language", "code", "author"]);
    // The untouched snippet stays the same object.
    expect(changes.snippets?.[1]).toBe(element.snippets?.[1]);
  });

  it("keeps the spaces of changed code and removes an emptied title", () => {
    const draft = extrasDraft(element);
    const [first, second] = draft.snippets;
    if (!first || !second) throw new Error("Two snippets expected");
    const code = "\n    indented()\n\n";
    const changes = extrasChanges(
      element,
      edit(draft, { snippets: [{ ...first, title: " ", code }, second] }),
    );
    expect(changes.snippets?.[0]).toEqual({ language: "kotlin", code, author: "me" });
  });

  it("writes a new item with only what was filled in, in the format's order", () => {
    const draft = extrasDraft({});
    const snippet = { ...newSnippetDraft([]), language: " sql ", code: "SELECT 1\n" };
    const link = { ...newLinkDraft([]), url: "  https://example.com  " };
    const changes = extrasChanges({}, edit(draft, { snippets: [snippet], links: [link] }));
    expect(changes).toEqual({
      snippets: [{ language: "sql", code: "SELECT 1\n" }],
      links: [{ url: "https://example.com" }],
    });
    const titled = { ...newSnippetDraft([]), code: "x", language: "sql", title: "T" };
    const saved = extrasChanges({}, edit(draft, { snippets: [titled] })).snippets?.[0];
    expect(Object.keys(saved ?? {})).toEqual(["title", "language", "code"]);
  });

  it("adds new items after the existing ones, which stay the same objects", () => {
    const draft = extrasDraft(element);
    const added = { ...newLinkDraft(draft.links), title: "Docs", url: "https://example.com" };
    const links = extrasChanges(element, edit(draft, { links: [...draft.links, added] })).links;
    expect(links).toHaveLength(3);
    expect(links?.[0]).toBe(element.links?.[0]);
    expect(links?.[1]).toBe(element.links?.[1]);
    expect(links?.[2]).toEqual({ title: "Docs", url: "https://example.com" });
  });

  it("removes deleted items and removes the property once no item is left", () => {
    const draft = extrasDraft(element);
    const fewer = extrasChanges(element, edit(draft, { snippets: draft.snippets.slice(1) }));
    expect(fewer.snippets).toEqual([element.snippets?.[1]]);
    expect(fewer.snippets?.[0]).toBe(element.snippets?.[1]);
    const none = extrasChanges(element, edit(draft, { snippets: [], links: [] }));
    expect(none).toEqual({ snippets: undefined, links: undefined });
    expect(Object.keys(none)).toEqual(["snippets", "links"]);
  });

  it("drops items added and left empty, and items emptied", () => {
    const draft = extrasDraft(element);
    const [first, second] = draft.links;
    if (!first || !second) throw new Error("Two links expected");
    const blank = { ...newLinkDraft(draft.links), title: "  ", url: " " };
    expect(extrasChanges(element, edit(draft, { links: [...draft.links, blank] }))).toEqual({});
    const emptied = { ...first, title: "", url: "  " };
    expect(extrasChanges(element, edit(draft, { links: [emptied, second] })).links).toEqual([
      element.links?.[1],
    ]);
    const empty = extrasDraft({});
    const added = { ...newSnippetDraft([]), code: "\n  \n" };
    expect(extrasChanges({}, edit(empty, { snippets: [added] }))).toEqual({});
  });

  it("keeps an untouched item that looks empty", () => {
    const spaced: Extras = { snippets: [{ code: "  " }] };
    expect(extrasChanges(spaced, extrasDraft(spaced))).toEqual({});
  });

  it("keeps an empty list the element had while nothing is added", () => {
    const listed: Extras = { snippets: [], links: [] };
    const draft = extrasDraft(listed);
    expect(extrasChanges(listed, draft)).toEqual({});
    const blank = newSnippetDraft([]);
    expect(extrasChanges(listed, edit(draft, { snippets: [blank] }))).toEqual({});
  });

  it("trims a changed address and keeps an address that opens no link", () => {
    const draft = extrasDraft(element);
    const [first, second] = draft.links;
    if (!first || !second) throw new Error("Two links expected");
    const changes = extrasChanges(
      element,
      edit(draft, { links: [{ ...first, url: " https://example.com/new " }, second] }),
    );
    expect(changes.links?.[0]).toEqual({
      title: "Repository",
      url: "https://example.com/new",
      checked: true,
    });
    expect(changes.links?.[1]).toBe(element.links?.[1]);
  });

  it("keeps the item itself when a change only adds spaces that saving trims", () => {
    const draft = extrasDraft(element);
    const [first, second] = draft.links;
    if (!first || !second) throw new Error("Two links expected");
    const spaced = { ...first, title: " Repository ", url: "https://example.com/repo " };
    expect(extrasChanges(element, edit(draft, { links: [spaced, second] }))).toEqual({});
  });
});

describe("savedMetadata", () => {
  const metadata = element.metadata;

  it("keeps the same object for untouched text and for the same value laid out otherwise", () => {
    expect(savedMetadata(metadata, metadataDraft(metadata))).toBe(metadata);
    expect(savedMetadata(metadata, `${JSON.stringify(metadata)}\n`)).toBe(metadata);
    expect(savedMetadata(undefined, "")).toBeUndefined();
  });

  it("keeps text and lists as they are written, empty ones included", () => {
    const text = '{ "partitions": "12", "list": ["x", ""], "blank": "", "none": [] }';
    expect(savedMetadata(metadata, text)).toEqual({
      partitions: "12",
      list: ["x", ""],
      blank: "",
      none: [],
    });
  });

  it("counts a new key order as a change", () => {
    const reordered = '{ "fifo": "true", "partitions": "24" }';
    const before = { partitions: "24", fifo: "true" };
    const saved = savedMetadata(before, reordered);
    expect(saved).not.toBe(before);
    expect(Object.keys(saved ?? {})).toEqual(["fifo", "partitions"]);
  });

  it("removes the metadata when the text is emptied, and keeps an empty object", () => {
    expect(savedMetadata(metadata, "  \n")).toBeUndefined();
    expect(savedMetadata(metadata, "{}")).toEqual({});
  });

  it("goes through extrasChanges into the element", () => {
    const draft = extrasDraft(element);
    const changes = extrasChanges(element, edit(draft, { metadata: '{ "team": "risk" }' }));
    expect(changes).toEqual({ metadata: { team: "risk" } });
    expect(extrasChanges(element, edit(draft, { metadata: "" }))).toEqual({ metadata: undefined });
  });
});

describe("metadataError", () => {
  it("accepts empty text and JSON objects", () => {
    expect(metadataError("")).toBeUndefined();
    expect(metadataError("  \n")).toBeUndefined();
    expect(metadataError("{}")).toBeUndefined();
    expect(metadataError(metadataDraft(element.metadata))).toBeUndefined();
  });

  it("refuses text that is not JSON", () => {
    expect(metadataError("{ team: 'risk' }")).toBe("not-json");
    expect(metadataError('{ "team": "risk", }')).toBe("not-json");
    expect(metadataError("team")).toBe("not-json");
  });

  it("refuses JSON that is not an object", () => {
    for (const text of ["[]", '["team"]', "12", "true", "null", '"team"']) {
      expect(metadataError(text)).toBe("not-object");
    }
  });

  it("refuses a value that is not text or a list of text, and takes empty ones", () => {
    for (const text of [
      '{ "partitions": 12 }',
      '{ "fifo": true }',
      '{ "owner": null }',
      '{ "filterPolicy": { "eventType": ["OrderCreated"] } }',
      '{ "steps": ["one", 2] }',
    ]) {
      expect(metadataError(text)).toBe("not-text");
    }
    expect(metadataError('{ "blank": "", "none": [], "steps": ["one", ""] }')).toBeUndefined();
  });

  it('checks the key "__proto__" like any other', () => {
    expect(metadataError('{ "__proto__": 12 }')).toBe("not-text");
    expect(metadataError('{ "__proto__": null }')).toBe("not-text");
    expect(metadataError('{ "__proto__": "payments" }')).toBeUndefined();
  });
});

describe("extrasErrors", () => {
  it("finds nothing in an untouched draft or one with empty items", () => {
    expect(extrasErrors(extrasDraft(element))).toEqual({});
    const draft = extrasDraft({});
    const empty = edit(draft, {
      snippets: [{ ...newSnippetDraft([]), code: "  " }],
      links: [{ ...newLinkDraft([]), title: " " }],
    });
    expect(extrasErrors(empty)).toEqual({});
  });

  it("names the snippets without code and the links without an address, by key", () => {
    const draft = extrasDraft(element);
    const [first, second] = draft.snippets;
    const [link] = draft.links;
    if (!first || !second || !link) throw new Error("Items expected");
    const titleOnly = { ...newSnippetDraft(draft.snippets), title: "Query" };
    const languageOnly = { ...newSnippetDraft([titleOnly]), language: "sql", code: " \n" };
    const errors = extrasErrors(
      edit(draft, {
        snippets: [{ ...first, code: "" }, second, titleOnly, languageOnly],
        links: [{ ...link, url: "  " }],
      }),
    );
    expect(errors).toEqual({ code: [0, 2, 3], url: [0] });
  });

  it("names the metadata error", () => {
    const draft = extrasDraft(element);
    expect(extrasErrors(edit(draft, { metadata: "{" }))).toEqual({ metadata: "not-json" });
    expect(extrasErrors(edit(draft, { metadata: "[1]" }))).toEqual({ metadata: "not-object" });
    expect(extrasErrors(edit(draft, { metadata: '{ "a": 1 }' }))).toEqual({ metadata: "not-text" });
  });
});

describe("a draft without snippets, as the document modal's", () => {
  const { notes, links, metadata } = extrasDraft(element);
  const draft: ExtrasFieldsDraft = { notes, links, metadata };

  it("leaves the snippets as they are and changes the other fields", () => {
    expect(extrasChanges(element, draft)).toEqual({});
    const changes = extrasChanges(element, { ...draft, notes: " Only these. ", links: [] });
    expect(changes).toEqual({ notes: "Only these.", links: undefined });
    expect(Object.keys(changes)).toEqual(["notes", "links"]);
  });

  it("finds errors and sums up the other fields only", () => {
    const link = { ...newLinkDraft(links), title: "Docs" };
    expect(extrasErrors({ ...draft, links: [...links, link] })).toEqual({ url: [link.key] });
    expect(extrasSummary(draft)).toMatchObject({
      snippets: [],
      links: ["Repository", "example.com/docs"],
    });
  });
});

describe("saving into a document", () => {
  it("keeps the document valid and changes only the edited element", () => {
    const edge = settlementExample.edges.find((each) => each.id === "authorized-route-requests");
    if (!edge) throw new Error("Route edge expected");
    const draft = extrasDraft(edge);
    const changes = extrasChanges(edge, {
      ...draft,
      notes: "Only captured payments.",
      snippets: [{ ...newSnippetDraft([]), language: "json", code: '{ "a": 1 }' }],
      links: [{ ...newLinkDraft([]), title: "Connector", url: "https://example.com" }],
      metadata: '{ "connector": "sqs-sink", "eventTypes": ["PaymentCaptured", "PaymentRefunded"] }',
    });
    const edited = updateEdge(settlementExample, edge.id, changes);
    const index = settlementExample.edges.indexOf(edge);
    expect(edited.edges[index]).toEqual({
      ...edge,
      notes: "Only captured payments.",
      snippets: [{ language: "json", code: '{ "a": 1 }' }],
      links: [{ title: "Connector", url: "https://example.com" }],
      metadata: { connector: "sqs-sink", eventTypes: ["PaymentCaptured", "PaymentRefunded"] },
    });
    expect(edited.nodes).toBe(settlementExample.nodes);
    expect(validateDocument(edited).issues).toEqual(validateDocument(settlementExample).issues);
  });

  it("changes the document's metadata through updateDocumentInfo", () => {
    const before = settlementExample.metadata;
    const kept = savedMetadata(before, metadataDraft(before));
    expect(updateDocumentInfo(settlementExample, { metadata: kept })).toBe(settlementExample);
    const changed = savedMetadata(before, '{ "checklist": ["Topics"] }');
    const edited = updateDocumentInfo(settlementExample, { metadata: changed });
    expect(edited.metadata).toEqual({ checklist: ["Topics"] });
    expect(edited.nodes).toBe(settlementExample.nodes);
    const removed = updateDocumentInfo(settlementExample, { metadata: savedMetadata(before, "") });
    expect(Object.keys(removed)).not.toContain("metadata");
  });
});

describe("opensAsLink", () => {
  it("opens web and mail addresses, whatever their case and surrounding spaces", () => {
    for (const url of ["https://example.com", "http://example.com", " HTTPS://x ", "mailto:a@b"]) {
      expect(opensAsLink(url)).toBe(true);
    }
  });

  it("does not open other addresses", () => {
    for (const url of [
      "example.com/docs",
      "ftp://example.com",
      "javascript:alert(1)",
      "/docs",
      "",
    ]) {
      expect(opensAsLink(url)).toBe(false);
    }
  });
});

describe("extrasSummary", () => {
  it("sums up the element's notes, snippets, links and metadata", () => {
    expect(extrasSummary(extrasDraft(element))).toEqual({
      notes: "keeps spaces",
      snippets: ["Publish", undefined],
      links: ["Repository", "example.com/docs"],
      metadata: { keys: ["partitions", "fifo", "consumers", "retention"] },
    });
  });

  it("takes the first line that is not blank", () => {
    const draft = { ...extrasDraft({}), notes: "\n  \n  First line  \nSecond" };
    expect(extrasSummary(draft).notes).toBe("First line");
  });

  it("names a link without a title by its address, and one without either not at all", () => {
    const draft = extrasDraft({});
    const links = [
      { ...newLinkDraft([]), url: " https://example.com " },
      { ...newLinkDraft([]), key: 1 },
    ];
    expect(extrasSummary({ ...draft, links }).links).toEqual(["https://example.com", undefined]);
  });

  it("says why the metadata cannot be saved, and nothing for empty text", () => {
    const draft = extrasDraft({});
    expect(extrasSummary(draft)).toEqual({
      notes: undefined,
      snippets: [],
      links: [],
      metadata: undefined,
    });
    expect(extrasSummary({ ...draft, metadata: "{" }).metadata).toEqual({ error: "not-json" });
    expect(extrasSummary({ ...draft, metadata: "[1]" }).metadata).toEqual({ error: "not-object" });
    expect(extrasSummary({ ...draft, metadata: '{ "a": 1 }' }).metadata).toEqual({
      error: "not-text",
    });
    expect(extrasSummary({ ...draft, metadata: "{}" }).metadata).toEqual({ keys: [] });
  });
});
