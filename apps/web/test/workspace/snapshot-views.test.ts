import { compareDocuments, type FlowDocument } from "flowbraid";
import { createInstance } from "i18next";
import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { I18nextProvider } from "react-i18next";
import { describe, expect, it } from "vitest";
import { comparisonDocument } from "../../app/components/graph/canvas-comparison";
import type { ElementRef } from "../../app/components/graph/canvas-model";
import type { StoredSnapshot } from "../../app/components/workspace/snapshot-store";
import {
  CompareView,
  type SnapshotActions,
  SnapshotView,
  snapshotName,
} from "../../app/components/workspace/snapshot-views";
import { resources } from "../../app/i18n/resources";
import { commerceExample, commercePlanExample } from "../../app/samples/commerce";

async function render(children: ReactNode, language: "en" | "ko" = "en") {
  const i18n = createInstance();
  await i18n.init({ resources, lng: language, interpolation: { escapeValue: false } });
  return renderToStaticMarkup(createElement(I18nextProvider, { i18n }, children));
}

const before = {
  format: "flowbraid",
  version: 1,
  name: "Payments",
  asOf: "2026-08-20",
  notes: "Covers payments.",
  metadata: { team: "" },
  nodes: [
    { id: "checkout", type: "app", name: "Checkout", boundary: "payments", "x-owner": "core" },
    { id: "payments", type: "topic", name: "payments", "x-retention": { days: 7 } },
    { id: "report", type: "app", name: "Report" },
  ],
  edges: [
    {
      id: "checkout-payments",
      from: "checkout",
      to: "payments",
      type: "publish",
      events: ["PaymentAuthorized"],
    },
  ],
  boundaries: [
    { id: "payments", name: "Payments" },
    { id: "settlement", name: "Settlement", description: "Old" },
  ],
} as FlowDocument;

const after = {
  format: "flowbraid",
  version: 1,
  name: "Payments",
  asOf: "2026-10-14",
  notes: "Covers payments.\nRefunds are left out.",
  metadata: { team: "payments" },
  nodes: [
    {
      id: "checkout",
      type: "app",
      name: "Checkout",
      boundary: "settlement",
      external: true,
    },
    { id: "payments", type: "queue", name: "payments", "x-retention": { days: 14 } },
    { id: "ledger", type: "app", name: "Ledger" },
  ],
  edges: [
    {
      id: "checkout-payments",
      from: "checkout",
      to: "payments",
      type: "publish",
      events: ["PaymentAuthorized", "PaymentCaptured"],
    },
  ],
  boundaries: [
    { id: "payments", name: "Payments" },
    { id: "settlement", name: "Settlement" },
  ],
  clusters: [{ id: "kafka", name: "Kafka" }],
} as FlowDocument;

const snapshot: StoredSnapshot = {
  documentId: "doc",
  id: "s1",
  createdAt: Date.UTC(2026, 8, 12, 9, 30),
  label: "Before the release",
  document: before,
};

/** A changed property on one line: its name, the snapshot's value and the current one. */
function row(name: string, was: string, is: string) {
  return `<dt>${name}</dt><dd><span class="visually-hidden">Snapshot: </span><span class="before">${was}</span><span aria-hidden="true" class="arrow"> → </span><span class="visually-hidden">, Current: </span>${is}</dd>`;
}

/** The id a reference shows after the name. */
function reference(id: string) {
  return `<code class="reference-id">${id}</code>`;
}

/** The comparison view with what the workspace hands it: what differs and what the canvas draws. */
function compare(
  doc: FlowDocument,
  shown: StoredSnapshot = snapshot,
  selection: ElementRef | null = null,
) {
  const comparison = compareDocuments(shown.document, doc);
  return createElement(CompareView, {
    eyebrow: "My document · Compare",
    sides: {
      before: { kind: "snapshot", snapshot: shown, document: shown.document },
      after: { kind: "document", id: "doc", document: doc },
    },
    comparison,
    // The comparison's document the canvas draws: the current one and what only the snapshot has.
    drawn: comparisonDocument(shown.document, doc, comparison, "horizontal"),
    selection,
    onSelect: () => {},
    onBack: () => {},
  });
}

/** The comparison view of two documents, `earlier` before `later`, as the workspace hands it. */
function compareTwo(earlier: FlowDocument, later: FlowDocument) {
  const comparison = compareDocuments(earlier, later);
  return createElement(CompareView, {
    eyebrow: "My document · Compare",
    sides: {
      before: { kind: "document", id: "d2", document: earlier },
      after: { kind: "document", id: "d3", document: later },
    },
    comparison,
    drawn: comparisonDocument(earlier, later, comparison, "horizontal"),
    selection: null,
    onSelect: () => {},
    onBack: () => {},
  });
}

