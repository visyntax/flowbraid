import { formatIssuePath, isRecommendedId, validateDocument } from "flowbraid";
import { describe, expect, it } from "vitest";
import { exampleDocument, exampleFlow, levelsExample } from "../../app/components/guide/example";
import { parseInline } from "../../app/components/guide/inline";
import { guideContent } from "../../app/i18n/guide";
import { supportedLocales } from "../../app/i18n/locales";

describe("guide examples", () => {
  it("draw a chain: every edge joins a node to the next one", () => {
    expect(exampleFlow.edges).toHaveLength(exampleFlow.nodes.length - 1);
    exampleFlow.edges.forEach((edge, index) => {
      expect(edge.from).toBe(exampleFlow.nodes[index]?.id);
      expect(edge.to).toBe(exampleFlow.nodes[index + 1]?.id);
    });
  });

  it("are valid documents without warnings in every language", () => {
    const documents = [
      exampleFlow,
      ...supportedLocales.map((locale) => exampleDocument(guideContent[locale].json.documentName)),
    ];
    for (const doc of documents) {
      const result = validateDocument(doc);
      expect(result.valid).toBe(true);
      expect(result.issues).toEqual([]);
      for (const element of [...doc.nodes, ...doc.edges]) {
        expect(isRecommendedId(element.id)).toBe(true);
      }
    }
  });

  it("keep one deliberate warning in the information levels example in every language", () => {
    for (const locale of supportedLocales) {
      const { doc } = levelsExample(guideContent[locale].levels.example);
      const result = validateDocument(doc);
      expect(result.valid).toBe(true);
      // The gateway names a cluster, which only channels join, so the drawings can show a warning.
      expect(
        result.issues.map((issue) => `${issue.code} at ${formatIssuePath(issue.path)}`),
      ).toEqual(["non-channel-cluster at nodes[0].cluster"]);
      for (const element of [
        ...doc.nodes,
        ...doc.edges,
        ...(doc.boundaries ?? []),
        ...(doc.clusters ?? []),
      ]) {
        expect(isRecommendedId(element.id)).toBe(true);
      }
    }
  });
});

describe("guide content", () => {
  // Every string's path, so the languages can be compared: the type checks the keys, this checks
  // list lengths and that no string is blank.
  function paths(value: unknown, path: string): string[] {
    if (typeof value === "string") {
      expect(value.trim(), path).not.toBe("");
      return [path];
    }
    if (Array.isArray(value)) return value.flatMap((item, i) => paths(item, `${path}[${i}]`));
    if (value && typeof value === "object") {
      return Object.entries(value).flatMap(([key, item]) => paths(item, `${path}.${key}`));
    }
    throw new Error(`Unexpected value at ${path}`);
  }

  it("has the same structure in every language", () => {
    const [first, ...rest] = supportedLocales.map((locale) => paths(guideContent[locale], ""));
    for (const other of rest) expect(other).toEqual(first);
  });

  it("uses balanced inline markup", () => {
    for (const locale of supportedLocales) {
      const text = JSON.stringify(guideContent[locale]);
      expect((text.match(/`/g) ?? []).length % 2, `${locale}: backticks`).toBe(0);
      expect((text.match(/\*\*/g) ?? []).length % 2, `${locale}: strong markers`).toBe(0);
    }
  });
});

describe("parseInline", () => {
  it("returns plain text unchanged", () => {
    expect(parseInline("Nodes and edges")).toEqual(["Nodes and edges"]);
  });

  it("splits code spans and strong runs, allowing code inside strong", () => {
    expect(parseInline("Two arrays, `nodes` and `edges`.")).toEqual([
      "Two arrays, ",
      { code: "nodes" },
      " and ",
      { code: "edges" },
      ".",
    ]);
    expect(parseInline("**Marked `external`.** Outside control.")).toEqual([
      { strong: ["Marked ", { code: "external" }, "."] },
      " Outside control.",
    ]);
  });

  it("keeps quotes and brackets inside code spans", () => {
    expect(parseInline('as in `events: ["OrderCreated"]`')).toEqual([
      "as in ",
      { code: 'events: ["OrderCreated"]' },
    ]);
  });
});
