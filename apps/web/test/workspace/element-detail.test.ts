import { validateDocument } from "flowbraid";
import { createInstance } from "i18next";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { I18nextProvider } from "react-i18next";
import { describe, expect, it } from "vitest";
import type { ElementRef } from "../../app/components/graph/canvas-model";
import { ElementBody, findElement } from "../../app/components/workspace/element-detail";
import { ElementHeader } from "../../app/components/workspace/element-header";
import { resources } from "../../app/i18n/resources";
import { settlementExample } from "../../app/samples/settlement";

// Detail content renders without React Flow providers or store mocks.
async function render(target: ElementRef, language = "en", doc = settlementExample) {
  const found = findElement(doc, target);
  if (!found) throw new Error(`missing ${target.kind} ${target.id}`);
  const i18n = createInstance();
  await i18n.init({ resources, lng: language, interpolation: { escapeValue: false } });
  return renderToStaticMarkup(
    createElement(
      I18nextProvider,
      { i18n },
      createElement(ElementHeader, {
        doc,
        target,
        element: found.element,
        onSelect: () => {},
      }),
      createElement(ElementBody, {
        doc,
        target,
        element: found.element,
        index: found.index,
        issues: validateDocument(doc).issues,
        onSelect: () => {},
      }),
    ),
  );
}

/** Scope assertions to named regions rather than presentation classes. */
function section(html: string, name: string): string {
  const match = html.match(
    new RegExp(
      `<section\\b[^>]*aria-labelledby="element-${name}-title"[^>]*>([\\s\\S]*?)</section>`,
    ),
  );
  if (!match?.[1]) throw new Error(`missing section: ${name}`);
  return match[1];
}

function relationshipGroup(
  html: string,
  direction: "Outgoing" | "Incoming",
  count: number,
): string {
  const match = section(html, "relationships").match(
    new RegExp(`<h4>${direction} <span\\b[^>]*>(\\d+)</span></h4><ul\\b[^>]*>([\\s\\S]*?)</ul>`),
  );
  if (!match?.[2]) throw new Error(`missing relationship group: ${direction}`);
  expect(Number(match[1])).toBe(count);
  expect([...match[2].matchAll(/<button\b/g)]).toHaveLength(count);
  return match[2];
}

function header(html: string): string {
  const match = html.match(/<header\b[^>]*>([\s\S]*?)<\/header>/);
  if (!match?.[1]) throw new Error("missing element header");
  return match[1];
}

describe("element details for a node", () => {
  it("shows everything the document records, with relationships grouped by direction", async () => {
    const html = await render({ kind: "node", id: "checkout-service" });
    expect(html).toContain('<h2 id="element-title" tabindex="-1">Checkout Service</h2>');
    expect(html).toContain("<code>checkout-service</code>");
    expect(html).toContain(">Application<");
    expect(relationshipGroup(html, "Outgoing", 3)).toContain("→ payments.authorized.v1");
    expect(relationshipGroup(html, "Outgoing", 3)).toContain("→ Stripe");
    expect(relationshipGroup(html, "Incoming", 1)).toContain("← Fraud Service");
    expect(html).toContain("published through the outbox table");
    for (const [name, title] of [
      ["notes", "Notes"],
      ["snippets", "Code snippets"],
      ["links", "Links"],
    ] as const) {
      const heading = section(html, name).match(/<h3\b[^>]*>([\s\S]*?)<\/h3>/)?.[1];
      expect(heading).toContain(`extra-glyph--${name}`);
      expect(heading).toContain('aria-hidden="true"');
      expect(heading).toContain(`</svg>${title}`);
    }
    expect(section(html, "snippets")).toMatch(
      /<figcaption>[\s\S]*?<span\b[^>]*>kotlin<\/span><\/figcaption>/,
    );
    expect(html).toContain(
      '<a href="https://github.com/acme/checkout-service" target="_blank" rel="noopener noreferrer">Repository</a>',
    );
    expect(html).toContain('<span class="tag-chip">tier-1</span>');
    expect(html).toContain("<dt><code>team</code></dt><dd>payments</dd>");
    expect(html).toContain("<dt><code>environment</code></dt><dd>production</dd>");
    expect(html).not.toContain('aria-labelledby="element-issues-title"');
    const sections = ["relationships", "notes", "snippets", "links", "tags", "metadata"];
    const positions = sections.map((section) => html.indexOf(`id="element-${section}-title"`));
    expect(positions.every((position) => position >= 0)).toBe(true);
    expect(positions).toEqual([...positions].sort((a, b) => a - b));
  });

  it("shows every metadata key as written, beside its text or its list", async () => {
    const metadata = { team: "finance", steps: ["대조", "종료"], blank: "", none: [] };
    const doc = {
      ...settlementExample,
      nodes: settlementExample.nodes.map((node) =>
        node.id === "settlement-batch" ? { ...node, metadata } : node,
      ),
    };
    const html = await render({ kind: "node", id: "settlement-batch" }, "ko", doc);
    expect(section(html, "metadata")).toContain(
      '<dl class="element-metadata"><div><dt><code>team</code></dt><dd>finance</dd></div><div><dt><code>steps</code></dt><dd><ul><li>대조</li><li>종료</li></ul></dd></div><div><dt><code>blank</code></dt><dd></dd></div><div><dt><code>none</code></dt><dd></dd></div></dl>',
    );
    const stripe = await render({ kind: "node", id: "stripe" });
    expect(stripe).toContain("<dt><code>vendor</code></dt><dd>Stripe</dd>");
    expect(stripe).toContain(">External<");
  });

  it("names a link without a visible title by its address, and a snippet by its number", async () => {
    // Imported files can hold such titles; the app removes an emptied one when it saves.
    const doc = {
      ...settlementExample,
      nodes: settlementExample.nodes.map((node) =>
        node.id === "stripe"
          ? {
              ...node,
              links: [{ title: "", url: "https://status.example.com" }],
              snippets: [{ title: "  ", code: "{}" }],
            }
          : node,
      ),
    };
    const html = await render({ kind: "node", id: "stripe" }, "en", doc);
    expect(section(html, "links")).toContain(
      '<li><a href="https://status.example.com" target="_blank" rel="noopener noreferrer">https://status.example.com</a></li>',
    );
    expect(section(html, "snippets")).toContain("<figcaption><span>Snippet 1</span></figcaption>");
  });

  it("leads the kind with its glyph in the header and at an edge's ends", async () => {
    const topic = await render({ kind: "node", id: "payments-authorized" });
    expect(header(topic)).toContain(
      '<span class="kind-label"><svg class="kind-glyph kind-glyph--topic"',
    );
    const route = await render({ kind: "edge", id: "authorized-route-requests" });
    expect(section(route, "endpoints")).toContain("kind-glyph--topic");
    expect(section(route, "endpoints")).toContain("kind-glyph--queue");
    const app = await render({ kind: "node", id: "checkout-service" });
    expect(header(app)).toContain("kind-glyph--app");
  });

  it("puts validation warnings first", async () => {
    const html = await render({ kind: "node", id: "settlement-requests-dlq" });
    const warnings = section(html, "issues");
    section(html, "relationships");
    expect(html.indexOf('id="element-issues-title"')).toBeLessThan(
      html.indexOf('id="element-relationships-title"'),
    );
    expect(warnings).toContain("Only applications and data stores belong to boundaries.");
  });
});