/** The snapshots view with no snapshots read yet unless given, each action doing nothing. */
function snapshotsView(actions: Partial<SnapshotActions> = {}) {
  const noop = () => {};
  return createElement(SnapshotView, {
    eyebrow: "My document · Snapshots",
    title: "Payments",
    snapshots: {
      list: [],
      onTake: noop,
      onDuplicate: noop,
      onRename: noop,
      onCopy: noop,
      onDelete: noop,
      onCompare: noop,
      documents: [],
      onCompareDocument: noop,
      ...actions,
    },
    onBack: noop,
    onCompare: noop,
    onCompareDocument: noop,
  });
}

/** Each button in `html`: its attributes, what it holds and where it starts. */
function buttons(html: string) {
  return [...html.matchAll(/<button([^>]*)>(.*?)<\/button>/g)].map((match) => ({
    attributes: match[1] ?? "",
    content: match[2] ?? "",
    index: match.index ?? -1,
  }));
}

describe("snapshotName", () => {
  it("names a snapshot by its label, or else by the time it was taken", () => {
    const time = () => "Sep 12, 2026, 6:30 PM";
    expect(snapshotName(snapshot, time)).toBe("Before the release");
    expect(snapshotName({ ...snapshot, label: undefined }, time)).toBe("Sep 12, 2026, 6:30 PM");
  });
});

