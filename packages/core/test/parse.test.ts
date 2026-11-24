import { describe, expect, it } from "vitest";
import { parseDocument } from "../src";
import { makeDocument } from "./support";

describe("parseDocument", () => {
  it("reports invalid JSON", () => {
    const result = parseDocument("{");
    expect(result.valid).toBe(false);
    expect(result.document).toBeUndefined();
    expect(result.issues).toEqual([
      expect.objectContaining({ severity: "error", code: "invalid-json", path: [] }),
    ]);
  });

  it("validates parsed text", () => {
    const result = parseDocument(JSON.stringify(makeDocument()));
    expect(result.valid).toBe(true);
    expect(result.document).toEqual(makeDocument());
  });
});
