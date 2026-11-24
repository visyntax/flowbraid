import { compareDocuments, type FlowDocument } from "flowbraid";
import { createInstance } from "i18next";
import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { I18nextProvider } from "react-i18next";
import { describe, expect, it } from "vitest";
import { CompareBar } from "../../app/components/workspace/compare-bar";
import type { ComparisonSides } from "../../app/components/workspace/comparison-sides";
import type { StoredSnapshot } from "../../app/components/workspace/snapshot-store";
import { resources } from "../../app/i18n/resources";

async function render(children: ReactNode, language: "en" | "ko" = "en") {
  const i18n = createInstance();
  await i18n.init({ resources, lng: language, interpolation: { escapeValue: false } });
  return renderToStaticMarkup(createElement(I18nextProvider, { i18n }, children));
}

const app = (id: string, name = id.toUpperCase()) => ({ id, type: "app" as const, name });
const before: FlowDocument = {
  format: "flowbraid",
  version: 1,
  nodes: [app("a"), app("b")],
  edges: [],
};
// One added, one removed, one changed.
const after: FlowDocument = { ...before, nodes: [app("a", "A2"), app("c")] };
const snapshot: StoredSnapshot = {
  documentId: "doc",
  id: "s1",
  createdAt: 0,
  label: "Before the release",
  document: before,
};
const sides: ComparisonSides = {
  before: { kind: "snapshot", snapshot, document: before },
  after: { kind: "document", id: "doc", document: after },
};
const bar = (result = compareDocuments(before, after)) =>
  createElement(CompareBar, { comparison: { sides, result }, onEnd: () => {} });
const count = (kind: string, text: string) =>
  new RegExp(
    `<span class="count"><svg class="change-glyph change-glyph--${kind}"[^>]*>.*?</svg>${text}</span>`,
  );

describe("the comparison bar", () => {
  it("names the snapshot and counts each kind of change after its glyph, then the way out", async () => {
    const html = await render(bar());
    expect(html).toContain(
      '<div class="region" role="status"><div class="bar"><p class="title">Before the release → Current</p>',
    );
    expect(html).toMatch(count("added", "Added 1"));
    expect(html).toMatch(count("removed", "Removed 1"));
    expect(html).toMatch(count("changed", "Changed 1"));
    expect(html).toMatch(
      /<button type="button" class="[^"]*end[^"]*">End comparison<\/button><\/div><\/div>$/,
    );
    const korean = await render(bar(), "ko");
    expect(korean).toMatch(count("added", "추가 1"));
    expect(korean).toContain(">비교 끝내기</button>");
  });

  it("names two documents, the earlier first, an untitled one as the list does", async () => {
    const documents: ComparisonSides = {
      before: { kind: "document", id: "d1", document: { ...before, name: "Orders" } },
      after: { kind: "document", id: "d2", document: { ...after, name: " " } },
    };
    const html = await render(
      createElement(CompareBar, {
        comparison: { sides: documents, result: compareDocuments(before, after) },
        onEnd: () => {},
      }),
    );
    expect(html).toContain('<p class="title">Orders → Untitled document</p>');
  });

  it("says when nothing differs", async () => {
    const html = await render(bar(compareDocuments(before, before)));
    expect(html).toContain('<p class="counts">No differences.</p>');
    expect(html).not.toContain("change-glyph");
  });

  it("keeps its status region, empty, while nothing is compared", async () => {
    expect(await render(createElement(CompareBar, { comparison: null, onEnd: () => {} }))).toBe(
      '<div class="region" role="status"></div>',
    );
  });
});
