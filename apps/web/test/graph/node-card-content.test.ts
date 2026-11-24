import { createInstance } from "i18next";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { I18nextProvider } from "react-i18next";
import { describe, expect, it } from "vitest";
import { NodeCardContent } from "../../app/components/graph/node-card-content";
import { resources } from "../../app/i18n/resources";

async function render(props: React.ComponentProps<typeof NodeCardContent>, language = "en") {
  const i18n = createInstance();
  await i18n.init({ resources, lng: language, interpolation: { escapeValue: false } });
  return renderToStaticMarkup(
    createElement(I18nextProvider, { i18n }, createElement(NodeCardContent, props)),
  );
}

describe("shared node card content without a React Flow provider", () => {
  it("keeps application names intact and channel break opportunities after dots", async () => {
    const app = await render({ kind: "app", name: "Order.Service" });
    expect(app).toContain('<strong class="node-name">Order.Service</strong>');
    expect(app).toContain("</svg>Application</span>");
    const topic = await render({ kind: "topic", name: "orders.created.v1", platform: "kafka" });
    expect(topic).toContain('<span class="visually-hidden">Topic</span>');
    expect(topic).toContain('<span class="node-platform">kafka</span>');
    expect(topic).toContain('<strong class="node-name">orders.<wbr/>created.<wbr/>v1</strong>');
  });

  it("names a channel's cluster last, after a square in its color", async () => {
    const html = await render({
      kind: "topic",
      name: "orders.v1",
      cluster: { id: "kafka", name: "kafka-prod-1", color: "olive" },
    });
    expect(
      html.endsWith(
        '</strong><span class="node-cluster palette--olive"><span class="node-cluster-name">kafka-prod-1</span></span>',
      ),
    ).toBe(true);
  });

  it("escapes document text", async () => {
    const html = await render({ kind: "app", name: "<Service>", platform: "<runtime>" });
    expect(html).toContain('<strong class="node-name">&lt;Service&gt;</strong>');
    expect(html).toContain('<span class="node-platform">&lt;runtime&gt;</span>');
  });
});
