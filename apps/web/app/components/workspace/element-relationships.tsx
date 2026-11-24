import { carriesEvents, type FlowDocument, type FlowEdge, type FlowNode } from "flowbraid";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import type { ElementRef } from "../graph/canvas-model";
import styles from "./element-detail.module.css";
import { NodeFacts } from "./element-facts";
import panelStyles from "./panel.module.css";

function RelationItem({
  edge,
  other,
  direction,
  onSelect,
}: {
  edge: FlowEdge;
  other: string;
  direction: "out" | "in";
  onSelect: (target: ElementRef) => void;
}) {
  const { t } = useTranslation();
  return (
    <li>
      <button
        type="button"
        className={styles["relation-item"]}
        onClick={() => onSelect({ kind: "edge", id: edge.id })}
      >
        <span className={styles["relation-main"]}>
          <span className={styles["relation-kind"]}>{t(edge.type)}</span>
          <span>
            {direction === "out" ? "→" : "←"} {other}
          </span>
        </span>
        {edge.label ? <span className={styles["relation-meta"]}>{edge.label}</span> : null}
        {carriesEvents(edge.type) ? (
          <span className={styles["relation-events"]}>
            {edge.events ? edge.events.join(", ") : t("eventsUnspecified")}
          </span>
        ) : null}
      </button>
    </li>
  );
}

/** The node's edges, grouped by direction. Each item selects that edge. */
export function NodeRelationships({
  node,
  doc,
  onSelect,
}: {
  node: FlowNode;
  doc: FlowDocument;
  onSelect: (target: ElementRef) => void;
}) {
  const { t } = useTranslation();
  const ids = new Set(doc.nodes.map((candidate) => candidate.id));
  const names = new Map(doc.nodes.map((candidate) => [candidate.id, candidate.name]));
  const nameOf = (id: string) => names.get(id) ?? id;
  const outgoing = doc.edges.filter((edge) => edge.from === node.id && ids.has(edge.to));
  const incoming = doc.edges.filter(
    (edge) => edge.to === node.id && edge.from !== node.id && ids.has(edge.from),
  );

  const group = (title: string, edges: FlowEdge[], direction: "out" | "in"): ReactNode =>
    edges.length > 0 ? (
      <div className={styles["relation-group"]}>
        <h4>
          {title} <span className={styles["relation-count"]}>{edges.length}</span>
        </h4>
        <ul className={styles["relation-list"]}>
          {edges.map((edge) => (
            <RelationItem
              key={edge.id}
              edge={edge}
              other={nameOf(direction === "out" ? edge.to : edge.from)}
              direction={direction}
              onSelect={onSelect}
            />
          ))}
        </ul>
      </div>
    ) : null;

  return (
    <section className={styles["element-section"]} aria-labelledby="element-relationships-title">
      <h3 id="element-relationships-title">{t("edgesTitle")}</h3>
      {outgoing.length === 0 && incoming.length === 0 ? (
        <p className={panelStyles["panel-note"]}>{t("noRelationships")}</p>
      ) : (
        <>
          {group(t("outgoing"), outgoing, "out")}
          {group(t("incoming"), incoming, "in")}
        </>
      )}
    </section>
  );
}

/** Both ends of an edge. Each item selects that node. */
export function EdgeEndpoints({
  edge,
  doc,
  onSelect,
}: {
  edge: FlowEdge;
  doc: FlowDocument;
  onSelect: (target: ElementRef) => void;
}) {
  const { t } = useTranslation();
  const ends = [
    { side: "fromNode" as const, id: edge.from },
    { side: "toNode" as const, id: edge.to },
  ];
  return (
    <section className={styles["element-section"]} aria-labelledby="element-endpoints-title">
      <h3 id="element-endpoints-title">{t("nodesTitle")}</h3>
      <ul className={styles["relation-list"]}>
        {ends.map(({ side, id }) => {
          const node = doc.nodes.find((candidate) => candidate.id === id);
          return (
            <li key={side}>
              <button
                type="button"
                className={styles["relation-item"]}
                onClick={() => onSelect({ kind: "node", id })}
                disabled={!node}
              >
                <span className={styles["relation-meta"]}>{t(side)}</span>
                <span className={styles["relation-main"]}>
                  <span className={styles["relation-kind"]}>{node?.name ?? id}</span>
                  {node ? <NodeFacts node={node} /> : null}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