describe("the comparison view", () => {
  it("heads the comparison with the snapshot, its facts and the way back", async () => {
    const html = await render(compare(after));
    expect(html).toMatch(/<span aria-hidden="true">←<\/span>Back to snapshots<\/button>/);
    expect(html).toContain(
      '<h2 id="compare-title" tabindex="-1">Before the release → Current</h2>',
    );
    // The time it was taken is in the language shown and the time zone of the machine.
    expect(html).toMatch(/<p class="compare-facts">Taken [^<]+ · As of 2026-08-20<\/p>/);
  });

  it("says so when nothing differs", async () => {
    const html = await render(compare(before));
    expect(html).toContain("No differences.");
    expect(html).not.toContain("Added ");
    expect(html).not.toContain("<h3");
  });

  it("counts the changes, then lists them in the text summary's order", async () => {
    const html = await render(compare(after));
    // Added: a cluster and a node; removed: a node; changed: the document's own fields, a
    // boundary, two nodes and an edge.
    expect(html).toContain('<p class="counts">Added 2 · Removed 1 · Changed 5</p>');
    const headings = ["Document", "Boundaries", "Clusters", "Components", "Relationships"].map(
      (title) => html.indexOf(`>${title}</h3>`),
    );
    expect(headings.every((index) => index > -1)).toBe(true);
    expect(headings).toEqual([...headings].sort((a, b) => a - b));
  });

  it("reads each value as the panel reads that property", async () => {
    const html = await render(compare(after));
    // Names behind ids and kinds translated, an `external` left out as its default.
    expect(html).toContain(
      row("Boundary", `Payments ${reference("payments")}`, `Settlement ${reference("settlement")}`),
    );
    expect(html).toContain(row("External", "No", "Yes"));
    expect(html).toContain(row("Kind", "Topic", "Queue"));
    expect(html).toContain(
      row("Events", "PaymentAuthorized", "PaymentAuthorized, PaymentCaptured"),
    );
    expect(html).toContain(row("As of", "2026-08-20", "2026-10-14"));
    // A property left out, an empty value and a property the format does not know.
    expect(html).toContain(row("Description", "Old", '<span class="none">None</span>'));
    expect(html).toContain(
      `<dt>Metadata <code>team</code></dt><dd><span class="visually-hidden">Snapshot: </span><span class="before"><code class="json">&quot;&quot;</code></span>`,
    );
    expect(html).toContain(row("<code>x-owner</code>", "core", '<span class="none">None</span>'));
  });

  it("puts long values under their property, the snapshot's above the current one", async () => {
    const html = await render(compare(after));
    expect(html).toContain(
      '<div class="stacked-row"><dt>Notes</dt><dd class="stacked"><p class="side">Snapshot</p><div class="before"><span class="text">Covers payments.</span></div><p class="side">Current</p><div><span class="text">Covers payments.\nRefunds are left out.</span></div></dd></div>',
    );
    // An object the format does not know, as JSON.
    expect(html).toContain('<code class="json">{\n  &quot;days&quot;: 14\n}</code>');
  });

  it("names added and changed elements from the current document, removed ones from the snapshot", async () => {
    const html = await render(compare(after));
    // Each pill leads with the glyph the canvas marks the element with, and each name is a button
    // that selects the element on the canvas, which draws the removed node too.
    const pill = (kind: string, word: string) =>
      `<span class="pill"><svg class="change-glyph change-glyph--${kind} pill-glyph"[^>]*>.*?</svg>${word}</span>`;
    const name = (inside: string) =>
      `<button type="button" class="select-name">${inside}</button></span>`;
    expect(html).toMatch(
      new RegExp(
        `${pill("added", "Added")}<span class="change-name">${name('<svg[^>]*>.*?</svg><span class="visually-hidden">Application </span>Ledger')}`,
      ),
    );
    expect(html).toMatch(
      new RegExp(
        `${pill("removed", "Removed")}<span class="change-name gone">${name('<svg[^>]*>.*?</svg><span class="visually-hidden">Application </span>Report')}`,
      ),
    );
    expect(html).toMatch(
      new RegExp(
        `${pill("changed", "Changed")}<span class="change-name">${name('<span class="relation">Publish</span> Checkout → payments')}`,
      ),
    );
    expect(html).toContain('<p class="change-id">checkout-payments</p>');
  });

  it("gives a reference's id after its name, so a changed id shows under the same name", async () => {
    // The node "payments" given another id, and an edge whose end has no node in that version.
    const renamed = {
      ...before,
      nodes: before.nodes.map((node) =>
        node.id === "payments" ? { ...node, id: "payments-v2" } : node,
      ),
      edges: [
        { ...before.edges[0], to: "payments-v2" },
        { id: "dangling", from: "checkout", to: "missing", type: "request" },
      ],
    } as FlowDocument;
    const withDangling = {
      ...before,
      edges: [...before.edges, { id: "dangling", from: "checkout", to: "report", type: "request" }],
    } as FlowDocument;
    const html = await render(compare(renamed, { ...snapshot, document: withDangling }));
    expect(html).toContain(
      row("To", `payments ${reference("payments")}`, `payments ${reference("payments-v2")}`),
    );
    expect(html).toContain(row("To", `Report ${reference("report")}`, reference("missing")));
  });

  it("names a link without a visible title by its address, and a snippet by its number", async () => {
    const titled = (title: string) =>
      ({
        ...before,
        nodes: before.nodes.map((node) =>
          node.id === "checkout"
            ? {
                ...node,
                links: [{ title, url: "https://example.com/runbook" }],
                snippets: [{ title, code: "{}" }],
              }
            : node,
        ),
      }) as FlowDocument;
    const html = await render(compare(titled("Runbook"), { ...snapshot, document: titled("  ") }));
    expect(html).toContain(
      '<p class="side">Snapshot</p><div class="before"><ul class="link-list"><li>https://example.com/runbook</li></ul></div><p class="side">Current</p><div><ul class="link-list"><li>Runbook<span class="link-url">https://example.com/runbook</span></li></ul></div>',
    );
    expect(html).toContain("<figcaption><span>Snippet 1</span></figcaption>");
    expect(html).toContain("<figcaption><span>Runbook</span></figcaption>");
  });

  it("shows snippets and links as JSON when one has a property the format does not define", async () => {
    const reviewed = (review: boolean) =>
      ({
        ...before,
        nodes: before.nodes.map((node) =>
          node.id === "checkout"
            ? {
                ...node,
                links: [
                  {
                    title: "Runbook",
                    url: "https://example.com/runbook",
                    ...(review ? { review: "approved" } : {}),
                  },
                ],
              }
            : node,
        ),
      }) as FlowDocument;
    const html = await render(compare(reviewed(false), { ...snapshot, document: reviewed(true) }));
    expect(html).toContain(
      '<dt>Links</dt><dd class="stacked"><p class="side">Snapshot</p><div class="before"><code class="json">[\n  {\n    &quot;title&quot;: &quot;Runbook&quot;,\n    &quot;url&quot;: &quot;https://example.com/runbook&quot;,\n    &quot;review&quot;: &quot;approved&quot;\n  }\n]</code></div><p class="side">Current</p><div><code class="json">[\n  {\n    &quot;title&quot;: &quot;Runbook&quot;,\n    &quot;url&quot;: &quot;https://example.com/runbook&quot;\n  }\n]</code></div></dd>',
    );
  });

  it("speaks Korean", async () => {
    const html = await render(compare(after), "ko");
    expect(html).toContain('<p class="counts">추가 2 · 제거 1 · 변경 5</p>');
    expect(html).toContain("Before the release → 현재</h2>");
    expect(html).toContain(">스냅샷으로 돌아가기</button>");
    expect(html).toContain(
      '<dt>외부</dt><dd><span class="visually-hidden">스냅샷: </span><span class="before">아니요</span>',
    );
  });
});