describe("element details for an edge", () => {
  it("shows both ends, the label under the title, every event and the type", async () => {
    const html = await render({ kind: "edge", id: "authorized-route-requests" });
    expect(html).toContain(
      '<h2 id="element-title" tabindex="-1">payments.authorized.v1 → settlement.requests.fifo</h2>',
    );
    expect(html).toContain('<strong class="edge-kind">Route</strong>');
    expect(header(html)).toMatch(/<p\b[^>]*>Kafka Connect SQS sink<\/p>/);
    // The label reads as part of the name, so it comes before the kind row.
    const positions = [
      'id="element-title"',
      ">Kafka Connect SQS sink<",
      'class="edge-kind"',
      "<code>authorized-route-requests</code>",
    ].map((part) => header(html).indexOf(part));
    expect(positions.every((position) => position >= 0)).toBe(true);
    expect(positions).toEqual([...positions].sort((a, b) => a - b));
    const endpoints = [
      ...section(html, "endpoints").matchAll(/<button\b[^>]*>([\s\S]*?)<\/button>/g),
    ];
    expect(endpoints).toHaveLength(2);
    expect(endpoints[0]?.[1]).toMatch(/<span\b[^>]*>From<\/span>/);
    expect(endpoints[0]?.[1]).toContain("payments.authorized.v1");
    expect(endpoints[1]?.[1]).toMatch(/<span\b[^>]*>To<\/span>/);
    expect(endpoints[1]?.[1]).toContain("settlement.requests.fifo");
    expect(section(html, "events")).toMatch(/<ul\b[^>]*><li>PaymentCaptured<\/li><\/ul>/);
    expect(section(html, "snippets")).toMatch(
      /<figcaption><span>Filter policy<\/span><span\b[^>]*>json<\/span><\/figcaption>/,
    );
  });

  it("lists the warning of a relationship that runs against its kind's pattern", async () => {
    const html = await render({ kind: "edge", id: "authorized-subscribe-ledger-shadow" }, "ko");
    expect(section(html, "issues").match(/flag-glyph--warning/g)).toHaveLength(1);
    expect(html).toContain(
      "출발이 토픽, 도착이 애플리케이션인 발행 관계는 드뭅니다. 방향이나 종류를 확인하세요.",
    );
  });

  it("omits the events section for requests and influence and says when events are unspecified", async () => {
    const request = await render({ kind: "edge", id: "checkout-request-stripe" });
    expect(request).not.toContain("element-events-title");
    expect(request).toContain("Checkout Service → Stripe");
    const influence = await render({ kind: "edge", id: "ledger-affects-ledger" });
    expect(influence).not.toContain("element-events-title");
    expect(influence).toContain("Ledger Service → Ledger Service");
    const unspecified = await render({ kind: "edge", id: "requests-route-dlq" });
    expect(section(unspecified, "events")).toContain("Events not specified");
  });
});

describe("relationship targets without a graph provider", () => {
  const doc = {
    ...settlementExample,
    nodes: settlementExample.nodes.filter((node) => node.id !== "payments-authorized"),
  };

  it("omits a relationship whose other node is missing", async () => {
    const html = await render({ kind: "node", id: "checkout-service" }, "en", doc);
    expect(relationshipGroup(html, "Outgoing", 2)).not.toContain("→ payments.authorized.v1");
    relationshipGroup(html, "Incoming", 1);
  });

  it("keeps a missing endpoint readable and disables its selection button", async () => {
    const html = await render({ kind: "edge", id: "authorized-route-requests" }, "en", doc);
    const buttons = [
      ...section(html, "endpoints").matchAll(/<button\b([^>]*)>([\s\S]*?)<\/button>/g),
    ];
    expect(buttons).toHaveLength(2);
    expect(buttons[0]?.[1]).toContain('disabled=""');
    expect(buttons[0]?.[2]).toContain("payments-authorized");
    expect(buttons[1]?.[1]).not.toContain("disabled");
    expect(buttons[1]?.[2]).toContain("settlement.requests.fifo");
  });
});
