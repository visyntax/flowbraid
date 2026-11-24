import { type FlowDocument, validateDocument } from "flowbraid";
import { createInstance } from "i18next";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { I18nextProvider } from "react-i18next";
import { describe, expect, it } from "vitest";
import { buildCanvas } from "../../app/components/graph/canvas-model";
import {
  BoundaryPeekContent,
  EdgePeekContent,
  NodePeekContent,
} from "../../app/components/graph/peek";
import { resources } from "../../app/i18n/resources";
import { settlementExample } from "../../app/samples/settlement";

const canvas = buildCanvas(
  settlementExample,
  "horizontal",
  validateDocument(settlementExample).issues,
);

async function render(element: React.ReactElement, language = "en") {
  const i18n = createInstance();
  await i18n.init({ resources, lng: language, interpolation: { escapeValue: false } });
  return renderToStaticMarkup(createElement(I18nextProvider, { i18n }, element));
}

function nodeData(id: string) {
  const node = canvas.nodes.find((candidate) => candidate.id === id);
  if (!node) throw new Error(`missing node ${id}`);
  return node.data;
}

function edgeData(id: string) {
  const edge = canvas.edges.find((candidate) => candidate.id === id);
  if (!edge?.data) throw new Error(`missing edge ${id}`);
  return edge.data;
}

describe("node peek", () => {
  it("puts the id in the head, the tags last, and what the panel holds on the corner", async () => {
    const html = await render(
      createElement(NodePeekContent, {
        id: "checkout-service",
        data: nodeData("checkout-service"),
      }),
    );
    expect(html).toContain(
      '<div class="peek-head"><p class="peek-kind"><span class="kind-label"><svg class="kind-glyph kind-glyph--app"',
    );
    expect(html).toContain(
      '</svg>Application</span></p><p class="peek-name">Checkout Service</p><p class="peek-id">checkout-service</p><p class="peek-group"><span class="color-swatch palette--teal" aria-hidden="true"></span>in boundary Payments</p></div>',
    );
    expect(html).toContain(
      "Creates payment requests and publishes the authorization results as events",
    );
    expect(html).toContain(">team-payments<");
    expect(html).toContain(">tier-1<");
    expect(html).not.toContain("peek-term");
    expect(html).toContain(
      '<span class="peek-extras"><svg class="flag-glyph extra-glyph extra-glyph--notes"',
    );
    expect(html.indexOf("extra-glyph--notes")).toBeLessThan(html.indexOf("extra-glyph--snippets"));
    expect(html.indexOf("extra-glyph--snippets")).toBeLessThan(html.indexOf("extra-glyph--links"));
    expect(html).not.toContain("Snippets 1");
    expect(html).toContain(
      '</div><div class="peek-body"><p class="peek-description">Creates payment requests and publishes the authorization results as events</p>',
    );
    expect(html).toContain(
      'as events</p></div><div class="peek-tags"><span class="tag-chip">team-payments</span><span class="tag-chip">tier-1</span></div><span class="peek-extras">',
    );
    expect(html).not.toContain("flag-glyph--warning");
  });

  it("shows the node's warning in the body", async () => {
    const html = await render(
      createElement(NodePeekContent, {
        id: "settlement-requests-dlq",
        data: nodeData("settlement-requests-dlq"),
      }),
      "ko",
    );
    expect(html).toContain("경계에는 애플리케이션과 데이터 저장소만 속합니다.");
    expect(html).toContain('aria-label="검증 경고 1개"');
  });

  it("leads the kind with its glyph", async () => {
    const topic = await render(
      createElement(NodePeekContent, {
        id: "payments-authorized",
        data: nodeData("payments-authorized"),
      }),
    );
    expect(topic).toContain('<span class="kind-label"><svg class="kind-glyph kind-glyph--topic"');
    expect(topic).toContain("</svg>Topic</span>");
    const queue = await render(
      createElement(NodePeekContent, {
        id: "settlement-requests",
        data: nodeData("settlement-requests"),
      }),
      "ko",
    );
    expect(queue).toContain('<svg class="kind-glyph kind-glyph--queue"');
    expect(queue).toContain("</svg>큐</span>");
    expect(queue).not.toContain("peek-extras");
  });

  it("ends a channel's head with its cluster's whole name, as an application's with its boundary", async () => {
    const topic = await render(
      createElement(NodePeekContent, {
        id: "payments-authorized",
        data: nodeData("payments-authorized"),
      }),
      "ko",
    );
    expect(topic).toContain(
      '<p class="peek-id">payments-authorized</p><p class="peek-group"><span class="color-swatch palette--olive" aria-hidden="true"></span>클러스터 kafka-prod-1</p></div>',
    );
    const queue = await render(
      createElement(NodePeekContent, {
        id: "settlement-requests",
        data: nodeData("settlement-requests"),
      }),
    );
    expect(queue).not.toContain("peek-group");
  });
});

