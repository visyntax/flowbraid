import {
  type ChangeKind,
  carriesEvents,
  type EdgeType,
  type NodeType,
  type ValidationIssue,
} from "flowbraid";
import type { TFunction } from "i18next";
import { changeKeys } from "./change-text";

export type KindKey = "application" | Exclude<NodeType, "app">;

export function kindKey(kind: NodeType): KindKey {
  return kind === "app" ? "application" : kind;
}

/** What an element carries beyond its core properties; read by the flags, the peek and the panel. */
export type ElementExtras = {
  description: string | undefined;
  tags: readonly string[];
  hasNotes: boolean;
  snippetCount: number;
  linkCount: number;
  /** Number of validation issues whose path points at this element. */
  warnings: number;
};

/** How an element differs in the comparison the canvas draws. */
type ChangeSummary = { change?: { kind: ChangeKind } | undefined };

export type NodeSummary = {
  kind: NodeType;
  name: string;
  external: boolean;
  boundary?: { name: string } | undefined;
  cluster?: { name: string } | undefined;
} & ChangeSummary &
  Partial<ElementExtras>;

/** How the element differs, read right after its name, as the first thing that sets it apart. */
function changeText(element: ChangeSummary, t: TFunction): string[] {
  return element.change ? [t(changeKeys[element.change.kind])] : [];
}

function extrasText(element: Partial<ElementExtras>, t: TFunction): string[] {
  return element.warnings ? [t("warningsAvailable", { count: element.warnings })] : [];
}

/** Text used for node accessibility labels. */
export function describeNode(node: NodeSummary, t: TFunction): string {
  const parts = [
    t("nodeAria", { kind: t(kindKey(node.kind)), name: node.name }),
    ...changeText(node, t),
  ];
  if (node.boundary) parts.push(t("inBoundary", { name: node.boundary.name }));
  if (node.cluster) parts.push(t("inCluster", { name: node.cluster.name }));
  if (node.external) parts.push(t("external"));
  parts.push(...extrasText(node, t));
  return parts.join(", ");
}

export type EdgeSummary = {
  kind: EdgeType;
  fromName: string;
  toName: string;
  events: readonly string[] | undefined;
} & ChangeSummary &
  Partial<ElementExtras>;

/** Text used for edge accessibility labels. */
export function describeEdge(edge: EdgeSummary, t: TFunction): string {
  const parts = [
    t("edgeAria", { type: t(edge.kind), from: edge.fromName, to: edge.toName }),
    ...changeText(edge, t),
  ];
  // Only message edges carry events by the format; an edge of another type that lists them anyway
  // is only reported through the warning count below, as everywhere else in the UI.
  if (edge.events && carriesEvents(edge.kind)) {
    parts.push(`${t("events")}: ${edge.events.join(", ")}`);
  }
  parts.push(...extrasText(edge, t));
  return parts.join(", ");
}

export type BoundarySummary = {
  name: string;
  members: readonly string[];
  issues: readonly ValidationIssue[];
} & ChangeSummary;

/** Text used for the accessibility label of a boundary's name tab. */
export function describeBoundary(boundary: BoundarySummary, t: TFunction): string {
  const parts = [
    t("boundaryAria", { name: boundary.name }),
    ...changeText(boundary, t),
    t("boundaryMembers", { count: boundary.members.length }),
  ];
  parts.push(...extrasText({ warnings: boundary.issues.length }, t));
  return parts.join(", ");
}
