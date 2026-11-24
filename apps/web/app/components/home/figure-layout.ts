import type {
  FlowDocument,
  FlowEdge,
  FlowGroup,
  FlowNode,
  NodeType,
  PaletteColor,
} from "flowbraid";
import { type Box, boundaryBox } from "../graph/canvas-model";
import { ARROW_HALF_WIDTH, ARROW_LENGTH } from "../graph/edge-style";
import { paletteColorOf } from "../graph/palette";
import type { Arrangement } from "./example";

type Point = { x: number; y: number };

/**
 * Card boxes as the canvas lays them out at the default font size, with the name on one line. The
 * figure computes its lines and regions from these instead of measuring the cards, so that the
 * prerendered page draws them where the cards are. The cards keep their natural height.
 */
const CARD_SIZES: Partial<Record<NodeType, readonly [width: number, height: number]>> = {
  app: [224, 87],
  store: [200, 87],
  topic: [200, 69],
};
/** Room between the drawing and the figure's edges. */
const STAGE_MARGIN = 28;

export type FigureCard = Box & { node: FlowNode; band: PaletteColor | undefined };
export type FigureBoundary = Box & { group: FlowGroup; color: PaletteColor };
export type FigureEdge = {
  edge: FlowEdge;
  start: Point;
  end: Point;
  arrow: readonly [Point, Point, Point];
  chip: Point;
};
/** A drawing of the document in canvas pixels at the default font size, inside its stage. */
export type FigureLayout = {
  width: number;
  height: number;
  cards: FigureCard[];
  boundaries: FigureBoundary[];
  edges: FigureEdge[];
};

function center(box: Box): Point {
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}

/** Where the line from the box's center toward `toward` crosses the box's border. */
function borderPoint(box: Box, toward: Point): Point {
  const from = center(box);
  const dx = toward.x - from.x;
  const dy = toward.y - from.y;
  const scale = Math.min(
    dx === 0 ? Number.POSITIVE_INFINITY : box.width / 2 / Math.abs(dx),
    dy === 0 ? Number.POSITIVE_INFINITY : box.height / 2 / Math.abs(dy),
  );
  return { x: from.x + dx * scale, y: from.y + dy * scale };
}

/**
 * A straight line between the cards' centers, cut at both borders, as the canvas draws an edge:
 * the arrowhead at the end and the chip at the middle.
 */
function line(edge: FlowEdge, from: Box, to: Box): FigureEdge {
  const start = borderPoint(from, center(to));
  const end = borderPoint(to, center(from));
  const length = Math.hypot(end.x - start.x, end.y - start.y);
  const ux = (end.x - start.x) / length;
  const uy = (end.y - start.y) / length;
  return {
    edge,
    start,
    end,
    arrow: [
      end,
      {
        x: end.x - ux * ARROW_LENGTH - uy * ARROW_HALF_WIDTH,
        y: end.y - uy * ARROW_LENGTH + ux * ARROW_HALF_WIDTH,
      },
      {
        x: end.x - ux * ARROW_LENGTH + uy * ARROW_HALF_WIDTH,
        y: end.y - uy * ARROW_LENGTH - ux * ARROW_HALF_WIDTH,
      },
    ],
    chip: { x: (start.x + end.x) / 2, y: (start.y + end.y) / 2 },
  };
}

/**
 * Lays the document's nodes out at the arrangement's places, with the edges between placed nodes
 * and, around them, the regions of the boundaries whose members are all placed. Members wear their
 * boundary's band either way, as on the canvas. Colors are the canvas's. The stage leaves the
 * same margin on every side.
 */
export function figureLayout(doc: FlowDocument, arrangement: Arrangement): FigureLayout {
  const groups = doc.boundaries ?? [];
  const colors = new Map(
    groups.map((group, index) => [group.id, paletteColorOf(group.color, index)]),
  );
  const placed = doc.nodes.flatMap((node) => {
    const at = arrangement[node.id];
    if (!at) return [];
    const size = CARD_SIZES[node.type];
    if (!size) throw new Error(`The figure has no card size for ${node.type}`);
    const band = node.boundary === undefined ? undefined : colors.get(node.boundary);
    return [{ node, x: at[0], y: at[1], width: size[0], height: size[1], band }];
  });
  const regions = groups.flatMap((group) => {
    const members = doc.nodes.filter((node) => node.boundary === group.id);
    const cards = placed.filter((card) => card.node.boundary === group.id);
    const color = colors.get(group.id);
    const box = cards.length < members.length ? undefined : boundaryBox(cards);
    return box && color ? [{ ...box, group, color }] : [];
  });
  const boxes: Box[] = [...placed, ...regions];
  const left = Math.min(...boxes.map((box) => box.x)) - STAGE_MARGIN;
  const top = Math.min(...boxes.map((box) => box.y)) - STAGE_MARGIN;
  const shift = <Shifted extends Box>(box: Shifted): Shifted => ({
    ...box,
    x: box.x - left,
    y: box.y - top,
  });
  const cards = placed.map(shift);
  const byId = new Map(cards.map((card) => [card.node.id, card]));
  const edges = doc.edges.flatMap((edge) => {
    const from = byId.get(edge.from);
    const to = byId.get(edge.to);
    return from && to && from !== to ? [line(edge, from, to)] : [];
  });
  return {
    width: Math.max(...boxes.map((box) => box.x + box.width)) - left + STAGE_MARGIN,
    height: Math.max(...boxes.map((box) => box.y + box.height)) - top + STAGE_MARGIN,
    cards,
    boundaries: regions.map(shift),
    edges,
  };
}
