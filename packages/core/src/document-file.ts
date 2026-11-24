import type { FlowDocument } from "./document";
import type { ValidationIssue } from "./issues";
import { parseDocument } from "./validate";

/** Why a file's text is not taken as a document. */
export type DocumentFileFailure =
  | { kind: "not-json" }
  /** JSON that is not an object, or whose `format` is missing or another one. */
  | { kind: "not-flowbraid" }
  | { kind: "unsupported-version"; version: number; supported: readonly number[] }
  /** A Flowbraid document that breaks the format: its structure and reference errors. */
  | { kind: "invalid"; issues: ValidationIssue[] };

export type DocumentFileResult =
  | { document: FlowDocument; failure: undefined }
  | { document: undefined; failure: DocumentFileFailure };

// Characters Windows refuses in file names; the control characters are checked apart.
const refusedCharacters = '\\/:*?"<>|';

/**
 * The file name for a document: its name as the list shows it, with the characters file systems
 * refuse turned into spaces, runs of spaces made one and the ends trimmed of spaces and dots, plus
 * ".json". Without a name, or with nothing left of it, it is the list's `untitled` name.
 */
export function documentFileName(name: string | undefined, untitled: string): string {
  const cleaned = Array.from(name ?? "", (char) => {
    const code = char.charCodeAt(0);
    return code < 0x20 || code === 0x7f || refusedCharacters.includes(char) ? " " : char;
  })
    .join("")
    .replace(/\s+/g, " ")
    .replace(/^[\s.]+|[\s.]+$/g, "");
  return `${cleaned || untitled}.json`;
}

/** The file's text: the document as the code view shows it, with a final newline. */
export function documentFileText(document: FlowDocument): string {
  return `${JSON.stringify(document, null, 2)}\n`;
}

function failureOf(errors: ValidationIssue[]): DocumentFileFailure {
  if (errors.some((issue) => issue.code === "invalid-json")) return { kind: "not-json" };
  if (errors.some((issue) => issue.path.length === 0 || issue.path[0] === "format")) {
    return { kind: "not-flowbraid" };
  }
  // A later version may be laid out differently, so its other errors say nothing.
  for (const issue of errors) {
    if (issue.code === "unsupported-version") {
      return { kind: "unsupported-version", version: issue.version, supported: issue.supported };
    }
  }
  return { kind: "invalid", issues: errors };
}

/**
 * Reads a file's text as a document. Only a document the format calls valid is taken: structure
 * and reference errors refuse it, and semantic warnings do not. The document is the parsed value
 * itself, so its properties keep the file's order.
 */
export function readDocumentFile(text: string): DocumentFileResult {
  const result = parseDocument(text);
  if (result.valid && result.document) return { document: result.document, failure: undefined };
  const errors = result.issues.filter((issue) => issue.severity === "error");
  return { document: undefined, failure: failureOf(errors) };
}
