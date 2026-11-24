import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { rulesText, specPath } from "../../app/components/workspace/rules-copy";

const spec = readFileSync(new URL(`../../public${specPath}`, import.meta.url), "utf8");

describe("rulesText", () => {
  it("puts the site and its share page in the page's language before the specification", () => {
    const origin = "https://flowbraid.example";
    expect(rulesText(spec, { origin, pathname: "/ko/app" })).toBe(
      `> Copied from Flowbraid at ${origin}. Its share page is ${origin}/ko/share.\n\n${spec}`,
    );
    expect(rulesText(spec, { origin, pathname: "/app" })).toBe(
      `> Copied from Flowbraid at ${origin}. Its share page is ${origin}/share.\n\n${spec}`,
    );
  });

  it("copies the specification the site serves, which starts with its title", () => {
    expect(spec.startsWith("# Flowbraid document format\n")).toBe(true);
  });
});
