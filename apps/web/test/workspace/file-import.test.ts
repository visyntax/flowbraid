import { readDocumentFile } from "flowbraid";
import { createInstance } from "i18next";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { I18nextProvider } from "react-i18next";
import { describe, expect, it } from "vitest";
import { DocumentList } from "../../app/components/workspace/document-list";
import {
  describeImportFailure,
  type ImportFailure,
} from "../../app/components/workspace/file-import";
import { resources } from "../../app/i18n/resources";

async function translator(language: "en" | "ko") {
  const i18n = createInstance();
  await i18n.init({ resources, lng: language, interpolation: { escapeValue: false } });
  return i18n;
}

function failureOf(value: unknown): ImportFailure {
  const { failure } = readDocumentFile(JSON.stringify(value));
  if (!failure) throw new Error("expected a failure");
  return failure;
}

describe("the import failure dialog's text", () => {
  it.each(["en", "ko"] as const)("%s: one sentence for each kind of failure", async (language) => {
    const { t } = await translator(language);
    const messages = resources[language].translation;
    const only = (summary: string) => ({ summary, places: [], more: 0 });
    expect(describeImportFailure({ kind: "not-json" }, t)).toEqual(
      only(messages.importFileNotJson),
    );
    expect(describeImportFailure({ kind: "not-flowbraid" }, t)).toEqual(
      only(messages.importFileNotFlowbraid),
    );
    expect(describeImportFailure({ kind: "unreadable" }, t)).toEqual(
      only(messages.importFileUnreadable),
    );
    expect(describeImportFailure({ kind: "storage" }, t)).toEqual(only(messages.importFileStorage));
    expect(
      describeImportFailure({ kind: "unsupported-version", version: 3, supported: [1, 2] }, t)
        .summary,
    ).toBe(messages.importFileVersion.replace("{{version}}", "3").replace("{{supported}}", "1, 2"));
  });

  it("lists the first three places with their paths and counts the rest", async () => {
    const { t } = await translator("ko");
    const failure = failureOf({
      format: "flowbraid",
      version: 1,
      nodes: [
        { id: "a", type: "service", name: "A" },
        { id: "b", type: "app" },
        { id: "a", type: "app", name: "C" },
      ],
      edges: [
        { id: "e", from: "a", to: "b", type: "call" },
        { id: "", from: "a", to: "b", type: "publish" },
      ],
    });
    expect(describeImportFailure(failure, t)).toEqual({
      summary: "문서 형식에 맞지 않는 곳이 5군데 있습니다.",
      places: [
        { path: "nodes[0].type", text: '"app", "topic", "queue", "store" 중 하나여야 합니다.' },
        // The missing property's own name is in the text.
        { path: "nodes[1]", text: '필수 속성 "name"이(가) 없습니다.' },
        {
          path: "edges[0].type",
          text: '"publish", "subscribe", "route", "write", "read", "request", "influence" 중 하나여야 합니다.',
        },
      ],
      more: 2,
    });
  });

  it("names reference errors and properties missing from the document itself", async () => {
    const { t } = await translator("en");
    const dangling = failureOf({
      format: "flowbraid",
      version: 1,
      nodes: [{ id: "a", type: "app", name: "A" }],
      edges: [{ id: "e", from: "a", to: "missing", type: "influence" }],
    });
    expect(describeImportFailure(dangling, t)).toEqual({
      summary: "It does not follow the document format in 1 place.",
      places: [{ path: "edges[0].to", text: 'References the unknown component "missing".' }],
      more: 0,
    });
    const noNodes = failureOf({ format: "flowbraid", version: 1, edges: [] });
    expect(describeImportFailure(noNodes, t).places).toEqual([
      { path: "document", text: 'The required property "nodes" is missing.' },
    ]);
  });
});

describe("the list's title row", () => {
  it.each(["en", "ko"] as const)(
    "%s: import comes before New document, both named and with a tooltip",
    async (language) => {
      const i18n = await translator(language);
      const messages = resources[language].translation;
      const html = renderToStaticMarkup(
        createElement(
          I18nextProvider,
          { i18n },
          createElement(DocumentList, {
            title: messages.documentsTitle,
            documents: [],
            selectedId: "",
            onSelect: () => {},
            onImportFile: () => {},
            onCreateDocument: () => {},
          }),
        ),
      );
      const importAt = html.indexOf(
        `aria-label="${messages.importFile}" title="${messages.importFile}"`,
      );
      const createAt = html.indexOf(`aria-label="${messages.newDocument}"`);
      expect(importAt).toBeGreaterThan(-1);
      expect(importAt).toBeLessThan(createAt);
    },
  );
});
