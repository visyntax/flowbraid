import type { FlowDocument, FlowEdge, FlowNode } from "flowbraid";
import { useTranslation } from "react-i18next";
import type { ElementRef } from "../graph/canvas-model";
import { ColorSwatch } from "../graph/color-swatch";
import { groupText } from "../graph/group-text";
import styles from "./element-detail.module.css";
import { type FlowElement, NodeFacts } from "./element-facts";
import { groupOfNode } from "./group-detail";
import panelStyles from "./panel.module.css";

/** An element's heading in the panel: a node's name, or an edge's end names joined by an arrow. */
export function elementTitle(doc: FlowDocument, target: ElementRef, element: FlowElement): string {
  if (target.kind === "node") return (element as FlowNode).name;
  const edge = element as FlowEdge;
  const names = new Map(doc.nodes.map((node) => [node.id, node.name]));
  return `${names.get(edge.from) ?? edge.from} → ${names.get(edge.to) ?? edge.to}`;
}

/**
 * Top of the panel's body while an element is selected, under the head's way back to the
 * document: the name, an edge's label right under it because the label reads as part of the name,
 * then what the card or chip shows, the boundary an application or a data store belongs to or the
 * cluster a channel belongs to (a button that selects it), the id and the description. The heading
 * takes focus when the panel is opened for the element.
 */
export function ElementHeader({
  doc,
  target,
  element,
  onSelect,
}: {
  doc: FlowDocument;
  target: ElementRef;
  element: FlowElement;
  onSelect: (target: ElementRef) => void;
}) {
  const { t } = useTranslation();
  const node = target.kind === "node" ? (element as FlowNode) : undefined;
  const edge = target.kind === "edge" ? (element as FlowEdge) : undefined;
  // Only applications and data stores belong to a boundary and only channels to a cluster.
  // Validation reports a group a node cannot join as a warning and a missing one as an error.
  const group = node ? groupOfNode(doc, node) : undefined;

  return (
    <header className={styles["element-header"]}>
      <p className={panelStyles.eyebrow}>{t(node ? "nodeEyebrow" : "edgeEyebrow")}</p>
      <h2 id="element-title" tabIndex={-1}>
        {elementTitle(doc, target, element)}
      </h2>
      {edge?.label ? <p className={styles["element-label"]}>{edge.label}</p> : null}
      <p className={styles["element-facts"]}>
        {node ? <NodeFacts node={node} /> : null}
        {edge ? <strong className="edge-kind">{t(edge.type)}</strong> : null}
      </p>
      {group ? (
        <p className={styles["element-group"]}>
          <span>{t(groupText[group.kind].label)}</span>
          <button
            type="button"
            className={styles["group-link"]}
            onClick={() => onSelect({ kind: group.kind, id: group.group.id })}
          >
            <ColorSwatch color={group.color} />
            {group.group.name}
          </button>
        </p>
      ) : null}
      <p className={styles["element-id"]}>
        <span>{t("identifier")}</span>
        <code>{element.id}</code>
      </p>
      {element.description ? (
        <p className={styles["element-description"]}>{element.description}</p>
      ) : null}
    </header>
  );
}
