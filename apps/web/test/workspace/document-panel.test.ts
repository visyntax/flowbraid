import type { Edge, Node } from "@xyflow/react";
import {
  compareDocuments,
  type DocumentComparison,
  type FlowDocument,
  validateDocument,
} from "flowbraid";
import { createInstance } from "i18next";
import { createElement, createRef, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { I18nextProvider } from "react-i18next";
import { describe, expect, it } from "vitest";
import type { GroupRef } from "../../app/components/graph/canvas-model";
import { CanvasProvider } from "../../app/components/graph/canvas-selection";
import { CodeView } from "../../app/components/workspace/code-view";
import type {
  ComparisonSides,
  ComparisonTarget,
} from "../../app/components/workspace/comparison-sides";
import { DocumentPanel } from "../../app/components/workspace/document-panel";
import type { StoredSnapshot } from "../../app/components/workspace/snapshot-store";
import type { SnapshotActions } from "../../app/components/workspace/snapshot-views";
import { resources } from "../../app/i18n/resources";
import { commercePlanExample } from "../../app/samples/commerce";
import { inventoryExample } from "../../app/samples/inventory";
import { settlementExample } from "../../app/samples/settlement";

async function render(children: ReactNode, language: "en" | "ko" = "en") {
  const i18n = createInstance();
  await i18n.init({ resources, lng: language, interpolation: { escapeValue: false } });
  return renderToStaticMarkup(createElement(I18nextProvider, { i18n }, children));
}

/** The panel over a store whose selection the canvas would have written; no canvas is mounted. */
function panel(
  selection: { initialNodes?: Node[]; initialEdges?: Edge[] },
  actions: {
    onExportDocument?: () => void;
    onEditDocument?: () => void;
    snapshots?: SnapshotActions;
    shareable?: boolean;
    comparison?: {
      target: ComparisonTarget;
      sides: ComparisonSides;
      result: DocumentComparison;
      drawn: FlowDocument;
      onEnd: () => void;
    };
  } = {},
  doc: FlowDocument = settlementExample,
) {
  return createElement(CanvasProvider, {
    boundaries: doc.boundaries,
    clusters: doc.clusters,
    ...selection,
    // biome-ignore lint/correctness/noChildrenProp: CanvasProvider's props type requires children, so createElement cannot take them as its third argument.
    children: createElement(DocumentPanel, {
      doc,
      issues: validateDocument(doc).issues,
      open: true,
      onOpenChange: () => {},
      focusTicket: 0,
      documentEyebrow: "Example document",
      ...actions,
    }),
  });
}

/** What the workspace lets the snapshots view do, each doing nothing. */
function snapshotActions(): SnapshotActions {
  const noop = () => {};
  return {
    list: [],
    onTake: noop,
    onDuplicate: noop,
    onRename: noop,
    onCopy: noop,
    onDelete: noop,
    onCompare: noop,
    documents: [],
    onCompareDocument: noop,
  };
}

/** The button named `label`, and what it shows. */
function buttonNamed(html: string, label: string) {
  return html.match(new RegExp(`<button[^>]*aria-label="${label}"[^>]*>(.*?)</button>`));
}

/** A button that shows its glyph alone: its name is its accessible name and tooltip. */
const glyphOnly = /^<svg[^>]*aria-hidden="true"[^>]*>.*<\/svg>$/;

describe("the panel head's actions", () => {
  const noop = () => {};
  it.each(["en", "ko"] as const)(
    "%s: offers export in the workspace, before Edit in edit mode, both glyphs only",
    async (language) => {
      const messages = resources[language].translation;
      const exportButton = `aria-label="${messages.exportFileTitle}" title="${messages.exportFileTitle}"`;
      const editButton = `aria-label="${messages.editDocumentInfo}" aria-haspopup="dialog" title="${messages.editDocumentInfo}"`;
      const reading = await render(panel({}, { onExportDocument: noop }), language);
      expect(reading).toContain(exportButton);
      expect(reading).not.toContain(messages.editDocumentInfo);

      const editing = await render(
        panel({}, { onExportDocument: noop, onEditDocument: noop }),
        language,
      );
      expect(editing.indexOf(exportButton)).toBeGreaterThan(-1);
      expect(editing.indexOf(exportButton)).toBeLessThan(editing.indexOf(editButton));
      for (const label of [messages.exportFileTitle, messages.editDocumentInfo]) {
        expect(buttonNamed(editing, label)?.[1]).toMatch(glyphOnly);
      }
    },
  );

  it.each(["en", "ko"] as const)(
    "%s: puts Copy share link between Snapshots and Export, with its status at the top of the info",
    async (language) => {
      const messages = resources[language].translation;
      const html = await render(
        panel(
          {},
          {
            onExportDocument: noop,
            onEditDocument: noop,
            snapshots: snapshotActions(),
            shareable: true,
          },
        ),
        language,
      );
      const share = buttonNamed(html, messages.copyShareLink);
      expect(share?.[0]).toContain(`title="${messages.copyShareLink}"`);
      expect(share?.[1]).toMatch(glyphOnly);
      const index = share?.index ?? -1;
      expect(html.indexOf('id="snapshots-button"')).toBeLessThan(index);
      expect(index).toBeLessThan(html.indexOf(`aria-label="${messages.exportFileTitle}"`));
      // The copy's result region waits, empty, as the first thing in the info's body.
      expect(html).toMatch(
        /<div class="panel-body" tabindex="-1"><p class="visually-hidden" role="status"><\/p>/,
      );
    },
  );

  it.each(["en", "ko"] as const)(
    "%s: leads the workspace's buttons with the snapshots button, its glyph alone",
    async (language) => {
      const messages = resources[language].translation;
      const snapshots = snapshotActions();
      const html = await render(
        panel({}, { onExportDocument: noop, onEditDocument: noop, snapshots }),
        language,
      );
      const button = html.match(/<button[^>]*id="snapshots-button"[^>]*>(.*?)<\/button>/);
      expect(button?.[0]).toContain(`aria-label="${messages.snapshots}"`);
      expect(button?.[0]).toContain(`title="${messages.snapshots}"`);
      expect(button?.[1]).toMatch(glyphOnly);
      const index = button?.index ?? -1;
      expect(index).toBeGreaterThan(-1);
      expect(index).toBeLessThan(html.indexOf(`aria-label="${messages.exportFileTitle}"`));
      // Duplicating is in the snapshots view, not in the head.
      expect(html).not.toContain(messages.duplicateDocument);
    },
  );

  it("has no snapshots button on the samples page or while an element is shown", async () => {
    const snapshots = snapshotActions();
    expect(await render(panel({}))).not.toContain("snapshots-button");
    const node = {
      initialNodes: [
        { id: "checkout-service", position: { x: 0, y: 0 }, data: {}, selected: true },
      ],
    };
    expect(await render(panel(node, { snapshots }))).not.toContain("snapshots-button");
  });

  it("has no share link on the samples page or while an element is shown", async () => {
    const label = resources.en.translation.copyShareLink;
    expect(await render(panel({}))).not.toContain(label);
    const node = {
      initialNodes: [
        { id: "checkout-service", position: { x: 0, y: 0 }, data: {}, selected: true },
      ],
    };
    expect(await render(panel(node, { shareable: true }))).not.toContain(label);
  });

  it("has no export on the samples page or while an element is shown", async () => {
    const title = resources.en.translation.exportFileTitle;
    expect(await render(panel({}))).not.toContain(title);
    const node = {
      initialNodes: [
        { id: "checkout-service", position: { x: 0, y: 0 }, data: {}, selected: true },
      ],
    };
    expect(await render(panel(node, { onExportDocument: noop }))).not.toContain(title);
  });
});

describe("the panel's head", () => {
  it("names the document above its title, and leads an element with the way back", async () => {
    const shown = await render(panel({}));
    expect(shown.indexOf(">Example document</p>")).toBeGreaterThan(-1);
    expect(shown.indexOf(">Example document</p>")).toBeLessThan(
      shown.indexOf("<h2>Payment Settlement Flow</h2>"),
    );

    const node = await render(
      panel({
        initialNodes: [
          { id: "checkout-service", position: { x: 0, y: 0 }, data: {}, selected: true },
        ],
      }),
    );
    const back = node.search(
      /<button type="button"[^>]*><span aria-hidden="true">←<\/span>Back to the document<\/button>/,
    );
    expect(back).toBeGreaterThan(-1);
    expect(back).toBeLessThan(node.indexOf('id="element-title"'));
  });
});

describe("the panel while the canvas compares", () => {
  it("lists the comparison whatever is selected, under the document's handle", async () => {
    const earlier = {
      ...settlementExample,
      nodes: settlementExample.nodes.map((node) =>
        node.id === "checkout-service" ? { ...node, name: "Checkout" } : node,
      ),
    };
    const snapshot: StoredSnapshot = {
      documentId: "doc",
      id: "s1",
      createdAt: 0,
      label: "Before",
      document: earlier,
    };
    const html = await render(
      panel(
        {
          initialNodes: [
            { id: "checkout-service", position: { x: 0, y: 0 }, data: {}, selected: true },
          ],
        },
        {
          comparison: {
            target: { kind: "snapshot", id: "s1" },
            sides: {
              before: { kind: "snapshot", snapshot, document: earlier },
              after: { kind: "document", id: "doc", document: settlementExample },
            },
            result: compareDocuments(earlier, settlementExample),
            drawn: settlementExample,
            onEnd: () => {},
          },
        },
      ),
    );
    expect(html).toContain('<h2 id="compare-title" tabindex="-1">Before → Current</h2>');
    expect(html).not.toContain('id="element-title"');
    expect(html).toContain(">Document info</span>");
    // The selected node's card is the one marked.
    expect(html).toContain('data-change="node:checkout-service"');
    expect(html).toMatch(/<button type="button" class="select-name" aria-current="true">/);
  });
});

describe("the document's own fields", () => {
  it.each(["en", "ko"] as const)(
    "%s: puts the environment and the point in time between the title and the description",
    async (language) => {
      const messages = resources[language].translation;
      const html = await render(panel({}), language);
      expect(html).toContain(
        `<h2>Payment Settlement Flow</h2><div class="document-facts"><dl aria-label="${messages.documentInfo}"><div><dt>${messages.environment}</dt><dd>production</dd></div><div><dt>${messages.asOf}</dt><dd>2026-09-10</dd></div></dl></div><p class="document-description">`,
      );
    },
  );

  it.each(["en", "ko"] as const)(
    "%s: leads the line with a planned document's badge, alone without the other two",
    async (language) => {
      const messages = resources[language].translation;
      const html = await render(panel({}, {}, commercePlanExample), language);
      expect(html).toContain(
        `<div class="document-facts"><span class="badge">${messages.plannedBadge}</span><dl aria-label="${messages.documentInfo}">`,
      );
      const bare = { ...commercePlanExample, environment: undefined, asOf: undefined };
      expect(await render(panel({}, {}, bare), language)).toContain(
        `<div class="document-facts"><span class="badge">${messages.plannedBadge}</span></div>`,
      );
    },
  );

  it("shows the notes, links and metadata after the header and before the summary", async () => {
    const html = await render(panel({}), "ko");
    const positions = [
      "</header>",
      'id="element-notes-title"',
      'id="element-links-title"',
      'id="element-metadata-title"',
      'id="flow-summary-title"',
    ].map((part) => html.indexOf(part));
    expect(positions.every((position) => position >= 0)).toBe(true);
    expect(positions).toEqual([...positions].sort((a, b) => a - b));
    expect(html).toContain(
      '<a href="https://wiki.acme.example/finance/settlement-service" target="_blank" rel="noopener noreferrer">Settlement service design document</a>',
    );
    expect(html).toContain(
      "<dt><code>checklist</code></dt><dd><ul><li>Compare topic and queue settings</li>",
    );
  });

  it("leaves out what the document does not record", async () => {
    // The inventory sample names its environment and has notes, but no point in time, links or
    // metadata.
    const html = await render(panel({}, {}, inventoryExample));
    expect(html).toContain("<div><dt>Environment</dt><dd>staging</dd></div></dl>");
    expect(html).not.toContain("<dt>As of</dt>");
    expect(html).toContain('id="element-notes-title"');
    expect(html).not.toContain('id="element-links-title"');
    expect(html).not.toContain('id="element-metadata-title"');
    const bare: FlowDocument = { format: "flowbraid", version: 1, nodes: [], edges: [] };
    expect(await render(panel({}, {}, bare))).not.toContain('class="document-facts"');
  });
});

describe("the panel's info view", () => {
  it.each([
    { shown: "the document", selection: {}, last: 'id="flow-summary-title"' },
    {
      shown: "a node",
      selection: {
        initialNodes: [
          { id: "checkout-service", position: { x: 0, y: 0 }, data: {}, selected: true },
        ],
      },
      last: 'id="element-metadata-title"',
    },
    {
      shown: "an edge",
      selection: {
        initialEdges: [
          {
            id: "checkout-request-stripe",
            source: "checkout-service",
            target: "stripe",
            selected: true,
          },
        ],
      },
      last: 'id="element-metadata-title"',
    },
  ])("ends $shown with the way into the code instead of tabs", async ({ selection, last }) => {
    const html = await render(panel(selection));
    expect(html).not.toContain('role="tab');
    const button = html.match(
      /<button\b([^>]*)>View code<span aria-hidden="true">→<\/span><\/button>/,
    );
    expect(button?.[1]).toContain('type="button"');
    expect(html.indexOf(last)).toBeGreaterThan(-1);
    expect(html.indexOf(last)).toBeLessThan(html.indexOf(button?.[0] ?? "missing"));
    // The JSON is rendered only once the code view opens.
    expect(html).not.toContain("&quot;id&quot;:");
  });
});

describe("the panel's code view", () => {
  it.each(["en", "ko"] as const)(
    "%s: leads back with a native button and a heading that takes focus",
    async (language) => {
      const messages = resources[language].translation;
      const html = await render(
        createElement(CodeView, {
          eyebrow: "Relationship · Code",
          title: "payments.authorized.v1 → settlement.requests.fifo",
          note: messages.elementCodeNote,
          code: '{\n  "id": "authorized-route-requests"\n}',
          titleRef: createRef<HTMLHeadingElement>(),
          onBack: () => {},
        }),
        language,
      );
      expect(html).toMatch(
        new RegExp(
          `<button type="button"[^>]*><span aria-hidden="true">←</span>${messages.backToInfo}</button>`,
        ),
      );
      expect(html).toContain(
        '<h2 tabindex="-1">payments.authorized.v1 → settlement.requests.fifo</h2>',
      );
      expect(html.indexOf(messages.elementCodeNote)).toBeLessThan(html.indexOf("&quot;id&quot;:"));
      // The copy button follows the code, outside the scrolling block, with an empty status.
      const copy = html.indexOf(
        `<button type="button" class="copy" aria-label="${messages.copyJson}" title="${messages.copyJson}">`,
      );
      expect(copy).toBeGreaterThan(html.indexOf("</pre>"));
      expect(html).toContain('<span class="visually-hidden" role="status"></span>');
      // Only the document's code view in edit mode opens the code modal.
      expect(html).not.toContain(messages.editDocumentCode);
    },
  );

  it.each(["en", "ko"] as const)(
    "%s: has Edit, a glyph only, at the head's right after the way back when the document's code can be edited",
    async (language) => {
      const messages = resources[language].translation;
      const html = await render(
        createElement(CodeView, {
          eyebrow: "My document · Code",
          title: "Payment Settlement Flow",
          note: messages.codeNote,
          code: "{}",
          titleRef: createRef<HTMLHeadingElement>(),
          onBack: () => {},
          onEdit: () => {},
        }),
        language,
      );
      const edit = html.match(/<button\b([^>]*)><svg[^>]*>.*?<\/svg>([^<]*)<\/button>/);
      expect(edit?.[1]).toContain(`aria-label="${messages.editDocumentCode}"`);
      expect(edit?.[1]).toContain('aria-haspopup="dialog"');
      expect(edit?.[1]).toContain(`title="${messages.editDocumentCode}"`);
      expect(edit?.[2]).toBe("");
      expect(html.indexOf(messages.backToInfo)).toBeLessThan(html.indexOf(edit?.[0] ?? "missing"));
      expect(html.indexOf(edit?.[0] ?? "missing")).toBeLessThan(html.indexOf("<h2"));
    },
  );
});

describe("boundaries and clusters in the panel", () => {
  /**
   * The panel with `group` selected, as the canvas's tab or the summary would select it, with the
   * buttons edit mode gives it when `editing`.
   */
  function groupPanel(group: GroupRef, editing = false) {
    const noop = () => {};
    return createElement(CanvasProvider, {
      boundaries: settlementExample.boundaries,
      clusters: settlementExample.clusters,
      initialGroup: group,
      // biome-ignore lint/correctness/noChildrenProp: CanvasProvider's props type requires children, so createElement cannot take them as its third argument.
      children: createElement(DocumentPanel, {
        doc: settlementExample,
        issues: validateDocument(settlementExample).issues,
        open: true,
        onOpenChange: () => {},
        focusTicket: 0,
        documentEyebrow: "Example document",
        groupActions: editing ? { onEdit: noop, onDelete: noop } : undefined,
      }),
    });
  }
  const payments: GroupRef = { kind: "boundary", id: "payments" };
  const kafka: GroupRef = { kind: "cluster", id: "kafka-prod-1" };

  it.each(["en", "ko"] as const)(
    "%s: gives a boundary or a cluster Edit and Delete beside the way back in edit mode",
    async (language) => {
      const messages = resources[language].translation;
      const head = (html: string) => html.slice(0, html.indexOf('id="element-title"'));
      for (const [group, labels] of [
        [payments, [messages.editBoundary, messages.deleteBoundary]],
        [kafka, [messages.editCluster, messages.deleteCluster]],
      ] as const) {
        const editing = head(await render(groupPanel(group, true), language));
        const edit = editing.indexOf(`aria-label="${labels[0]}" aria-haspopup="dialog"`);
        const remove = editing.indexOf(`aria-label="${labels[1]}"`);
        expect(editing.indexOf(messages.backToDocument)).toBeLessThan(edit);
        expect(edit).toBeLessThan(remove);
        for (const label of labels) {
          expect(buttonNamed(editing, label)?.[0]).toContain(`title="${label}"`);
          expect(buttonNamed(editing, label)?.[1]).toMatch(glyphOnly);
        }

        const reading = head(await render(groupPanel(group), language));
        expect(reading).not.toContain(labels[0]);
        expect(reading).not.toContain(labels[1]);
      }
    },
  );

  it("shows a selected boundary with its members, each a button that selects it", async () => {
    const html = await render(groupPanel({ kind: "boundary", id: "settlement" }));
    expect(html).toContain("Back to the document");
    expect(html).toContain('<h2 id="element-title" tabindex="-1">Settlement</h2>');
    // Its color is outside the palette, so it has no palette name: its place gives it purple.
    expect(html).toContain(
      '<span class="color-swatch palette--purple" aria-hidden="true"></span><span>4 members</span>',
    );
    expect(html).toContain("The color &quot;blue&quot; is not in the palette");
    expect(html).toContain('<h3 id="element-members-title">Members</h3>');
    const members = html.slice(html.indexOf('id="element-members-title"'));
    for (const name of [
      "Ledger Service",
      "ledger_entries",
      "Settlement Batch",
      "Settlement Service",
    ]) {
      expect(members).toContain(`<span class="relation-kind">${name}</span>`);
    }
    expect(html.indexOf('id="element-members-title"')).toBeLessThan(
      html.indexOf('id="element-tags-title"'),
    );
    expect(html.indexOf('id="element-tags-title"')).toBeLessThan(
      html.indexOf('id="element-metadata-title"'),
    );
  });

  it("shows a selected cluster with its channels, each a button that selects it", async () => {
    const html = await render(groupPanel(kafka), "ko");
    expect(html).toContain('<p class="eyebrow">클러스터</p>');
    expect(html).toContain('<h2 id="element-title" tabindex="-1">kafka-prod-1</h2>');
    expect(html).toContain("<code>olive</code><span>채널 1개</span>");
    expect(html).toContain('<h3 id="element-members-title">채널</h3>');
    const members = html.slice(html.indexOf('id="element-members-title"'));
    expect(members).toContain('<span class="relation-kind">payments.authorized.v1</span>');
    expect(html).toContain("bootstrapServers");
  });

  it("names the group of a selected application or channel on a button", async () => {
    const app = await render(
      panel({
        initialNodes: [
          { id: "checkout-service", position: { x: 0, y: 0 }, data: {}, selected: true },
        ],
      }),
      "ko",
    );
    expect(app).toMatch(
      /<p class="element-group"><span>경계<\/span><button type="button" class="group-link"><span class="color-swatch palette--teal" aria-hidden="true"><\/span>Payments<\/button><\/p>/,
    );
    const topic = await render(
      panel({
        initialNodes: [
          { id: "payments-authorized", position: { x: 0, y: 0 }, data: {}, selected: true },
        ],
      }),
      "ko",
    );
    expect(topic).toMatch(
      /<p class="element-group"><span>클러스터<\/span><button type="button" class="group-link"><span class="color-swatch palette--olive" aria-hidden="true"><\/span>kafka-prod-1<\/button><\/p>/,
    );
  });

  it("lists the boundaries, then the clusters, first in the document's summary", async () => {
    const html = await render(panel({}));
    const summary = html.slice(html.indexOf('id="flow-summary-title"'));
    expect(summary.indexOf("<h3>Boundaries</h3>")).toBeLessThan(
      summary.indexOf("<h3>Clusters</h3>"),
    );
    expect(summary.indexOf("<h3>Clusters</h3>")).toBeLessThan(
      summary.indexOf("<h3>Components</h3>"),
    );
    expect(summary).toContain(
      '<button type="button" class="summary-group"><span class="color-swatch palette--teal" aria-hidden="true"></span><strong>Payments</strong></button>',
    );
    expect(summary).toContain("Checkout Service, Fraud Service");
    expect(summary).toContain(
      '<button type="button" class="summary-group"><span class="color-swatch palette--olive" aria-hidden="true"></span><strong>kafka-prod-1</strong></button> <span class="summary-meta">1 channel</span><span class="summary-description">payments.authorized.v1</span>',
    );
  });
});
