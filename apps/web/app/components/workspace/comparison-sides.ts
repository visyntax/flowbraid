import type { FlowDocument } from "flowbraid";
import type { StoredSnapshot } from "./snapshot-store";

/** What the shown document is compared with: one of its snapshots, or another document. */
export type ComparisonTarget = { kind: "snapshot"; id: string } | { kind: "document"; id: string };

/** The workspace's comparison: the document it was started on and what it is compared with. */
export type Comparing = { documentId: string; target: ComparisonTarget };

/**
 * One side of a comparison with the document it holds: a snapshot of the shown document, or a
 * document of the workspace as edited so far, the shown one included.
 */
export type ComparisonSide =
  | { kind: "snapshot"; snapshot: StoredSnapshot; document: FlowDocument }
  | { kind: "document"; id: string; document: FlowDocument };

/** The earlier and the later side of a comparison. */
export type ComparisonSides = { before: ComparisonSide; after: ComparisonSide };

/**
 * The earlier and the later of the shown document and another one it is compared with. A planned
 * document is the later, the plan for the other. When both are planned or neither is, the other
 * document is the earlier and the shown one the later, as a snapshot is earlier than the document
 * as it is now.
 */
export function comparisonOrder<T extends { readonly document: FlowDocument }>(
  shown: T,
  other: T,
): { before: T; after: T } {
  const planned = (side: T) => side.document.status === "planned";
  return planned(other) && !planned(shown)
    ? { before: shown, after: other }
    : { before: other, after: shown };
}

/**
 * The sides of comparing the shown document with `target`: a snapshot is the earlier side and the
 * shown document the later; another of `documents` takes the side `comparisonOrder` gives it.
 * Undefined while the target is not there: a snapshot not read yet or deleted, a deleted document,
 * or the shown document itself.
 */
export function comparisonSides(
  shown: { id: string; document: FlowDocument },
  target: ComparisonTarget,
  snapshots: readonly StoredSnapshot[] | undefined,
  documents: readonly { id: string; document: FlowDocument }[],
): ComparisonSides | undefined {
  const current: ComparisonSide = { kind: "document", id: shown.id, document: shown.document };
  if (target.kind === "snapshot") {
    const snapshot = snapshots?.find((each) => each.id === target.id);
    if (!snapshot) return undefined;
    return { before: { kind: "snapshot", snapshot, document: snapshot.document }, after: current };
  }
  const other = documents.find((entry) => entry.id === target.id);
  if (!other || other.id === shown.id) return undefined;
  return comparisonOrder<ComparisonSide>(current, {
    kind: "document",
    id: other.id,
    document: other.document,
  });
}
