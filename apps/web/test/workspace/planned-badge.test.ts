import { createInstance } from "i18next";
import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { I18nextProvider } from "react-i18next";
import { describe, expect, it } from "vitest";
import { DocumentList } from "../../app/components/workspace/document-list";
import { PlannedBadge } from "../../app/components/workspace/planned-badge";
import { WorkspaceFrame } from "../../app/components/workspace/workspace-frame";
import { resources } from "../../app/i18n/resources";
import { commerceExample, commercePlanExample } from "../../app/samples/commerce";

async function render(children: ReactNode, language: "en" | "ko" = "en") {
  const i18n = createInstance();
  await i18n.init({ resources, lng: language, interpolation: { escapeValue: false } });
  return renderToStaticMarkup(createElement(I18nextProvider, { i18n }, children));
}

describe("the planned badge", () => {
  it.each(["en", "ko"] as const)(
    "%s: says a planned document is planned, and nothing for an applied one",
    async (language) => {
      const messages = resources[language].translation;
      expect(
        await render(createElement(PlannedBadge, { doc: commercePlanExample }), language),
      ).toBe(`<span class="badge">${messages.plannedBadge}</span>`);
      expect(await render(createElement(PlannedBadge, { doc: commerceExample }), language)).toBe(
        "",
      );
      const applied = { ...commercePlanExample, status: "applied" as const };
      expect(await render(createElement(PlannedBadge, { doc: applied }), language)).toBe("");
    },
  );

  it("follows a planned document's name in the list, on the name's line", async () => {
    const html = await render(
      createElement(DocumentList, {
        title: "Documents",
        documents: [
          { id: "d2", document: commerceExample },
          { id: "d3", document: commercePlanExample },
        ],
        selectedId: "d3",
        onSelect: () => {},
      }),
    );
    expect(html).toContain(
      '<span class="document-item-title"><span class="document-item-name">Commerce Event Flow v2</span><span class="badge">Planned</span></span>',
    );
    expect(html).toContain(
      '<span class="document-item-title"><span class="document-item-name">Commerce Event Flow</span></span>',
    );
  });

  it("follows the name on the stacked layout's bar", async () => {
    const html = await render(
      createElement(WorkspaceFrame, {
        heading: "Commerce Event Flow v2",
        list: null,
        bar: {
          title: "Documents",
          current: {
            name: "Commerce Event Flow v2",
            badge: createElement(PlannedBadge, { doc: commercePlanExample }),
            description: commercePlanExample.description,
            count: "2 documents",
          },
        },
        // biome-ignore lint/correctness/noChildrenProp: WorkspaceFrame's props type requires children, so createElement cannot take them as its third argument.
        children: null,
      }),
    );
    expect(html).toContain(
      '<span class="bar-title"><span class="bar-name">Commerce Event Flow v2</span><span class="badge">Planned</span></span>',
    );
  });
});
