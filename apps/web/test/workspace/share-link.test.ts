import { type FlowDocument, makeDocumentLink, readDocumentLink } from "flowbraid";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  makeShareAddress,
  SHARE_MAX_CHARS,
  SHARE_WARN_CHARS,
} from "../../app/components/workspace/share-link";
import { settlementExample } from "../../app/samples/settlement";

const page = "https://flowbraid.example/ko/share";

/** The settlement sample with `length` letters of notes that barely compress, which lengthen its link. */
function withNotes(length: number): FlowDocument {
  // mulberry32, seeded: a plain linear congruential generator repeats in cycles deflate packs away.
  let state = 7;
  const next = () => {
    state = (state + 0x6d2b79f5) | 0;
    let mixed = Math.imul(state ^ (state >>> 15), 1 | state);
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed;
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
  };
  const letters: string[] = [];
  for (let index = 0; index < length; index += 1) {
    letters.push(String.fromCharCode(97 + Math.floor(next() * 26)));
  }
  return { ...settlementExample, notes: letters.join("") };
}

describe("makeShareAddress", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("puts the compressed link after the page, and the address reads back as the document", async () => {
    const made = await makeShareAddress(settlementExample, page);
    expect(made.kind).toBe("made");
    if (made.kind !== "made") return;
    expect(made.address.startsWith(`${page}#deflate=`)).toBe(true);
    expect(made.long).toBe(false);
    const read = await readDocumentLink(new URL(made.address).hash);
    expect(read?.document).toStrictEqual(settlementExample);
  });

  it(`calls an address over ${SHARE_WARN_CHARS} characters long, and still makes it`, async () => {
    for (const length of [10_000, 30_000]) {
      const made = await makeShareAddress(withNotes(length), page);
      expect(made.kind).toBe("made");
      if (made.kind !== "made") continue;
      expect(made.long).toBe(made.address.length > SHARE_WARN_CHARS);
    }
    const short = await makeShareAddress(withNotes(10_000), page);
    expect(short.kind === "made" && !short.long).toBe(true);
    const long = await makeShareAddress(withNotes(30_000), page);
    expect(long.kind === "made" && long.long).toBe(true);
  });

  it(`refuses an address over ${SHARE_MAX_CHARS} characters that the link itself would allow`, async () => {
    const doc = withNotes(200_000);
    expect((await makeDocumentLink(doc)).kind).toBe("made");
    expect(await makeShareAddress(doc, page)).toStrictEqual({ kind: "too-large" });
  });

  it("refuses what the link module refuses", async () => {
    const huge = { ...settlementExample, notes: "a".repeat(9 * 1024 * 1024) };
    expect(await makeShareAddress(huge, page)).toStrictEqual({ kind: "too-large" });
    vi.stubGlobal("CompressionStream", undefined);
    expect(await makeShareAddress(settlementExample, page)).toStrictEqual({
      kind: "unsupported-browser",
    });
  });
});
