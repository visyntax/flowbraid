import type { IssuePath } from "./issues";

/**
 * Where a JSON value sits in the text it was read from, as offsets into the text: from its first
 * character to just after its last.
 */
export type JsonSpan = {
  start: number;
  end: number;
  /** For the value of an object's property, where the property's key starts: its opening quote. */
  keyStart?: number;
  /**
   * An object's values by key, or an array's by index. A key that comes twice keeps its last
   * value, as `JSON.parse` does.
   */
  children?: Map<string | number, JsonSpan>;
};

/**
 * What the text needed where reading stopped: a comma or the end of the object or array open
 * there, a property name in double quotes, a colon after it, a value, the end of a string, a
 * valid escape after a backslash, the rest of a number, or its own end after the JSON.
 */
export type JsonStop =
  | { reason: "comma-or-close"; closer: "}" | "]" }
  | { reason: "key" | "colon" | "value" | "string" | "escape" | "number" | "end" };

/**
 * A text read as JSON: where its values are, or, for a text `JSON.parse` refuses, where reading
 * stopped and why. That is the first character that cannot continue the text, or the text's length
 * when the text ends too early.
 */
export type JsonReading =
  | { readable: true; root: JsonSpan }
  | ({ readable: false; stop: number } & JsonStop);

/** JSON's whitespace. Other spaces, a byte order mark among them, are not. */
const whitespace = new Set([" ", "\t", "\n", "\r"]);
/** What a backslash may escape besides `u`, which takes four hex digits. */
const escapes = new Set(['"', "\\", "/", "b", "f", "n", "r", "t"]);

function isWhitespace(char: string | undefined): boolean {
  return char !== undefined && whitespace.has(char);
}

function isDigit(char: string | undefined): boolean {
  return char !== undefined && char >= "0" && char <= "9";
}

function isHexDigit(char: string | undefined): boolean {
  return char !== undefined && /^[0-9a-fA-F]$/.test(char);
}

/** An object or an array whose end is still to come: the key or index its next value takes. */
type Container = {
  span: JsonSpan;
  closer: "}" | "]";
  /** An object's key, or an array's index. */
  key: string | number;
  /** Where an object's key starts. */
  keyStart?: number;
};

/**
 * Reads `text` as JSON. It takes and refuses the texts `JSON.parse` does, but keeps where each
 * value is instead of the values. Objects and arrays still open are kept in a list instead of
 * recursion, so a text nested as deeply as `JSON.parse` takes is read too.
 */
