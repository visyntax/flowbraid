import type { FlowDocument } from "flowbraid";
import { createInstance } from "i18next";
import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { I18nextProvider } from "react-i18next";
import { describe, expect, it } from "vitest";
import { DocumentHeader } from "../../app/components/workspace/document-header";
import { DocumentList } from "../../app/components/workspace/document-list";
import { clipped, documentTitle } from "../../app/components/workspace/document-title";
import { resources } from "../../app/i18n/resources";

async function render(children: ReactNode) {
  const i18n = createInstance();
  await i18n.init({ resources, lng: "en", interpolation: { escapeValue: false } });
  return renderToStaticMarkup(createElement(I18nextProvider, { i18n }, children));
}

function named(name: string | undefined): FlowDocument {
  return {
    format: "flowbraid",
    version: 1,
    ...(name === undefined ? {} : { name }),
    nodes: [],
    edges: [],
  };
}

describe("clipped", () => {
  it("cuts text longer than the length with an ellipsis, counting an emoji as one character", () => {
    expect(clipped("Orders", 6)).toBe("Orders");
    expect(clipped("Orders!", 6)).toBe("Orders…");
    expect(clipped("주문 결제 정산", 5)).toBe("주문 결제…");
    expect(clipped("😀😀😀😀", 3)).toBe("😀😀😀…");
  });
});

describe("documentTitle", () => {
  it("shows the untitled name for a missing, empty or blank name, and the name otherwise", () => {
    for (const name of [undefined, "", " ", "\t\n "]) {
      expect(documentTitle(name, "Untitled document")).toBe("Untitled document");
    }
    expect(documentTitle("Orders", "Untitled document")).toBe("Orders");
    expect(documentTitle(" Orders ", "Untitled document")).toBe(" Orders ");
  });

  it("names a blank document in the list and in the document header", async () => {
    const list = await render(
      createElement(DocumentList, {
        title: "Documents",
        documents: [
          { id: "empty", document: named("") },
          { id: "blank", document: named("  ") },
        ],
        selectedId: "empty",
        onSelect: () => {},
      }),
    );
    expect(list.match(/>Untitled document</g)).toHaveLength(2);
    const header = await render(createElement(DocumentHeader, { doc: named(" ") }));
    expect(header).toContain("<h2>Untitled document</h2>");
  });
});
