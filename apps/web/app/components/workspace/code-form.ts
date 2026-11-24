import {
  type FlowDocument,
  type JsonReading,
  type JsonStop,
  parseDocument,
  readJsonSpans,
  spanAt,
  textPosition,
  type ValidationIssue,
} from "flowbraid";

/**
 * The text the code modal opens with: the document as the code view shows it. The modal edits the
 * whole document as this text. Typing never changes the document; saving checks the text
 * (`checkCode`) and applies the document it holds as one edit.
 */
export function documentCode(doc: FlowDocument): string {
  return JSON.stringify(doc, null, 2);
}

/** A problem the check found, and where it is in the text. */
export type CodeProblem = {
  issue: ValidationIssue;
  /**
   * The part of the text it is about, as offsets: the value the issue's path points at, from its
   * key when it is a property's, or else the closest value on the way there that the text has,
   * such as the object that lacks a missing property. In a text that is not JSON, both are where
   * reading stopped.
   */
  start: number;
  end: number;
  /** The 1-based line and column of `start`. */
  line: number;
  column: number;
  /** For a text that is not JSON, what it needed where reading stopped. */
  syntax?: JsonStop;
};

/** What saving the text would do. */
export type CodeCheck =
  /** The text holds the document as it is: there is nothing to save. */
  | { kind: "unchanged" }
  /** Errors keep the text from being saved. Warnings can come with them. */
  | { kind: "errors"; problems: CodeProblem[] }
  /** Only warnings, which do not keep the document from being saved. */
  | { kind: "warnings"; document: FlowDocument; problems: CodeProblem[] }
  /** No problems. */
  | { kind: "clean"; document: FlowDocument };

function locate(text: string, reading: JsonReading, issue: ValidationIssue): CodeProblem {
  if (!reading.readable) {
    // Only `invalid-json` comes from a text that is not JSON.
    const syntax: JsonStop =
      reading.reason === "comma-or-close"
        ? { reason: reading.reason, closer: reading.closer }
        : { reason: reading.reason };
    const at = reading.stop;
    return { issue, start: at, end: at, ...textPosition(text, at), syntax };
  }
  const span = spanAt(reading.root, issue.path);
  const start = span.keyStart ?? span.start;
  return { issue, start, end: span.end, ...textPosition(text, start) };
}

/**
 * The first node, in `next`'s order, that `doc` does not have: one the text added, or one whose id
 * it changed. Saving brings it into sight, as the canvas does not move on its own.
 */
export function firstAddedNode(doc: FlowDocument, next: FlowDocument): string | undefined {
  const ids = new Set(doc.nodes.map((node) => node.id));
  return next.nodes.find((node) => !ids.has(node.id))?.id;
}

const openingFence = /^\s*`{3,}[\w+-]*\s*$/;
const closingFence = /^\s*`{3,}\s*$/;

/**
 * The text with one Markdown code fence around all of it blanked out. A model's whole answer, or
 * its output copied from a terminal, brings the fence along. Only when the first and the last line
 * that are not blank are fences, the opening one with or without a language, do both become spaces
 * of the same length, so the lines and columns of the rest stay. Other text comes back as it is.
 */
export function withoutFence(text: string): string {
  const lines = text.split("\n");
  const first = lines.findIndex((line) => line.trim() !== "");
  const last = lines.findLastIndex((line) => line.trim() !== "");
  const opening = lines[first];
  const closing = lines[last];
  if (first === last || opening === undefined || closing === undefined) return text;
  if (!openingFence.test(opening) || !closingFence.test(closing)) return text;
  // A CRLF line keeps its carriage return.
  const blank = (line: string) => line.replace(/[^\r]/g, " ");
  lines[first] = blank(opening);
  lines[last] = blank(closing);
  return lines.join("\n");
}

/**
 * Checks the text as saving it does: as JSON, then against the document format, taking what a
 * JSON file import takes, except that one code fence around the whole text is read past
 * (`withoutFence`). A text that holds the document as it is, only laid out differently, changes
 * nothing; one that reorders properties does, as the order is kept. Problems come errors first,
 * then warnings, each in the order of the text.
 */
export function checkCode(doc: FlowDocument, text: string): CodeCheck {
  if (text === documentCode(doc)) return { kind: "unchanged" };
  const source = withoutFence(text);
  const result = parseDocument(source);
  if (result.document && JSON.stringify(result.document) === JSON.stringify(doc)) {
    return { kind: "unchanged" };
  }
  const reading = readJsonSpans(source);
  const rank = (problem: CodeProblem) => (problem.issue.severity === "error" ? 0 : 1);
  const problems = result.issues
    .map((issue) => locate(source, reading, issue))
    .sort((a, b) => rank(a) - rank(b) || a.start - b.start);
  if (!result.valid || !result.document) return { kind: "errors", problems };
  return problems.length > 0
    ? { kind: "warnings", document: result.document, problems }
    : { kind: "clean", document: result.document };
}
