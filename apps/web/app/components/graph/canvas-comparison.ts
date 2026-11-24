import {
  type DocumentComparison,
  type ElementChange,
  type FlowDocument,
  type FlowGroup,
  type FlowNode,
  type GroupKind,
  groupCollections,
  groupsOf,
} from "flowbraid";
import {
  type Box,
  type ChangeMark,
  type ChangeMarks,
  freeSpot,
  type LayoutDirection,
  NODE_HEIGHT,
  NODE_WIDTH,
  placedPositions,
} from "./canvas-model";
import { paletteColorOf } from "./palette";

/**
 * Comparing two versions of a document, a snapshot with the document as it is now or a document
 * with another, the canvas draws one graph: the later version and the elements only the earlier
 * one has, each marked with how it differs. As one graph, the edges between the same two nodes,
 * removed or not, spread side by side and stack their labels as the edges of one document do.
 */

/** The elements a list of changes removed, as the earlier version has them. */
function removedOf<T>(changes: readonly ElementChange<T>[]): T[] {
  return changes.flatMap((change) => (change.kind === "removed" ? [change.before] : []));
}

/**
 * The document the canvas draws for a comparison: `after` and, after its own nodes, edges,
 * boundaries and clusters, those only `before` has, each as `before` has it, so that every element
 * keeps its own version's properties and groups. Coming after its own, the elements of `after`
 * keep their places, and with them the validation issues and the colors their places give.
 *
 * Every node has a position: the nodes of `after` where the canvas draws `after`, the removed
 * ones where it drew `before`. In one document's history both are laid out alike, since the first
 * edit of the graph records the automatic layout the canvas showed (`keepLayout`), and so are a
 * document and its duplicate. Documents of different origins are not, so a removed node may then
 * sit away from its neighbors. A removed node that would overlap a node drawn before it moves down
 * and to the right as a new node does (`freeSpot`): renaming a node keeps its place, so the node
 * under its old id would sit right under it. A removed boundary or cluster keeps the color it was
 * drawn with in `before`, which a group of `after` may have too.
 */
export function comparisonDocument(
  before: FlowDocument,
  after: FlowDocument,
  comparison: DocumentComparison,
  direction: LayoutDirection,
): FlowDocument {
  const shown = placedPositions(after, direction);
  const placeOf = (id: string) => shown.get(id) ?? { x: 0, y: 0 };
  const nodes = after.nodes.map(
    (node): FlowNode => (node.position ? node : { ...node, position: placeOf(node.id) }),
  );
  const size = { width: NODE_WIDTH, height: NODE_HEIGHT };
  const boxes = after.nodes.map((node): Box => ({ ...placeOf(node.id), ...size }));
  const earlier = placedPositions(before, direction);
  for (const node of removedOf(comparison.nodes)) {
    const spot = freeSpot(earlier.get(node.id) ?? { x: 0, y: 0 }, size, boxes);
    boxes.push({ ...spot, ...size });
    nodes.push({ ...node, position: spot });
  }

  // A removed group keeps the color its place in `before` gave it, which its place here would not.
  const withRemoved = (kind: GroupKind): FlowGroup[] | undefined => {
    const earlierGroups = groupsOf(before, kind);
    const removed = removedOf(comparison[groupCollections[kind]]).map((group) => ({
      ...group,
      color: paletteColorOf(
        group.color,
        earlierGroups.findIndex((each) => each.id === group.id),
      ),
    }));
    return removed.length > 0 ? [...groupsOf(after, kind), ...removed] : undefined;
  };
  const boundaries = withRemoved("boundary");
  const clusters = withRemoved("cluster");
  return {
    ...after,
    nodes,
    edges: [...after.edges, ...removedOf(comparison.edges)],
    ...(boundaries ? { boundaries } : {}),
    ...(clusters ? { clusters } : {}),
  };
}

/** How each element differs in `comparison`, by its kind and id, for `buildCanvas`. */
export function changeMarks(comparison: DocumentComparison): ChangeMarks {
  const marks = <T>(changes: readonly ElementChange<T>[]) =>
    new Map(
      changes.map((change): [string, ChangeMark] => [
        change.id,
        {
          kind: change.kind,
          // A metadata change is one per key; the mark names the property once.
          properties:
            change.kind === "changed"
              ? [...new Set(change.properties.map((property) => property.property))]
              : [],
        },
      ]),
    );
  return {
    node: marks(comparison.nodes),
    edge: marks(comparison.edges),
    boundary: marks(comparison.boundaries),
    cluster: marks(comparison.clusters),
  };
}
