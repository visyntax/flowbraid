import { describe, expect, it } from "vitest";
import { type JsonSpan, type JsonStop, readJsonSpans, spanAt, textPosition } from "../src";
import { commerceExample, settlementExample } from "./fixtures";

function parses(text: string): boolean {
  try {
    JSON.parse(text);
    return true;
  } catch {
    return false;
  }
}

/** Where reading the text stops, or "readable". */
function stopOf(text: string): number | "readable" {
  const reading = readJsonSpans(text);
  return reading.readable ? "readable" : reading.stop;
}

function rootOf(text: string): JsonSpan {
  const reading = readJsonSpans(text);
  if (!reading.readable) throw new Error(`not readable: ${text}`);
  return reading.root;
}

describe("readJsonSpans", () => {
  it("takes the texts JSON.parse takes", () => {
    const texts = [
      "0",
      "-0",
      "1.5e-3",
      "1E+2",
      "123",
      "true",
      "false",
      "null",
      '""',
      '"\\u00e9\\n\\t\\"\\\\\\/"',
      '"\u2028\u2029"',
      '"\\uD800"',
      '"한글"',
      "{}",
      "[]",
      " \t\r\n{ } \n",
      '{"a":1,"a":2}',
      '{"__proto__":1}',
      "[[],{}]",
      '{"a": [1, {"b": null}], "c": "d"}',
    ];
    for (const text of texts) {
      expect(parses(text), text).toBe(true);
      expect(stopOf(text), text).toBe("readable");
    }
  });

  it("refuses the texts JSON.parse refuses, stopping where reading cannot go on", () => {
    const cases: [text: string, stop: number][] = [
      ["", 0],
      ["   ", 3],
      ["{", 1],
      ["[", 1],
      ["}", 0],
      ["{} x", 3],
      ["{}}", 2],
      ["[1,]", 3],
      ['{"a":1,}', 7],
      ['{"a" 1}', 5],
      ['{"a":}', 5],
      ["{,}", 1],
      ["{a:1}", 1],
      ["[1 2]", 3],
      ["01", 1],
      ["-", 1],
      ["-a", 1],
      ["1.", 2],
      [".5", 0],
      ["1e", 2],
      ["1e+", 3],
      ["+1", 0],
      ["tru", 3],
      ["trUe", 2],
      ["nulll", 4],
      ["NaN", 0],
      ["'a'", 0],
      ['"a', 2],
      ['"a\nb"', 2],
      ['"\\x"', 2],
      ['"\\u12G4"', 5],
      ['"\\u12', 5],
      ["\uFEFF{}", 0],
      ["\u00A0{}", 0],
      ['{"a":1}\u000B', 7],
      ['{"a":1} // note', 8],
    ];
    for (const [text, stop] of cases) {
      expect(parses(text), JSON.stringify(text)).toBe(false);
      expect(stopOf(text), JSON.stringify(text)).toBe(stop);
    }
  });

  it("says what the text needed where reading stopped", () => {
    const cases: [text: string, stop: number, why: JsonStop][] = [
      ["", 0, { reason: "value" }],
      ["[1,]", 3, { reason: "value" }],
      ['{"a":}', 5, { reason: "value" }],
      ["tru", 3, { reason: "value" }],
      ["'a'", 0, { reason: "value" }],
      ["{", 1, { reason: "key" }],
      ['{"a":1,}', 7, { reason: "key" }],
      ["{a:1}", 1, { reason: "key" }],
      ['{"a" 1}', 5, { reason: "colon" }],
      ["[1 2]", 3, { reason: "comma-or-close", closer: "]" }],
      ['{"a":1 "b":2}', 7, { reason: "comma-or-close", closer: "}" }],
      ['[{"a":1}', 8, { reason: "comma-or-close", closer: "]" }],
      ['"a', 2, { reason: "string" }],
      ['{"a\nb":1}', 3, { reason: "string" }],
      ['"\\x"', 2, { reason: "escape" }],
      ['"\\u12G4"', 5, { reason: "escape" }],
      ["-", 1, { reason: "number" }],
      ["1.", 2, { reason: "number" }],
      ["1e+", 3, { reason: "number" }],
      ["{} x", 3, { reason: "end" }],
      ["01", 1, { reason: "end" }],
    ];
    for (const [text, stop, why] of cases) {
      expect(readJsonSpans(text), JSON.stringify(text)).toEqual({ readable: false, stop, ...why });
    }
  });

  it("reads nesting as deep as JSON.parse takes", () => {
    const depth = 100_000;
    const text = `${"[".repeat(depth)}${"]".repeat(depth)}`;
    expect(parses(text)).toBe(true);
    expect(stopOf(text)).toBe("readable");
    // One bracket fewer to open: the last one to close is left over.
    expect(parses(text.slice(1))).toBe(false);
    expect(stopOf(text.slice(1))).toBe(2 * (depth - 1));
  });

  it("agrees with JSON.parse on documents with a few characters changed", () => {
    // Xorshift from a fixed seed, so that a failure repeats.
    let state = 2_463_534_242;
    const random = (below: number) => {
      state ^= state << 13;
      state ^= state >>> 17;
      state ^= state << 5;
      return (state >>> 0) % below;
    };
    const characters = '{}[]",:.-+eE0129tfnul \n\t\\/';
    const sources = [JSON.stringify(settlementExample, null, 2), JSON.stringify(commerceExample)];
    let refused = 0;
    for (let round = 0; round < 1500; round += 1) {
      let text = sources[round % sources.length] ?? "";
      for (let edit = random(3); edit >= 0; edit -= 1) {
        const at = random(text.length + 1);
        const char = characters[random(characters.length)] ?? "";
        const kind = random(3);
        if (kind === 0) text = text.slice(0, at) + text.slice(at + 1);
        else if (kind === 1) text = text.slice(0, at) + char + text.slice(at);
        else text = text.slice(0, at) + char + text.slice(at + 1);
      }
      const readable = stopOf(text) === "readable";
      expect(readable, text).toBe(parses(text));
      if (!readable) refused += 1;
    }
    // Both kinds of text were tried.
    expect(refused).toBeGreaterThan(300);
    expect(refused).toBeLessThan(1500);
  });

  it("keeps where each value and each property's key is", () => {
    const texts = [JSON.stringify(settlementExample, null, 2), JSON.stringify(settlementExample)];
    for (const text of texts) {
      const visit = (span: JsonSpan, value: unknown, key?: string) => {
        expect(JSON.parse(text.slice(span.start, span.end))).toEqual(value);
        if (key === undefined) expect(span.keyStart).toBeUndefined();
        else expect(text.startsWith(JSON.stringify(key), span.keyStart)).toBe(true);
        const keys = [...(span.children?.keys() ?? [])];
        if (Array.isArray(value)) expect(keys).toEqual(value.map((_, index) => index));
        else if (typeof value === "object" && value !== null) {
          expect(keys.toSorted()).toEqual(Object.keys(value).toSorted());
        } else expect(span.children).toBeUndefined();
        for (const [childKey, child] of span.children ?? []) {
          const childValue = (value as Record<string | number, unknown>)[childKey];
          visit(child, childValue, typeof childKey === "string" ? childKey : undefined);
        }
      };
      visit(rootOf(text), JSON.parse(text));
    }
  });

  it("keeps the last value of a key that comes twice, as JSON.parse does", () => {
    const text = '{"a": {"b": 1}, "a": {"c": 2}}';
    const root = rootOf(text);
    const second = spanAt(root, ["a"]);
    expect(second).toMatchObject({
      start: text.indexOf('{"c"'),
      keyStart: text.lastIndexOf('"a"'),
    });
    // The first value's properties went with it.
    expect(spanAt(root, ["a", "b"])).toBe(second);
  });
});

