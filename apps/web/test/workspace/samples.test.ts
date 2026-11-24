import { describe, expect, it } from "vitest";
import { addressedSample, publicSamples } from "../../app/components/workspace/samples";
import { peekKeyboardFocusExample, peekLabelGroupsExample } from "../../app/samples/peek-review";

describe("addressed sample", () => {
  it("is the sample the address names after #, or else the first one", () => {
    const shown = (hash: string) => addressedSample(publicSamples, hash).id;
    expect(shown("#tracking")).toBe("tracking");
    expect(shown("#commerce-v2")).toBe("commerce-v2");
    for (const hash of ["", "#", "#foo", "tracking", "#Tracking", "#peek-label-groups"]) {
      expect(shown(hash)).toBe("settlement");
    }
  });
});

describe("public samples", () => {
  it("lists the samples in order, a plan after its document, without the peek checks", () => {
    expect(publicSamples.map(({ id }) => id)).toEqual([
      "settlement",
      "tracking",
      "commerce",
      "commerce-v2",
      "inventory",
    ]);
    expect(publicSamples.map(({ document }) => document.status ?? "applied")).toEqual([
      "applied",
      "applied",
      "applied",
      "planned",
      "applied",
    ]);
    const documents = publicSamples.map(({ document }) => document);
    expect(documents).not.toContain(peekLabelGroupsExample);
    expect(documents).not.toContain(peekKeyboardFocusExample);
  });
});
