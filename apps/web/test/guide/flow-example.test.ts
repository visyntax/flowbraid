import { createInstance } from "i18next";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { I18nextProvider } from "react-i18next";
import { expect, it } from "vitest";
import { exampleFlow } from "../../app/components/guide/example";
import { FlowExample } from "../../app/components/guide/flow-example";
import { guideContent } from "../../app/i18n/guide";
import { resources } from "../../app/i18n/resources";

it.each(["en", "ko"] as const)(
  "keeps the %s example as an accessible ordered chain without a canvas provider",
  async (language) => {
    const i18n = createInstance();
    await i18n.init({ resources, lng: language, interpolation: { escapeValue: false } });
    const content = guideContent[language].example;
    const html = renderToStaticMarkup(
      createElement(
        I18nextProvider,
        { i18n },
        createElement(FlowExample, {
          doc: exampleFlow,
          ...content,
        }),
      ),
    );
    expect(html).toContain('aria-labelledby="flow-example-title"');
    expect(html).toContain('aria-describedby="flow-example-caption"');
    expect(html).toContain(`aria-label="${content.label}"`);
    const list = html.match(/<ol\b[^>]*>([\s\S]*?)<\/ol>/)?.[1] ?? "";
    const items = [...list.matchAll(/<li\b[^>]*>([\s\S]*?)<\/li>/g)];
    expect(items).toHaveLength(7);
    expect(list).toBe(items.map((item) => item[0]).join(""));
    for (const [index, node] of exampleFlow.nodes.entries()) {
      const card = items[index * 2]?.[1] ?? "";
      expect(card.replaceAll("<wbr/>", "")).toContain(`>${node.name}</strong>`);
      expect(card).toContain(`kind-glyph--${node.type}`);
      if (node.platform) expect(card).toContain(`>${node.platform}</span>`);
      const edge = exampleFlow.edges[index];
      if (edge)
        expect(items[index * 2 + 1]?.[0]).toContain(
          `aria-label="${i18n.t(edge.type)}">${edge.type}</li>`,
        );
    }
  },
);