export function readJsonSpans(text: string): JsonReading {
  let at = 0;
  const skipWhitespace = () => {
    while (isWhitespace(text[at])) at += 1;
  };

  // Each reader moves past what it reads and says whether it was well formed. When it was not,
  // `at` is where reading stopped and `why` says what was needed there.
  let why: JsonStop = { reason: "value" };
  const fail = (stop: JsonStop) => {
    why = stop;
    return false;
  };
  const stopped = (): JsonReading => ({ readable: false, stop: at, ...why });

  const readString = (): boolean => {
    at += 1;
    for (let char = text[at]; char !== '"'; char = text[at]) {
      // The text ended, or a control character came, which must be escaped.
      if (char === undefined || char < " ") return fail({ reason: "string" });
      at += 1;
      if (char !== "\\") continue;
      const escaped = text[at];
      if (escaped === "u") {
        for (let digit = 1; digit <= 4; digit += 1) {
          if (!isHexDigit(text[at + digit])) {
            at += digit;
            return fail({ reason: "escape" });
          }
        }
        at += 5;
      } else if (escaped !== undefined && escapes.has(escaped)) {
        at += 1;
      } else {
        return fail({ reason: "escape" });
      }
    }
    at += 1;
    return true;
  };
  const readDigits = (): boolean => {
    if (!isDigit(text[at])) return fail({ reason: "number" });
    while (isDigit(text[at])) at += 1;
    return true;
  };
  const readNumber = (): boolean => {
    if (text[at] === "-") at += 1;
    // A leading zero is the whole integer part.
    if (text[at] === "0") at += 1;
    else if (!readDigits()) return false;
    if (text[at] === ".") {
      at += 1;
      if (!readDigits()) return false;
    }
    if (text[at] === "e" || text[at] === "E") {
      at += 1;
      if (text[at] === "+" || text[at] === "-") at += 1;
      if (!readDigits()) return false;
    }
    return true;
  };
  const readWord = (word: string): boolean => {
    for (const char of word) {
      if (text[at] !== char) return fail({ reason: "value" });
      at += 1;
    }
    return true;
  };
  /** A string, a number, `true`, `false` or `null`, which `char` starts. */
  const readScalar = (char: string | undefined): boolean => {
    if (char === '"') return readString();
    if (char === "-" || isDigit(char)) return readNumber();
    if (char === "t") return readWord("true");
    if (char === "f") return readWord("false");
    if (char === "n") return readWord("null");
    return fail({ reason: "value" });
  };
  /** An object's key and the colon after it; the key becomes the one the next value takes. */
  const readKey = (container: Container): boolean => {
    skipWhitespace();
    const keyStart = at;
    if (text[at] !== '"') return fail({ reason: "key" });
    if (!readString()) return false;
    container.key = JSON.parse(text.slice(keyStart, at)) as string;
    container.keyStart = keyStart;
    skipWhitespace();
    if (text[at] !== ":") return fail({ reason: "colon" });
    at += 1;
    return true;
  };

  const open: Container[] = [];
  for (;;) {
    // A value: a scalar, or an object or an array, which stays open until its end comes.
    skipWhitespace();
    const start = at;
    const char = text[at];
    let value: JsonSpan;
    if (char === "{" || char === "[") {
      at += 1;
      const container: Container =
        char === "{"
          ? { span: { start, end: start, children: new Map() }, closer: "}", key: "" }
          : { span: { start, end: start, children: new Map() }, closer: "]", key: 0 };
      skipWhitespace();
      if (text[at] !== container.closer) {
        if (char === "{" && !readKey(container)) return stopped();
        open.push(container);
        continue;
      }
      at += 1;
      container.span.end = at;
      value = container.span;
    } else {
      if (!readScalar(char)) return stopped();
      value = { start, end: at };
    }
    // The value is complete and goes into the innermost open container. When that container's
    // end follows, the container is a complete value in turn.
    for (;;) {
      const container = open.at(-1);
      if (container === undefined) {
        skipWhitespace();
        if (at === text.length) return { readable: true, root: value };
        fail({ reason: "end" });
        return stopped();
      }
      if (container.keyStart !== undefined) value.keyStart = container.keyStart;
      container.span.children?.set(container.key, value);
      skipWhitespace();
      if (text[at] === ",") {
        at += 1;
        if (typeof container.key === "number") container.key += 1;
        else if (!readKey(container)) return stopped();
        break;
      }
      if (text[at] !== container.closer) {
        fail({ reason: "comma-or-close", closer: container.closer });
        return stopped();
      }
      at += 1;
      container.span.end = at;
      value = container.span;
      open.pop();
    }
  }
}

/**
 * Where the value at `path` is in a text read as JSON, or else the closest value on the way to it
 * that the text has, such as the object that lacks a missing property.
 */
export function spanAt(root: JsonSpan, path: IssuePath): JsonSpan {
  let span = root;
  for (const segment of path) {
    const child = span.children?.get(segment);
    if (child === undefined) break;
    span = child;
  }
  return span;
}

/**
 * The 1-based line and column of `offset` in `text`. Lines end at "\n", and columns count UTF-16
 * code units.
 */
export function textPosition(text: string, offset: number): { line: number; column: number } {
  let line = 1;
  let lineStart = 0;
  for (
    let index = text.indexOf("\n");
    index !== -1 && index < offset;
    index = text.indexOf("\n", index + 1)
  ) {
    line += 1;
    lineStart = index + 1;
  }
  return { line, column: offset - lineStart + 1 };
}
