import type { FlowDocument, NodeType } from "flowbraid";
import { useTranslation } from "react-i18next";
import type { ConnectState } from "../graph/canvas-model";
import { kindKey } from "../graph/describe";
import { KindGlyph } from "../graph/kind-label";
import { RelationGlyph } from "./relation-glyph";
import styles from "./tool-hint.module.css";

const startKeys = {
  flow: "connectStartFlow",
  request: "connectStartRequest",
  influence: "connectStartInfluence",
} as const;
const endKeys = {
  flow: "connectEndFlow",
  request: "connectEndRequest",
  influence: "connectEndInfluence",
} as const;

/**
 * What the tool in use asks for next and how to cancel it, right above the dock: for a node tool
 * where to place the node, for a relationship tool where the relationship starts, then where it
 * ends. The region is always rendered, so screen readers announce each step; it stays empty while
 * the select tool is in use.
 */
export function ToolHint({
  doc,
  connect,
  placing,
}: {
  doc: FlowDocument;
  connect: ConnectState | null;
  /** The type of the node a node tool is placing. */
  placing: NodeType | null;
}) {
  const { t } = useTranslation();
  const source = connect?.source ? doc.nodes.find((node) => node.id === connect.source) : undefined;
  return (
    <div className={styles.region} role="status">
      {placing ? (
        <p className={styles.hint}>
          <strong className={styles.kind}>
            <KindGlyph kind={placing} />
            {t(kindKey(placing))}
          </strong>
          <span>{t("placeNode")}</span>
          <span className={styles.cancel}>{t("connectCancel")}</span>
        </p>
      ) : connect ? (
        <p className={styles.hint}>
          <strong className={styles.kind}>
            <RelationGlyph kind={connect.tool} />
            {t(connect.tool)}
          </strong>
          <span>
            {source
              ? t(endKeys[connect.tool], { source: source.name })
              : t(startKeys[connect.tool])}
          </span>
          <span className={styles.cancel}>{t("connectCancel")}</span>
        </p>
      ) : null}
    </div>
  );
}
