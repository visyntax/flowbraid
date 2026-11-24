import {
  type FlowDocument,
  type FlowNode,
  groupsOf,
  joinsGroup,
  type NodeType,
  type PaletteColor,
} from "flowbraid";
import { type Box, boundaryBox, CANVAS_DIRECTION, placedPositions } from "./canvas-model";
import styles from "./document-thumbnail.module.css";
import { paletteColorOf } from "./palette";

/** The box drawn for each kind, near the canvas card's size with one line of name. */
const NODE_SIZES: Record<NodeType, readonly [width: number, height: number]> = {
  app: [224, 88],
  topic: [200, 68],
  queue: [200, 68],
  store: [200, 84],
};
/** Room around the drawing, in flow coordinates. */
const PADDING = 60;
/** The frame's width over its height. */
const FRAME_RATIO = 16 / 10;

type Point = { x: number; y: number };
export type ThumbnailNode = Box & { node: FlowNode; band: PaletteColor | undefined };
export type ThumbnailLayout = {
  viewBox: Box;
  regions: (Box & { id: string; color: PaletteColor })[];
  edges: { id: string; from: Point; to: Point; dashed: boolean }[];
  nodes: ThumbnailNode[];
};

const center = (box: Box): Point => ({ x: box.x + box.width / 2, y: box.y + box.height / 2 });

/**
 * Where the thumbnail draws the document: the nodes where the canvas places them, the boundaries'
 * regions around their members, and the edges between two different nodes, from center to center
 * under the opaque nodes. The frame is 16:10, centered on the drawing. Colors are the canvas's.
 */
export function thumbnailLayout(doc: FlowDocument): ThumbnailLayout {
  const positions = placedPositions(doc, CANVAS_DIRECTION);
  const boundaries = groupsOf(doc, "boundary");
  const colors = new Map(
    boundaries.map((group, index) => [group.id, paletteColorOf(group.color, index)]),
  );
  const nodes = doc.nodes.map((node): ThumbnailNode => {
    const at = positions.get(node.id) ?? { x: 0, y: 0 };
    const [width, height] = NODE_SIZES[node.type];
    // A node naming a group it cannot belong to stays outside it, as on the canvas.
    const band =
      node.boundary !== undefined && joinsGroup("boundary", node.type)
        ? colors.get(node.boundary)
        : undefined;
    return { node, x: at.x, y: at.y, width, height, band };
  });
  const regions = boundaries.flatMap((group) => {
    const members = nodes.filter(({ node, band }) => band && node.boundary === group.id);
    const box = boundaryBox(members);
    const color = colors.get(group.id);
    return box && color ? [{ ...box, id: group.id, color }] : [];
  });
  const byId = new Map(nodes.map((entry) => [entry.node.id, entry]));
  const edges = doc.edges.flatMap((edge) => {
    const from = byId.get(edge.from);
    const to = byId.get(edge.to);
    if (!from || !to || from === to) return [];
    return [{ id: edge.id, from: center(from), to: center(to), dashed: edge.type === "influence" }];
  });
  const boxes: Box[] = [...nodes, ...regions];
  if (boxes.length === 0) {
    return { viewBox: { x: 0, y: 0, width: 160, height: 100 }, regions, edges, nodes };
  }
  const left = Math.min(...boxes.map((box) => box.x)) - PADDING;
  const top = Math.min(...boxes.map((box) => box.y)) - PADDING;
  const width = Math.max(...boxes.map((box) => box.x + box.width)) + PADDING - left;
  const height = Math.max(...boxes.map((box) => box.y + box.height)) + PADDING - top;
  const frameWidth = Math.max(width, height * FRAME_RATIO);
  const frameHeight = frameWidth / FRAME_RATIO;
  return {
    viewBox: {
      x: left - (frameWidth - width) / 2,
      y: top - (frameHeight - height) / 2,
      width: frameWidth,
      height: frameHeight,
    },
    regions,
    edges,
    nodes,
  };
}

/** A node's shape: its kind's outline, a name bar on applications, and its boundary's band. */
function NodeShape({ node, x, y, width, height, band }: ThumbnailNode) {
  const fill = node.external ? styles.external : undefined;
  const outline = (kind: string | undefined, radius: number) => (
    <rect
      className={[kind, fill].filter(Boolean).join(" ")}
      x={x}
      y={y}
      width={width}
      height={height}
      rx={radius}
    />
  );
  // A data store's band runs down its straight side, between the curves of its ends.
  const lid = 14;
  const inset = node.type === "store" ? lid : 2;
  return (
    <g>
      {node.type === "app" ? (
        <>
          {outline(styles.app, 10)}
          <rect
            className={styles.name}
            x={x + 22}
            y={y + 46}
            width={Math.min(150, 40 + node.name.length * 7)}
            height={16}
            rx={8}
          />
        </>
      ) : null}
      {node.type === "topic" ? (
        <>
          {outline(styles.channel, 18)}
          <line className={styles.accent} x1={x + 18} y1={y + 2} x2={x + width - 18} y2={y + 2} />
          <line
            className={styles.accent}
            x1={x + 18}
            y1={y + height - 2}
            x2={x + width - 18}
            y2={y + height - 2}
          />
        </>
      ) : null}
      {node.type === "queue" ? (
        <>
          {outline(styles.channel, 12)}
          <line className={styles.accent} x1={x + 2} y1={y + 12} x2={x + 2} y2={y + height - 12} />
          <line
            className={styles.accent}
            x1={x + width - 2}
            y1={y + 12}
            x2={x + width - 2}
            y2={y + height - 12}
          />
        </>
      ) : null}
      {node.type === "store" ? (
        <>
          <path
            className={[styles.store, fill].filter(Boolean).join(" ")}
            d={`M ${x} ${y + lid} A ${width / 2} ${lid} 0 0 1 ${x + width} ${y + lid} V ${y + height - lid} A ${width / 2} ${lid} 0 0 1 ${x} ${y + height - lid} Z`}
          />
          <ellipse className={styles.lid} cx={x + width / 2} cy={y + lid} rx={width / 2} ry={lid} />
        </>
      ) : null}
      {band ? (
        <rect
          className={`${styles.band} palette--${band}`}
          x={x + 2}
          y={y + inset}
          width={8}
          height={height - inset * 2}
        />
      ) : null}
    </g>
  );
}

/**
 * A document drawn small as shapes only, without text: the canvas's layout and boundary colors,
 * hidden from assistive technology. Whoever shows it gives it its size and background.
 */
export function DocumentThumbnail({ doc }: { doc: FlowDocument }) {
  const { viewBox, regions, edges, nodes } = thumbnailLayout(doc);
  return (
    <svg
      className={styles.thumbnail}
      viewBox={`${viewBox.x} ${viewBox.y} ${viewBox.width} ${viewBox.height}`}
      aria-hidden="true"
    >
      {regions.map((region) => (
        <g key={region.id} className={`palette--${region.color}`}>
          <rect
            className={styles.region}
            x={region.x}
            y={region.y}
            width={region.width}
            height={region.height}
            rx={20}
          />
          <rect
            className={styles.tab}
            x={region.x + 14}
            y={region.y + 12}
            width={110}
            height={26}
            rx={13}
          />
        </g>
      ))}
      {edges.map((edge) => (
        <line
          key={edge.id}
          className={edge.dashed ? `${styles.edge} ${styles.influence}` : styles.edge}
          x1={edge.from.x}
          y1={edge.from.y}
          x2={edge.to.x}
          y2={edge.to.y}
        />
      ))}
      {nodes.map((entry) => (
        <NodeShape key={entry.node.id} {...entry} />
      ))}
    </svg>
  );
}