describe("edge peek", () => {
  it("names both ends and the id in the head, and lists every event before the tags", async () => {
    const html = await render(
      createElement(EdgePeekContent, {
        id: "checkout-publish-authorized",
        data: edgeData("checkout-publish-authorized"),
      }),
    );
    expect(html.replace(/<[^>]+>/g, "")).toContain("Checkout Service → payments.authorized.v1");
    expect(html).toContain(
      '<p class="peek-name"><span class="peek-endpoint"><svg class="kind-glyph kind-glyph--app"',
    );
    expect(html).toContain(
      '</svg>Checkout Service</span> → <span class="peek-endpoint"><svg class="kind-glyph kind-glyph--topic"',
    );
    expect(html).toContain(
      '</svg>payments.authorized.v1</span></p><p class="peek-id">checkout-publish-authorized</p></div><div class="peek-body"><p class="peek-description">',
    );
    expect(html).not.toContain("peek-endpoints");
    expect(html).not.toContain("Application");
    expect(html).toContain(
      '</p></div><div class="peek-events"><p class="peek-term">Events</p><p class="event-list"><span class="event-chip">PaymentAuthorized</span>',
    );
    expect(html.match(/event-chip/g)).toHaveLength(5);
    expect(html).toContain(
      '<span class="event-chip">ChargebackOpened</span></p></div><div class="peek-tags"><span class="tag-chip">critical-path</span></div><span class="peek-extras">',
    );
    expect(html).toContain("extra-glyph--snippets");
    expect(html).not.toContain("extra-glyph--notes");
  });

  it("shows the first warning with a count of the rest", async () => {
    const doc: FlowDocument = {
      format: "flowbraid",
      version: 1,
      nodes: [
        { id: "orders", type: "topic", name: "orders" },
        { id: "billing", type: "app", name: "Billing" },
      ],
      edges: [{ id: "odd", from: "orders", to: "billing", type: "request", events: ["Created"] }],
    };
    const data = buildCanvas(doc, "horizontal", validateDocument(doc).issues).edges[0]?.data;
    if (!data) throw new Error("missing edge odd");
    const html = await render(createElement(EdgePeekContent, { id: "odd", data }), "ko");
    expect(html).toContain("이벤트는 발행·구독·전달 관계에만 적습니다. +1");
    expect(html).toContain('aria-label="검증 경고 2개"');
  });

  it("shows the label and description of a request edge without an events line", async () => {
    const html = await render(
      createElement(EdgePeekContent, {
        id: "checkout-request-stripe",
        data: edgeData("checkout-request-stripe"),
      }),
    );
    expect(html).toContain(">Payment authorization API<");
    expect(html).toContain("Checkout Service calls the Stripe payment authorization API");
    expect(html).not.toContain("peek-term");
    expect(html).toContain("extra-glyph--notes");
    expect(html).toContain("extra-glyph--links");
    expect(html).not.toContain("extra-glyph--snippets");
  });

  it("marks an edge without events as unspecified", async () => {
    const html = await render(
      createElement(EdgePeekContent, {
        id: "requests-route-dlq",
        data: edgeData("requests-route-dlq"),
      }),
    );
    expect(html).toContain('<p class="peek-term">Events</p><p>Events not specified</p></div>');
    expect(html).toContain(
      '</span></p><p class="peek-label">maxReceiveCount=5</p><p class="peek-id">requests-route-dlq</p></div><div class="peek-events">',
    );
  });
});