describe("the comparison view beside the canvas", () => {
  it("names on buttons only what the canvas draws", async () => {
    const html = await render(compare(after));
    // Settlement holds Checkout now; the cluster Kafka has no channel, so nothing of it is drawn.
    expect(html).toContain('<button type="button" class="select-name">Settlement</button>');
    expect(html).toContain('<span class="change-name">Kafka</span>');
    expect(html).not.toContain("aria-current");
  });

  it("marks the card of the element selected on the canvas", async () => {
    const html = await render(compare(after, snapshot, { kind: "node", id: "checkout" }));
    expect(html).toContain('<li class="change is-selected" data-change="node:checkout">');
    expect(html).toMatch(
      /<button type="button" class="select-name" aria-current="true"><svg[^>]*>.*?<\/svg><span class="visually-hidden">Application <\/span>Checkout<\/button>/,
    );
    expect(html.match(/aria-current="true"/g)).toHaveLength(1);
    // An element that did not change has no card to mark.
    const unchanged = await render(compare(after, snapshot, { kind: "boundary", id: "payments" }));
    expect(unchanged).not.toContain("aria-current");
  });
});

describe("the snapshots view", () => {
  it.each(["en", "ko"] as const)(
    "%s: takes a snapshot and duplicates the document from the buttons over the list",
    async (language) => {
      const messages = resources[language].translation;
      const html = await render(snapshotsView(), language);
      const all = buttons(html);
      const take = all.find((button) => button.attributes.includes('id="take-snapshot"'));
      const duplicate = all.find((button) => button.content.endsWith(messages.duplicateDocument));
      expect(take?.attributes).toContain('aria-haspopup="dialog"');
      expect(duplicate?.attributes).toContain('aria-haspopup="dialog"');
      // The copy glyph leads the name, as on each snapshot's "Make a new document".
      expect(duplicate?.content).toMatch(/^<svg[^>]*aria-hidden="true"[^>]*>.*<\/svg>[^<]+$/);
      expect(take?.index ?? -1).toBeGreaterThan(-1);
      expect(duplicate?.index ?? -1).toBeGreaterThan(take?.index ?? -1);
      expect(html.indexOf(messages.noSnapshots)).toBeGreaterThan(duplicate?.index ?? -1);
    },
  );

  it.each(["en", "ko"] as const)(
    "%s: lists the other documents after the snapshots, with a planned one's badge",
    async (language) => {
      const messages = resources[language].translation;
      const html = await render(
        snapshotsView({
          documents: [
            { id: "d2", document: commerceExample },
            { id: "d3", document: commercePlanExample },
          ],
        }),
        language,
      );
      const section = html.indexOf(
        `<section class="document-choices" aria-labelledby="compare-documents-title"><h3 id="compare-documents-title">${messages.compareWithDocument}</h3>`,
      );
      expect(section).toBeGreaterThan(html.indexOf(messages.noSnapshots));
      // Each one's name, a planned one's badge after it, and the point in time it describes.
      expect(html).toContain(
        `<p id="document-choice-d3" class="snapshot-name">Commerce Event Flow v2 <span class="badge">${messages.plannedBadge}</span></p><p class="snapshot-facts">${messages.asOf} 2026-11</p>`,
      );
      expect(html).toMatch(
        /<p id="document-choice-d2" class="snapshot-name">Commerce Event Flow ?<\/p>/,
      );
      // "Compare", which the comparison's way back returns focus to.
      const compare = buttons(html).find((button) =>
        button.attributes.includes('id="document-compare-d3"'),
      );
      expect(compare?.attributes).toContain('aria-describedby="document-choice-d3"');
      expect(compare?.content).toBe(`${messages.compareAction}<span aria-hidden="true">→</span>`);
    },
  );

  it("has no section for other documents while there are none", async () => {
    expect(await render(snapshotsView())).not.toContain("compare-documents-title");
  });
});

describe("the comparison view of two documents", () => {
  it.each(["en", "ko"] as const)(
    "%s: names both documents, the earlier first, and each side by its place",
    async (language) => {
      const messages = resources[language].translation;
      const html = await render(compareTwo(commerceExample, commercePlanExample), language);
      expect(html).toContain(
        '<h2 id="compare-title" tabindex="-1">Commerce Event Flow → Commerce Event Flow v2</h2>',
      );
      // Neither side is a snapshot, so no time it was taken follows the title.
      expect(html).not.toContain('class="compare-facts"');
      expect(html).toContain(
        `<p class="counts">${messages.changeAdded} 3 · ${messages.changeRemoved} 1 · ${messages.changeChanged} 1</p>`,
      );
      // The document's status, which reads as applied where it is left out.
      expect(html).toContain(
        `<dt>${messages.fieldStatus}</dt><dd><span class="visually-hidden">${messages.compareBefore}: </span><span class="before">${messages.documentStatusApplied}</span><span aria-hidden="true" class="arrow"> → </span><span class="visually-hidden">, ${messages.compareAfter}: </span>${messages.documentStatusPlanned}</dd>`,
      );
    },
  );

  it("names a document without a name as the list does", async () => {
    const html = await render(compareTwo({ ...commerceExample, name: " " }, commercePlanExample));
    expect(html).toContain("Untitled document → Commerce Event Flow v2</h2>");
  });
});
