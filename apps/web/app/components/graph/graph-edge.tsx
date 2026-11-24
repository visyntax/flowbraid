import { BaseEdge, type EdgeProps, type InternalNode, useInternalNode } from "@xyflow/react";
import { type CSSProperties, memo } from "react";
import { type CanvasEdge, NODE_HEIGHT, NODE_WIDTH, parallelOffset } from "./canvas-model";
import { EdgeLabels } from "./edge-labels";
import { ARROW_HALF_WIDTH, ARROW_LENGTH, dashFor, strokeFor } from "./edge-style";

const EDGE_MARGIN = 8;
/** How far a self-loop rises above its node. */
export const LOOP_RISE = 56;
const LOOP_GAP = 20;
const LOOP_SPAN = 32;
/** Opacity of edges unrelated to the selected element. */
export const DIM_OPACITY = 0.35;

type Point = { x: number; y: number };
type Rect = { x: number; y: number; width: number; height: number };
type Geometry = { path: string; end: Point; direction: Point; label: Point };

function rectOf(node: InternalNode): Rect {
  return {
    x: node.internals.positionAbsolute.x,
    y: node.internals.positionAbsolute.y,
    width: node.measured.width ?? node.width ?? NODE_WIDTH,
    height: node.measured.height ?? node.height ?? NODE_HEIGHT,
  };
}

function center(rect: Rect): Point {
  return { x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 };
}

/** Point where a ray from `from` (inside `rect`) toward `direction` leaves the rectangle. */
function exitPoint(rect: Rect, from: Point, direction: Point): Point {
  const tx =
    direction.x > 0
      ? (rect.x + rect.width - from.x) / direction.x
      : direction.x < 0
        ? (rect.x - from.x) / direction.x
        : Number.POSITIVE_INFINITY;
  const ty =
    direction.y > 0
      ? (rect.y + rect.height - from.y) / direction.y
      : direction.y < 0
        ? (rect.y - from.y) / direction.y
        : Number.POSITIVE_INFINITY;
  const t = Math.max(0, Math.min(tx, ty));
  return { x: from.x + direction.x * t, y: from.y + direction.y * t };
}

/**
 * Straight line between node centers, shifted sideways for parallel edges and clipped
 * to both node rectangles, so the edge always starts and ends at a node border.
 */
function straightGeometry(source: Rect, target: Rect, offset: number): Geometry {
  const from = center(source);
  const to = center(target);
  let dx = to.x - from.x;
  let dy = to.y - from.y;
  const length = Math.hypot(dx, dy);
  if (length < 1) {
    dx = 1;
    dy = 0;
  } else {
    dx /= length;
    dy /= length;
  }
  // Positive offsets go down on screen (right for vertical lines), independent of edge
  // direction or node ids. Read current centers so dragging preserves the label/line order.
  const sign = dx < 0 || (dx === 0 && dy > 0) ? -1 : 1;
  const normal = { x: -dy * sign, y: dx * sign };
  const start = exitPoint(
    source,
    { x: from.x + normal.x * offset, y: from.y + normal.y * offset },
    { x: dx, y: dy },
  );
  const end = exitPoint(
    target,
    { x: to.x + normal.x * offset, y: to.y + normal.y * offset },
    { x: -dx, y: -dy },
  );
  return {
    path: `M ${start.x} ${start.y} L ${end.x} ${end.y}`,
    end,
    direction: { x: dx, y: dy },
    label: { x: (start.x + end.x) / 2, y: (start.y + end.y) / 2 },
  };
}

/** Self-loop drawn above the node; several loops on one node stack upward. */
function loopGeometry(rect: Rect, index: number): Geometry {
  const top = rect.y;
  const middle = rect.x + rect.width / 2;
  const rise = LOOP_RISE + index * LOOP_GAP;
  const start = { x: middle + LOOP_SPAN, y: top };
  const end = { x: middle - LOOP_SPAN, y: top };
  const c1 = { x: start.x + 24, y: top - rise };
  const c2 = { x: end.x - 24, y: top - rise };
  const dx = end.x - c2.x;
  const dy = end.y - c2.y;
  const length = Math.hypot(dx, dy) || 1;
  return {
    path: `M ${start.x} ${start.y} C ${c1.x} ${c1.y}, ${c2.x} ${c2.y}, ${end.x} ${end.y}`,
    end,
    direction: { x: dx / length, y: dy / length },
    label: {
      x: 0.125 * start.x + 0.375 * c1.x + 0.375 * c2.x + 0.125 * end.x,
      y: 0.125 * start.y + 0.375 * c1.y + 0.375 * c2.y + 0.125 * end.y,
    },
  };
}

function arrowPoints(tip: Point, direction: Point): string {
  const { x: ux, y: uy } = direction;
  return [
    `${tip.x},${tip.y}`,
    `${tip.x - ux * ARROW_LENGTH - uy * ARROW_HALF_WIDTH},${tip.y - uy * ARROW_LENGTH + ux * ARROW_HALF_WIDTH}`,
    `${tip.x - ux * ARROW_LENGTH + uy * ARROW_HALF_WIDTH},${tip.y - uy * ARROW_LENGTH - ux * ARROW_HALF_WIDTH}`,
  ].join(" ");
}

function GraphEdgeComponent({ source, target, data, selected }: EdgeProps<CanvasEdge>) {
  const sourceNode = useInternalNode(source);
  const targetNode = useInternalNode(target);
  if (!data || !sourceNode || !targetNode) return null;

  const sourceRect = rectOf(sourceNode);
  const targetRect = rectOf(targetNode);
  const limit = Math.min(sourceRect.height, targetRect.height) / 2 - EDGE_MARGIN;
  const geometry =
    data.loopIndex !== undefined
      ? loopGeometry(sourceRect, data.parallelCount - 1 - data.loopIndex)
      : straightGeometry(
          sourceRect,
          targetRect,
          parallelOffset(data.parallelIndex, data.parallelCount, limit),
        );

  // Selected and hover-related edges turn ink; edges unrelated to the selection fade. While the
  // canvas draws a comparison, how an edge differs colors it.
  const emphasized = selected || data.emphasis === "related";
  const stroke = emphasized ? "var(--ink)" : strokeFor(data.change?.kind);
  const opacity = data.emphasis === "dimmed" ? DIM_OPACITY : 1;
  const transition = "opacity var(--emphasis-duration), stroke var(--emphasis-duration)";
  const style: CSSProperties = {
    stroke,
    strokeWidth: emphasized ? 2 : 1.5,
    strokeLinecap: "round",
    opacity,
    transition,
  };
  const dash = dashFor(data.kind, data.change?.kind);
  if (dash) style.strokeDasharray = dash;

  const labelPosition =
    data.parallelCount > 1 && data.loopIndex === undefined
      ? straightGeometry(sourceRect, targetRect, 0).label
      : geometry.label;

  return (
    <>
      <BaseEdge path={geometry.path} style={style} />
      <polygon
        className="flow-edge-arrow"
        points={arrowPoints(geometry.end, geometry.direction)}
        fill={stroke}
        style={{ opacity, transition }}
      />
      {data.parallelIndex === 0 ? (
        <EdgeLabels
          labels={data.labels}
          position={labelPosition}
          above={data.loopIndex !== undefined}
        />
      ) : null}
    </>
  );
}

export const GraphEdge = memo(GraphEdgeComponent);