describe("boundary peek", () => {
  it("leads with the color, the word and the members, then the name and the id", async () => {
    const boundary = canvas.boundaries.find((candidate) => candidate.id === "settlement");
    if (!boundary) throw new Error("missing boundary settlement");
    const html = await render(createElement(BoundaryPeekContent, { boundary }), "ko");
    expect(html).toContain(
      '<div class="peek-head"><p class="peek-kind"><span class="color-swatch palette--purple" aria-hidden="true"></span><strong>경계</strong><span>구성원 4개</span></p><p class="peek-name">Settlement</p><p class="peek-id">settlement</p></div>',
    );
    // Its color is outside the palette, which validation warns about.
    expect(html).toContain(
      '<div class="peek-body"><p class="peek-description">Finance system for the payment ledger and settlement</p><p class="peek-warning">',
    );
    expect(html).toContain(
      '<span>색 &quot;blue&quot;은(는) 팔레트(teal, purple, olive, pink, green, slate)에 없습니다.</span></p></div><div class="peek-tags"><span class="tag-chip">team-finance</span></div>',
    );
  });
});

describe("peeks while the canvas compares", () => {
  const changeLabel = (kind: string, word: string) =>
    new RegExp(
      `<p class="peek-kind"><span class="peek-change"><svg class="change-glyph change-glyph--${kind}"[^>]*>.*?</svg>${word}</span>`,
    );

  it("leads a changed node's kind row with the change and lists what changed under the head", async () => {
    const data = {
      ...nodeData("fraud-service"),
      change: { kind: "changed" as const, properties: ["tags", "metadata", "x-owner"] },
    };
    const html = await render(createElement(NodePeekContent, { id: "fraud-service", data }));
    expect(html).toMatch(changeLabel("changed", "Changed"));
    // A property the format does not define for a node goes by its own name.
    expect(html).toContain(
      '<p class="peek-id">fraud-service</p><p class="peek-group"><span class="color-swatch palette--teal" aria-hidden="true"></span>in boundary Payments</p></div><div class="peek-changes"><p class="peek-term">What changed</p><p><span>Tags</span><span> · Metadata</span><span> · <code>x-owner</code></span></p></div>',
    );
    const korean = await render(
      createElement(NodePeekContent, { id: "fraud-service", data }),
      "ko",
    );
    expect(korean).toContain(
      '<div class="peek-changes"><p class="peek-term">바뀐 속성</p><p><span>태그</span><span> · 메타데이터</span>',
    );
  });

  it("marks an added or removed element without a list", async () => {
    const removed = await render(
      createElement(NodePeekContent, {
        id: "stripe",
        data: { ...nodeData("stripe"), change: { kind: "removed", properties: [] } },
      }),
    );
    expect(removed).toMatch(changeLabel("removed", "Removed"));
    expect(removed).not.toContain("peek-changes");
    const added = await render(
      createElement(EdgePeekContent, {
        id: "checkout-request-stripe",
        data: {
          ...edgeData("checkout-request-stripe"),
          change: { kind: "added", properties: [] },
        },
      }),
    );
    expect(added).toMatch(changeLabel("added", "Added"));
  });

  it("marks a changed boundary and names its changed properties", async () => {
    const boundary = canvas.boundaries.find((candidate) => candidate.id === "payments");
    if (!boundary) throw new Error("missing boundary payments");
    const html = await render(
      createElement(BoundaryPeekContent, {
        boundary: { ...boundary, change: { kind: "changed", properties: ["description"] } },
      }),
    );
    expect(html).toMatch(changeLabel("changed", "Changed"));
    expect(html).toContain(
      '<div class="peek-changes"><p class="peek-term">What changed</p><p><span>Description</span></p></div>',
    );
  });

  it("shows nothing of a comparison when there is none", async () => {
    const html = await render(
      createElement(NodePeekContent, { id: "fraud-service", data: nodeData("fraud-service") }),
    );
    expect(html).not.toContain("peek-change");
  });
});
