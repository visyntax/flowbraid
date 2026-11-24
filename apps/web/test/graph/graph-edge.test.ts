import { Position } from "@xyflow/react";
import { compareDocuments, type FlowDocument, validateDocument } from "flowbraid";
import { createInstance } from "i18next";
import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { I18nextProvider } from "react-i18next";
import { describe, expect, it, vi } from "vitest";
import { changeMarks, comparisonDocument } from "../../app/components/graph/canvas-comparison";
import { buildCanvas, type CanvasEdge } from "../../app/components/graph/canvas-model";
import { GraphEdge } from "../../app/components/graph/graph-edge";
import { resources } from "../../app/i18n/resources";

const flow = vi.hoisted(() => ({
  edges: [] as CanvasEdge[],
  positions: new Map<string, { x: number; y: number }>(),
}));

// Supply measured nodes and flatten the portal so the actual edge/label components can render.
// CSS geometry is checked separately in a browser.
vi.mock("@xyflow/react", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@xyflow/react")>()),
  BaseEdge: ({ path }: { path: string }) => createElement("path", { d: path }),
  EdgeLabelRenderer: ({ children }: { children: ReactNode }) => children,
  useEdges: () => flow.edges,
  useInternalNode: (id: string) => ({
    internals: { positionAbsolute: flow.positions.get(id) },
    measured: { width: 224, height: 112 },
  }),
}));

async function renderEdges(
  edges: FlowDocument["edges"],
  language = "en",
  selectedId?: string,
  nodes: FlowDocument["nodes"] = [
    { id: "a", type: "app", name: "App", position: { x: 0, y: 0 } },
    { id: "t", type: "topic", name: "Topic", position: { x: 420, y: 0 } },
  ],
) {
  const doc: FlowDocument = {
    format: "flowbraid",
    version: 1,
    nodes,
    edges,
  };
  flow.positions = new Map(nodes.map((node) => [node.id, node.position ?? { x: 0, y: 0 }]));
  flow.edges = buildCanvas(doc, "horizontal", validateDocument(doc).issues).edges.map((edge) => ({
    ...edge,
    selected: edge.id === selectedId,
  }));
  const i18n = createInstance();
  await i18n.init({ resources, lng: language, interpolation: { escapeValue: false } });
  return renderToStaticMarkup(
    createElement(
      I18nextProvider,
      { i18n },
      flow.edges.map((edge) =>
        createElement(GraphEdge, {
          id: edge.id,
          source: edge.source,
          target: edge.target,
          ...(edge.data ? { data: edge.data } : {}),
          selected: edge.selected === true,
          key: edge.id,
          sourceX: 224,
          sourceY: 56,
          targetX: 420,
          targetY: 56,
          sourcePosition: Position.Right,
          targetPosition: Position.Left,
        }),
      ),
    ),
  );
}

