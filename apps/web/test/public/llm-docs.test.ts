import { existsSync, readFileSync } from "node:fs";
import {
  documentStatuses,
  edgeTypes,
  endpointPatterns,
  type FlowDocument,
  groupKinds,
  groupsOf,
  type IssueCode,
  isPaletteColor,
  isRecommendedId,
  nodeTypes,
  paletteColors,
  recommendedChannelPlatforms,
  recommendedIdPattern,
  recommendedStorePlatforms,
  type ValidationIssue,
  validateDocument,
} from "flowbraid";
import { describe, expect, it } from "vitest";
import { SHARE_WARN_CHARS } from "../../app/components/workspace/share-link";
import { prerenderPaths } from "../../app/routing/manifest";

// The files models read: llms.txt and the format specification. These tests keep the lists, the
// endpoint table and the example in step with the domain; the prose is reviewed by hand.

/** A file in apps/web/public, which the build copies as it is. */
function publicFile(name: string): URL {
  return new URL(`../../public/${name}`, import.meta.url);
}

const spec = readFileSync(publicFile("flowbraid-format.md"), "utf8");
const llms = readFileSync(publicFile("llms.txt"), "utf8");

/** The severity of every issue code: the type keeps the list complete and each severity right. */
const severities = {
  "invalid-json": "error",
  "invalid-type": "error",
  "missing-property": "error",
  "invalid-value": "error",
  "unsupported-version": "error",
  "empty-value": "error",
  "duplicate-id": "error",
  invalid: "error",
  "unknown-node": "error",
  "self-loop": "error",
  "unknown-boundary": "error",
  "unknown-cluster": "error",
  "endpoint-pattern": "warning",
  "non-message-events": "warning",
  "channel-boundary": "warning",
  "non-channel-cluster": "warning",
  "unknown-color": "warning",
} satisfies { [Code in IssueCode]: Extract<ValidationIssue, { code: Code }>["severity"] };

/** The spec's section under the heading that starts with `heading`, up to the next one as high. */
function section(heading: string): string {
  const lines = spec.split("\n");
  const start = lines.findIndex((line) => line.startsWith(heading));
  if (start < 0) throw new Error(`No section "${heading}"`);
  const level = heading.indexOf(" ");
  const end = lines.findIndex(
    (line, index) => index > start && /^#+ /.test(line) && line.indexOf(" ") <= level,
  );
  return lines.slice(start, end < 0 ? undefined : end).join("\n");
}

/** The cells of the table rows in `text` that have `columns` cells. */
function rows(text: string, columns: number): string[][] {
  return text
    .split("\n")
    .filter((line) => line.startsWith("| `"))
    .map((line) => line.slice(2, -2).split(" | "))
    .filter((cells) => cells.length === columns);
}

/** The values in backticks in `text`, in order. */
function quoted(text: string): string[] {
  return [...text.matchAll(/`([^`]+)`/g)].map((match) => match[1] ?? "");
}

/** The site paths `text` links to, without a hash. */
function sitePaths(text: string): string[] {
  return [...text.matchAll(/\]\((\/[^#)\s]*)[^)\s]*\)/g)].map((match) => match[1] ?? "");
}

describe("format specification", () => {
  it("lists the node types", () => {
    expect(rows(section("## 4."), 2).map(([type]) => quoted(type ?? "")[0])).toEqual([
      ...nodeTypes,
    ]);
  });

  it("gives each edge type the endpoints of its pattern", () => {
    const table = rows(section("## 5."), 4).map(([type, from, to]) => ({
      type: quoted(type ?? "")[0],
      from: from === "any" ? "any" : quoted(from ?? ""),
      to: to === "any" ? "any" : quoted(to ?? ""),
    }));
    expect(table).toEqual(
      edgeTypes.map((type) =>
        type === "influence"
          ? { type, from: "any", to: "any" }
          : { type, from: [...endpointPatterns[type].from], to: [...endpointPatterns[type].to] },
      ),
    );
  });

  it("names the document statuses", () => {
    const status = rows(section("## 3."), 4).find(([property]) => property === "`status`");
    expect(quoted(status?.[3] ?? "").sort()).toEqual([...documentStatuses].sort());
  });

  it("recommends the domain's id pattern and platforms", () => {
    expect(section("### Ids")).toContain(`\`${recommendedIdPattern.source}\``);
    const nodes = section("## 4.");
    expect(quoted(nodes.match(/Recommended values for channels: ([^.]+)\./)?.[1] ?? "")).toEqual([
      ...recommendedChannelPlatforms,
    ]);
    expect(quoted(nodes.match(/For data stores: ([^.]+)\./)?.[1] ?? "")).toEqual([
      ...recommendedStorePlatforms,
    ]);
  });

  it("lists the palette", () => {
    const palette = section("### Colors").match(/share the palette: ([^.]+)\./)?.[1] ?? "";
    expect(quoted(palette)).toEqual([...paletteColors]);
  });

  it("lists every issue code with its severity", () => {
    const table = rows(section("## 9."), 3).map(([code, severity]) => [
      quoted(code ?? "")[0],
      severity,
    ]);
    expect(Object.fromEntries(table)).toEqual(severities);
  });

  it("limits a share link to the length the app warns at", () => {
    const handover = section("## 11.");
    expect(handover).toContain(`len(link) <= ${SHARE_WARN_CHARS}`);
    expect(handover).toContain(`${SHARE_WARN_CHARS.toLocaleString("en-US")} characters`);
  });
});

describe("complete example", () => {
  const example: FlowDocument = JSON.parse(
    section("## 12.").match(/```json\n([\s\S]*?)\n```/)?.[1] ?? "",
  );

  it("is a valid document without warnings", () => {
    const result = validateDocument(example);
    expect(result.valid).toBe(true);
    expect(result.issues).toEqual([]);
  });

  it("leaves positions out and uses recommended ids", () => {
    expect(example.nodes.filter((node) => node.position !== undefined)).toEqual([]);
    const groups = groupKinds.flatMap((kind) => groupsOf(example, kind));
    for (const element of [...example.nodes, ...example.edges, ...groups]) {
      expect(isRecommendedId(element.id)).toBe(true);
    }
  });

  it("gives every boundary and cluster a palette color of its own", () => {
    const colors = groupKinds.flatMap((kind) => groupsOf(example, kind).map(({ color }) => color));
    expect(colors.length).toBeGreaterThan(1);
    expect(colors.every(isPaletteColor)).toBe(true);
    expect(new Set(colors).size).toBe(colors.length);
  });
});

describe.each([
  ["llms.txt", llms],
  ["flowbraid-format.md", spec],
])("links in %s", (_name, text) => {
  it("point at a public file or a prerendered page", () => {
    const paths = sitePaths(text);
    expect(paths.length).toBeGreaterThan(0);
    for (const path of paths) {
      const target = /\.\w+$/.test(path)
        ? existsSync(publicFile(path.slice(1)))
        : prerenderPaths.includes(path);
      expect(target, path).toBe(true);
    }
  });
});

it("llms.txt links to the format specification", () => {
  expect(sitePaths(llms)).toContain("/flowbraid-format.md");
});