describe("spanAt", () => {
  const text = '{"nodes": [{"id": "a"}, {"id": "b", "position": {"x": 1}}]}';
  const root = rootOf(text);
  const nodes = spanAt(root, ["nodes"]);
  const second = spanAt(root, ["nodes", 1]);
  const position = spanAt(root, ["nodes", 1, "position"]);

  it("finds the value at the path", () => {
    expect(spanAt(root, [])).toBe(root);
    expect(nodes).toMatchObject({ start: text.indexOf("["), keyStart: text.indexOf('"nodes"') });
    expect(second).toMatchObject({ start: text.indexOf('{"id": "b"'), end: text.length - 2 });
    expect(second.keyStart).toBeUndefined();
    expect(spanAt(root, ["nodes", 1, "id"])).toMatchObject({
      start: text.indexOf('"b"'),
      end: text.indexOf('"b"') + 3,
      keyStart: text.lastIndexOf('"id"'),
    });
    expect(position).toMatchObject({
      start: text.indexOf('{"x"'),
      keyStart: text.indexOf('"position"'),
    });
  });

  it("stops at the closest value the text has", () => {
    expect(spanAt(root, ["nodes", 1, "name"])).toBe(second);
    expect(spanAt(root, ["nodes", 1, "position", "y"])).toBe(position);
    expect(spanAt(root, ["nodes", 5])).toBe(nodes);
    expect(spanAt(root, ["nodes", "1"])).toBe(nodes);
    expect(spanAt(root, ["edges", 0, "from"])).toBe(root);
  });
});

describe("textPosition", () => {
  it("counts lines and columns from 1", () => {
    const text = '{\n  "이름": 1,\n  "b": 2\n}';
    expect(textPosition(text, 0)).toEqual({ line: 1, column: 1 });
    // A line's own "\n" is on that line.
    expect(textPosition(text, 1)).toEqual({ line: 1, column: 2 });
    expect(textPosition(text, 2)).toEqual({ line: 2, column: 1 });
    expect(textPosition(text, text.indexOf('"b"'))).toEqual({ line: 3, column: 3 });
    expect(textPosition(text, text.length)).toEqual({ line: 4, column: 2 });
  });
});
