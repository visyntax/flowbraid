import {
  type FlowDocument,
  type FlowEdge,
  type FlowNode,
  formatIssuePath,
  type ValidationIssue,
} from "flowbraid";
import { useTranslation } from "react-i18next";
import { type ElementRef, isGroupRef } from "../graph/canvas-model";
import { WarningGlyph } from "../graph/glyphs";
import { issuesFor, issueText } from "../graph/issues";
import styles from "./element-detail.module.css";
import { ElementExtras } from "./element-extras";
import type { FlowElement } from "./element-facts";
import { EdgeEndpoints, NodeRelationships } from "./element-relationships";

/** The node or edge a reference points at, with its index in the document's array. */
export function findElement(
  doc: FlowDocument,
  target: ElementRef,
): { element: FlowElement; index: number } | undefined {
  if (isGroupRef(target)) return undefined;
  const list: readonly FlowElement[] = target.kind === "node" ? doc.nodes : doc.edges;
  const index = list.findIndex((candidate) => candidate.id === target.id);
  const element = list[index];
  return element ? { element, index } : undefined;
}

/** The validation warnings about the selected element, first in its body; nothing when none. */
export function IssuesSection({ issues }: { issues: readonly ValidationIssue[] }) {
  const { t } = useTranslation();
  if (issues.length === 0) return null;
  return (
    <section className={styles["element-issues"]} aria-labelledby="element-issues-title">
      <h3 id="element-issues-title">{t("warningsTitle")}</h3>
      <ul>
        {issues.map((issue) => (
          <li key={`${issue.code}:${formatIssuePath(issue.path)}`}>
            <WarningGlyph count={1} className={styles["issue-glyph"]} />
            <span>{issueText(issue, t)}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

/**
 * Everything the document records about the element, after what the header shows: validation
 * warnings first, then relationships, events, notes, snippets, links, tags and metadata. Empty
 * sections are left out.
 */
export function ElementBody({
  doc,
  target,
  element,
  index,
  issues,
  onSelect,
}: {
  doc: FlowDocument;
  target: ElementRef;
  element: FlowElement;
  index: number;
  issues: readonly ValidationIssue[];
  onSelect: (target: ElementRef) => void;
}) {
  const node = target.kind === "node" ? (element as FlowNode) : undefined;
  const edge = target.kind === "edge" ? (element as FlowEdge) : undefined;

  return (
    <div className={styles["element-body"]}>
      <IssuesSection issues={issuesFor(issues, node ? "nodes" : "edges", index)} />
      {node ? <NodeRelationships node={node} doc={doc} onSelect={onSelect} /> : null}
      {edge ? <EdgeEndpoints edge={edge} doc={doc} onSelect={onSelect} /> : null}
      <ElementExtras element={element} kind={target.kind} />
    </div>
  );
}
