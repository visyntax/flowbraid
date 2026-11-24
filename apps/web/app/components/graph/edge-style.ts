import type { ChangeKind, EdgeType } from "flowbraid";

/** Size of the arrowhead at the end of an edge. */
export const ARROW_LENGTH = 10;
export const ARROW_HALF_WIDTH = 4.5;

/**
 * Line color of an edge. While the canvas draws a comparison, an added or a removed edge takes the
 * color of how it differs; a changed edge keeps the plain color, its chip carries the mark. The
 * canvas and the guide's drawings share it, so a drawing of an edge looks like the edge on the
 * canvas.
 */
export function strokeFor(change?: ChangeKind): string {
  switch (change) {
    case "added":
      return "var(--change-added)";
    case "removed":
      return "var(--change-removed)";
    default:
      return "var(--ink-muted)";
  }
}

/** Influence edges are dotted; the other edges are solid, and dashed while comparing when added. */
export function dashFor(kind: EdgeType, change?: ChangeKind): string | undefined {
  if (kind === "influence") return "2 7";
  return change === "added" ? "8 6" : undefined;
}