describe("parallel edge labels", () => {
  it("renders eight chips in one label group while preserving eight distinct paths", async () => {
    const html = await renderEdges(
      Array.from({ length: 8 }, (_, index) => ({
        id: `edge-${index}`,
        from: "a",
        to: "t",
        type: "publish",
        events: [`Event${index}`],
      })),
    );
    expect(html.match(/data-edge-group=""/g)).toHaveLength(1);
    expect(html.match(/class="edge-label edge-label--publish"/g)).toHaveLength(8);
    expect(html.match(/<span class="edge-count">1<\/span>/g)).toHaveLength(8);
    expect(html).not.toContain("Event0");
    expect([...html.matchAll(/data-edge-id="([^"]+)"/g)].map((match) => match[1])).toEqual(
      Array.from({ length: 8 }, (_, index) => `edge-${index}`),
    );
    expect(new Set([...html.matchAll(/<path d="([^"]+)"/g)].map((match) => match[1])).size).toBe(8);
  });

  it.each(["en", "ko"])("retains directions, custom text and selection in %s", async (lang) => {
    const html = await renderEdges(
      [
        {
          id: "out",
          from: "a",
          to: "t",
          type: "publish",
          label: "Outbound",
          events: ["Created"],
        },
        {
          id: "back",
          from: "t",
          to: "a",
          type: "subscribe",
          events: ["Updated"],
        },
      ],
      lang,
      "back",
    );
    expect(html.match(/data-edge-group=""/g)).toHaveLength(1);
    expect(html).toContain("App → Topic");
    expect(html).toContain("Topic → App");
    expect(html).toContain(">Outbound<");
    expect(html.match(/<span class="edge-count">1<\/span>/g)).toHaveLength(2);
    expect(html).not.toContain("Created");
    expect(html).not.toContain("Updated");
    expect(html).toContain('class="edge-label edge-label--subscribe is-selected"');
    expect(html).toContain(lang === "ko" ? ">구독<" : ">Subscribe<");
  });

  it("stacks self-loop labels above their anchor so the group grows away from the node", async () => {
    const html = await renderEdges([
      { id: "one", from: "a", to: "a", type: "influence", label: "First" },
      { id: "two", from: "a", to: "a", type: "influence", label: "Second" },
    ]);
    expect(html.match(/data-edge-group=""/g)).toHaveLength(1);
    expect(html).toContain("translate(-50%, -100%)");
    expect(html).toContain(">First<");
    expect(html).toContain(">Second<");
  });
});

describe("first-level label content", () => {
  it("counts the events on the first line and puts the label on the second, never naming events", async () => {
    const html = await renderEdges([
      {
        id: "many",
        from: "a",
        to: "t",
        type: "publish",
        label: "Outbox relay",
        events: ["One", "Two", "Three", "Four", "Five"],
      },
    ]);
    expect(html).toContain(
      '<span class="edge-label-main"><span class="edge-kind">Publish</span><span class="edge-count">5</span></span><span class="edge-text">Outbox relay</span>',
    );
    expect(html).not.toContain("One");
    expect(html).not.toContain("edge-events");
  });

  it("leaves notes, snippets and links off the chip", async () => {
    const html = await renderEdges([
      {
        id: "rich",
        from: "a",
        to: "t",
        type: "publish",
        notes: "Read me",
        links: [{ title: "Runbook", url: "https://example.com/runbook" }],
      },
    ]);
    expect(html).not.toContain("element-flags");
    expect(html).not.toContain("Read me");
    expect(html).not.toContain("Runbook");
  });

  it("marks the validation warning at the start of the first line", async () => {
    const html = await renderEdges(
      [{ id: "odd", from: "a", to: "t", type: "influence", events: ["Created"] }],
      "ko",
    );
    expect(html).toContain('<span class="edge-label-main"><span class="element-flags">');
    expect(html).toContain('aria-label="검증 경고 1개"');
  });
});

describe("influence chips", () => {
  it("keeps the first line to the kind and puts the label on the second line", async () => {
    const html = await renderEdges([
      { id: "dep", from: "a", to: "t", type: "influence", label: "Owns the message schema" },
    ]);
    expect(html).toContain(
      '<span class="edge-label-main"><span class="edge-kind">Influence</span></span><span class="edge-text">Owns the message schema</span>',
    );
  });

  it("never shows events on an influence chip; only the warning glyph tells", async () => {
    const html = await renderEdges([
      {
        id: "bad",
        from: "a",
        to: "t",
        type: "influence",
        label: "Shared table",
        events: ["Leaked"],
      },
    ]);
    expect(html).not.toContain("Leaked");
    expect(html).not.toContain("edge-count");
    expect(html).toContain('aria-label="1 validation warnings"');
  });
});

describe("line geometry follows label order", () => {
  const positions = [
    { x: -420, y: -240 },
    { x: -420, y: 0 },
    { x: -420, y: 240 },
    { x: 0, y: -320 },
    { x: 0, y: 320 },
    { x: 420, y: -240 },
    { x: 420, y: 0 },
    { x: 420, y: 240 },
  ];

  it.each(positions)("keeps interleaved directions in visual order at $x, $y", async (position) => {
    const html = await renderEdges(
      [
        { id: "first", from: "t", to: "a", type: "influence" },
        { id: "second", from: "a", to: "t", type: "influence" },
        { id: "third", from: "t", to: "a", type: "influence" },
      ],
      "en",
      undefined,
      [
        { id: "a", type: "app", name: "A", position: { x: 0, y: 0 } },
        { id: "t", type: "app", name: "T", position },
      ],
    );
    const labels = [...html.matchAll(/data-edge-id="([^"]+)"/g)].map((match) => match[1]);
    expect(labels).toEqual(["first", "third", "second"]);
    const paths = [...html.matchAll(/<path d="M ([^ ]+) ([^ ]+) L ([^ ]+) ([^"]+)"/g)];
    expect(paths).toHaveLength(3);
    // Compare the rendered lines at a shared screen x, not their differently clipped endpoints.
    // Exactly vertical lines use left-to-right order instead.
    const coordinates = new Map(
      paths.map((match, index) => {
        const [x1, y1, x2, y2] = match.slice(1).map(Number) as [number, number, number, number];
        const coordinate =
          position.x === 0 ? x1 : y1 + ((112 + position.x / 2 - x1) * (y2 - y1)) / (x2 - x1);
        expect(Number.isFinite(coordinate)).toBe(true);
        return [flow.edges[index]?.id, coordinate];
      }),
    );
    const order = labels.map((id) => coordinates.get(id));
    expect(order[0]).toBeLessThan(order[1] as number);
    expect(order[1]).toBeLessThan(order[2] as number);
  });

  it("puts the first self-loop label on the uppermost curve", async () => {
    const html = await renderEdges([
      { id: "first", from: "a", to: "a", type: "influence" },
      { id: "second", from: "a", to: "a", type: "influence" },
      { id: "third", from: "a", to: "a", type: "influence" },
    ]);
    const paths = [...html.matchAll(/<path d="([^"]+)"/g)];
    const heights = paths.map((match) => {
      const points = (match[1]?.match(/-?\d+(?:\.\d+)?/g) ?? []).map(Number);
      expect(points).toHaveLength(8);
      const [, start, , c1, , c2, , end] = points as [
        number,
        number,
        number,
        number,
        number,
        number,
        number,
        number,
      ];
      return start / 8 + (3 * c1) / 8 + (3 * c2) / 8 + end / 8;
    });
    expect(heights).toHaveLength(3);
    expect(heights[0]).toBeLessThan(heights[1] as number);
    expect(heights[1]).toBeLessThan(heights[2] as number);
  });
});

describe("edges while the canvas compares", () => {
  it("draws how an edge differs", async () => {
    const nodes: FlowDocument["nodes"] = [
      { id: "a", type: "app", name: "App", position: { x: 0, y: 0 } },
      { id: "t", type: "topic", name: "Topic", position: { x: 420, y: 0 } },
      { id: "b", type: "app", name: "B", position: { x: 840, y: 0 } },
    ];
    const kept = { id: "kept", from: "t", to: "b", type: "subscribe" } as const;
    const before: FlowDocument = {
      format: "flowbraid",
      version: 1,
      nodes,
      edges: [{ id: "old", from: "a", to: "t", type: "publish" }, kept],
    };
    const after: FlowDocument = {
      ...before,
      edges: [kept, { id: "new", from: "a", to: "t", type: "publish" }],
    };
    const comparison = compareDocuments(before, after);
    const doc = comparisonDocument(before, after, comparison, "horizontal");
    flow.positions = new Map(doc.nodes.map((node) => [node.id, node.position ?? { x: 0, y: 0 }]));
    flow.edges = buildCanvas(doc, "horizontal", [], changeMarks(comparison)).edges;
    const i18n = createInstance();
    await i18n.init({ resources, lng: "en", interpolation: { escapeValue: false } });
    const html = renderToStaticMarkup(
      createElement(
        I18nextProvider,
        { i18n },
        flow.edges.map((edge) =>
          createElement(GraphEdge, {
            id: edge.id,
            source: edge.source,
            target: edge.target,
            ...(edge.data ? { data: edge.data } : {}),
            key: edge.id,
            sourceX: 224,
            sourceY: 56,
            targetX: 420,
            targetY: 56,
            sourcePosition: Position.Right,
            targetPosition: Position.Left,
          }),
        ),
      ),
    );
    const arrows = [...html.matchAll(/<polygon class="flow-edge-arrow"[^>]* fill="([^"]+)"/g)].map(
      (match) => match[1],
    );
    // In the comparison's order: the document's own edges, then the removed one.
    expect(arrows).toEqual(["var(--ink-muted)", "var(--change-added)", "var(--change-removed)"]);
    expect(html).toContain(
      '<button type="button" tabindex="-1" class="edge-label edge-label--subscribe" data-edge-id="kept">',
    );
    expect(html).toMatch(
      /class="edge-label edge-label--publish change-added" data-edge-id="new"><span class="edge-label-main"><svg class="change-glyph change-glyph--added"/,
    );
    expect(html).toMatch(
      /class="edge-label edge-label--publish change-removed" data-edge-id="old"><span class="edge-label-main"><svg class="change-glyph change-glyph--removed"/,
    );
  });
});
