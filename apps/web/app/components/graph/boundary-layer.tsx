import { useNodes, ViewportPortal } from "@xyflow/react";
import { useTranslation } from "react-i18next";
import { useCanvasInteraction } from "./canvas-interaction";
import type { Box, CanvasGroup, CanvasNode } from "./canvas-model";
import { boundaryBox } from "./canvas-model";
import { describeBoundary } from "./describe";
import { ChangeGlyph } from "./glyphs";

/**
 * The boundaries: a translucent region around each one's members, under the edges and nodes, and
 * its name on a tab in the region's top-left corner, above them. The regions follow the nodes as
 * they are dragged, read mode included, since they are measured from where the canvas shows the
 * members; a member not measured yet keeps its boundary undrawn, as React Flow keeps the node
 * hidden until then. The regions take no pointer events. The tab is the boundary's pointer and
 * keyboard target, as a chip is its edge's: hovering it emphasizes the members and their
 * relationships and opens the peek after a while, a click selects the boundary and a double-click
 * opens its details, or in edit mode its modal. While a node or relationship tool is in use
 * (`inert`) the tabs take nothing. While the canvas draws a comparison, the tab ends with the
 * glyph of how the boundary differs, and an added or removed region is dashed.
 */
export function BoundaryLayer({
  boundaries,
  selected,
  peeked,
  inert,
}: {
  boundaries: readonly CanvasGroup[];
  selected: string | null;
  peeked: string | null;
  inert: boolean;
}) {
  const { t } = useTranslation();
  const interaction = useCanvasInteraction();
  const nodes = useNodes<CanvasNode>();
  if (boundaries.length === 0) return null;
  const nodeById = new Map(nodes.map((node) => [node.id, node]));
  const boxOf = (id: string): Box | undefined => {
    const node = nodeById.get(id);
    const width = node?.measured?.width;
    const height = node?.measured?.height;
    if (!node || width === undefined || height === undefined) return undefined;
    return { x: node.position.x, y: node.position.y, width, height };
  };
  const drawn = boundaries.flatMap((boundary) => {
    const members = boundary.members.map(boxOf);
    if (members.some((box) => box === undefined)) return [];
    const box = boundaryBox(members as Box[]);
    return box ? [{ boundary, box }] : [];
  });
  const placement = (box: Box) => ({
    transform: `translate(${box.x}px, ${box.y}px)`,
    width: box.width,
    height: box.height,
  });

  return (
    <ViewportPortal>
      <div className="boundary-layer">
        {drawn.map(({ boundary, box }) => {
          const classes = ["boundary", `palette--${boundary.color}`];
          if (boundary.change) classes.push(`change-${boundary.change.kind}`);
          if (boundary.id === selected) classes.push("is-selected");
          return <div key={boundary.id} className={classes.join(" ")} style={placement(box)} />;
        })}
      </div>
      <div className="boundary-tabs" inert={inert}>
        {drawn.map(({ boundary, box }) => {
          const target = { kind: "boundary" as const, id: boundary.id };
          const classes = ["boundary-tab", `palette--${boundary.color}`, "nopan"];
          if (boundary.change) classes.push(`change-${boundary.change.kind}`);
          if (boundary.id === selected) classes.push("is-selected");
          if (boundary.id === peeked) classes.push("is-peeked");
          return (
            <div key={boundary.id} className="boundary-tab-anchor" style={placement(box)}>
              <button
                type="button"
                className={classes.join(" ")}
                data-boundary-id={boundary.id}
                aria-label={describeBoundary(boundary, t)}
                onMouseEnter={() => interaction.hover(target)}
                onMouseLeave={() => interaction.hover(null)}
                onClick={() => interaction.select(target)}
                onDoubleClick={() => interaction.openDetail(target)}
              >
                <span className="boundary-tab-name">{boundary.name}</span>
                {boundary.change ? <ChangeGlyph kind={boundary.change.kind} /> : null}
              </button>
            </div>
          );
        })}
      </div>
    </ViewportPortal>
  );
}
