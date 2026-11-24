import { Handle, type NodeProps, Position } from "@xyflow/react";
import { memo } from "react";
import { useTranslation } from "react-i18next";
import type { CanvasNode } from "./canvas-model";
import { ChangeGlyph, ElementFlags } from "./glyphs";
import { NodeCardContent } from "./node-card-content";

/**
 * The card on the canvas: the first level of information. The kind glyph, the platform (a
 * channel's kind name is left to the peek) and the name identify the node; a channel in a cluster
 * names it under its own name; an external node wears the word on a spine along its right edge; a
 * glyph over the top-left corner says that validation warned about it. While the canvas draws a
 * comparison, a glyph over the top-right corner says how the node differs, and the outline says it
 * too. Everything else waits for the peek or the document panel.
 */
function GraphNodeComponent({ data, selected }: NodeProps<CanvasNode>) {
  const { t } = useTranslation();
  const classes = ["flow-node", `flow-node--${data.kind}`];
  if (data.change) classes.push(`change-${data.change.kind}`);
  if (data.external) classes.push("is-external");
  if (selected) classes.push("is-selected");
  if (data.boundary) classes.push("in-boundary", `palette--${data.boundary.color}`);

  return (
    <div className={classes.join(" ")}>
      <Handle type="target" position={Position.Left} isConnectable={false} />
      {/* Float on the card's top corners without moving anything inside (node-appearance.css). */}
      <ElementFlags warnings={data.warnings} />
      {data.change ? <ChangeGlyph kind={data.change.kind} /> : null}
      <NodeCardContent
        kind={data.kind}
        name={data.name}
        platform={data.platform}
        cluster={data.cluster}
      />
      {data.external ? <span className="node-spine">{t("external")}</span> : null}
      <Handle type="source" position={Position.Right} isConnectable={false} />
    </div>
  );
}

export const GraphNode = memo(GraphNodeComponent);
