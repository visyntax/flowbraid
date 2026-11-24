import { carriesEvents, type FlowDocument, type GroupKind, groupKinds, groupsOf } from "flowbraid";
import { useTranslation } from "react-i18next";
import type { ElementRef } from "../graph/canvas-model";
import { ColorSwatch } from "../graph/color-swatch";
import { groupText } from "../graph/group-text";
import { KindLabel } from "../graph/kind-label";
import { paletteColorOf } from "../graph/palette";
import styles from "./document-summary.module.css";
import { groupMembers } from "./group-detail";

/**
 * Text rendering of the document. Part of the static HTML, readable without JavaScript. The
 * boundaries and the clusters come first, each named on a button that selects it: a cluster has no
 * place on the canvas to be selected from, nor has a boundary without members.
 */
export function FlowSummary({
  doc,
  onSelect,
}: {
  doc: FlowDocument;
  onSelect: (target: ElementRef) => void;
}) {
  const { t } = useTranslation();
  const names = new Map(doc.nodes.map((node) => [node.id, node.name]));

  return (
    <section className={styles["flow-summary"]} aria-labelledby="flow-summary-title">
      <h2 id="flow-summary-title">{t("summaryTitle")}</h2>

      {groupKinds.map((kind) => (
        <GroupList key={kind} doc={doc} kind={kind} onSelect={onSelect} />
      ))}

      <h3>{t("nodesTitle")}</h3>
      <ul className={styles["summary-list"]}>
        {doc.nodes.map((node) => (
          <li key={node.id}>
            <strong>{node.name}</strong>{" "}
            <span className={styles["summary-meta"]}>
              <KindLabel kind={node.type} />
              {node.platform ? ` · ${node.platform}` : ""}
            </span>
            {node.external ? (
              <span className={styles["summary-meta"]}> · {t("external")}</span>
            ) : null}
            {node.description ? (
              <span className={styles["summary-description"]}>{node.description}</span>
            ) : null}
          </li>
        ))}
      </ul>

      <h3>{t("edgesTitle")}</h3>
      <ol className={styles["summary-list"]}>
        {doc.edges.map((edge) => (
          <li key={edge.id}>
            <span className="edge-kind">{t(edge.type)}</span>{" "}
            <span>
              {names.get(edge.from) ?? edge.from} → {names.get(edge.to) ?? edge.to}
            </span>
            {edge.label ? <span className={styles["summary-meta"]}> · {edge.label}</span> : null}
            {carriesEvents(edge.type) ? (
              <span className={styles["summary-events"]}>
                {edge.events ? `${t("events")}: ${edge.events.join(", ")}` : t("eventsUnspecified")}
              </span>
            ) : null}
          </li>
        ))}
      </ol>
    </section>
  );
}

/** The document's boundaries or clusters, each with how many members it has and their names. */
function GroupList({
  doc,
  kind,
  onSelect,
}: {
  doc: FlowDocument;
  kind: GroupKind;
  onSelect: (target: ElementRef) => void;
}) {
  const { t } = useTranslation();
  const groups = groupsOf(doc, kind);
  if (groups.length === 0) return null;
  const text = groupText[kind];
  return (
    <>
      <h3>{t(text.listTitle)}</h3>
      <ul className={styles["summary-list"]}>
        {groups.map((group, index) => {
          const members = groupMembers(doc, kind, group.id);
          return (
            <li key={group.id}>
              <button
                type="button"
                className={styles["summary-group"]}
                onClick={() => onSelect({ kind, id: group.id })}
              >
                <ColorSwatch color={paletteColorOf(group.color, index)} />
                <strong>{group.name}</strong>
              </button>{" "}
              <span className={styles["summary-meta"]}>
                {t(text.members, { count: members.length })}
              </span>
              {members.length > 0 ? (
                <span className={styles["summary-description"]}>
                  {members.map((node) => node.name).join(", ")}
                </span>
              ) : null}
            </li>
          );
        })}
      </ul>
    </>
  );
}
