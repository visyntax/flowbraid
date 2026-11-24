import type { FlowEdge, FlowNode } from "flowbraid";
import { useTranslation } from "react-i18next";
import { KindLabel } from "../graph/kind-label";

export type FlowElement = FlowNode | FlowEdge;

/** Shared facts in the selected node header and an edge endpoint. */
export function NodeFacts({ node }: { node: FlowNode }) {
  const { t } = useTranslation();
  return (
    <>
      <KindLabel kind={node.type} />
      {node.platform ? <span className="node-platform">{node.platform}</span> : null}
      {node.external ? <span className="node-tag">{t("external")}</span> : null}
    </>
  );
}
