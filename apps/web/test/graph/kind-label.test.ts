import { createInstance } from "i18next";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { I18nextProvider } from "react-i18next";
import { describe, expect, it } from "vitest";
import { CardKind } from "../../app/components/graph/kind-label";
import { resources } from "../../app/i18n/resources";

async function render(element: React.ReactElement, language = "en") {
  const i18n = createInstance();
  await i18n.init({ resources, lng: language, interpolation: { escapeValue: false } });
  return renderToStaticMarkup(createElement(I18nextProvider, { i18n }, element));
}

describe("card kind row", () => {
  it("shows a node with a platform as its glyph and the platform, the kind hidden", async () => {
    const topic = await render(createElement(CardKind, { kind: "topic", platform: "kafka" }));
    expect(topic).toContain('<span class="kind-label"><svg class="kind-glyph kind-glyph--topic"');
    expect(topic).toContain(
      '</svg><span class="visually-hidden">Topic</span><span class="node-platform">kafka</span></span>',
    );
    const queue = await render(createElement(CardKind, { kind: "queue", platform: "sqs" }), "ko");
    expect(queue).toContain("kind-glyph--queue");
    expect(queue).toContain('<span class="visually-hidden">큐</span>');
  });

  it("keeps the kind's name when a channel has no platform", async () => {
    const html = await render(createElement(CardKind, { kind: "queue", platform: undefined }));
    expect(html).toContain("</svg>Queue</span>");
    expect(html).not.toContain("node-platform");
  });

  it("treats an application with a platform the same way", async () => {
    const html = await render(createElement(CardKind, { kind: "app", platform: "spring" }));
    expect(html).toContain(
      '</svg><span class="visually-hidden">Application</span><span class="node-platform">spring</span></span>',
    );
    expect(html).not.toContain("</svg>Application</span>");
  });
});
