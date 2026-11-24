import {
  type Edge,
  type Node,
  ReactFlowProvider,
  type ReactFlowState,
  useStore,
  useStoreApi,
} from "@xyflow/react";
import type { FlowGroup, GroupKind } from "flowbraid";
import { createContext, type ReactNode, useCallback, useContext, useMemo, useState } from "react";
import { type ElementRef, type GroupRef, isGroupRef } from "./canvas-model";

type GroupSelection = { group: GroupRef | null; set: (group: GroupRef | null) => void };

const GroupSelectionContext = createContext<GroupSelection>({ group: null, set: () => {} });

/**
 * The selected node or edge as "node:<id>" or "edge:<id>", or "" when there is none. A string, so a
 * store subscription re-renders only when the selection actually changes.
 */
function graphSelectionOf(state: ReactFlowState): string {
  const node = state.nodes.find((candidate) => candidate.selected);
  if (node) return `node:${node.id}`;
  const edge = state.edges.find((candidate) => candidate.selected);
  return edge ? `edge:${edge.id}` : "";
}

type GroupLists = Record<GroupKind, readonly FlowGroup[] | undefined>;

/**
 * React Flow's provider for one document's canvas and panel, together with the selected boundary
 * or cluster. Nodes and edges keep their selection in React Flow; a boundary or a cluster is no
 * React Flow element, so its selection lives here. One kind replaces the other: selecting a node or
 * an edge, however React Flow does it, ends the group's selection. Like a node's, the selection
 * follows the group when its id changes and ends when the document loses it. `initialNodes`,
 * `initialEdges` and `initialGroup` serve tests that render the panel without a canvas.
 */
export function CanvasProvider({
  children,
  boundaries,
  clusters,
  initialNodes,
  initialEdges,
  initialGroup = null,
}: {
  children: ReactNode;
  /** The document's boundaries. */
  boundaries: readonly FlowGroup[] | undefined;
  /** The document's clusters. */
  clusters: readonly FlowGroup[] | undefined;
  initialNodes?: Node[] | undefined;
  initialEdges?: Edge[] | undefined;
  initialGroup?: GroupRef | null | undefined;
}) {
  return (
    <ReactFlowProvider
      {...(initialNodes ? { initialNodes } : {})}
      {...(initialEdges ? { initialEdges } : {})}
    >
      <GroupSelectionScope boundaries={boundaries} clusters={clusters} initial={initialGroup}>
        {children}
      </GroupSelectionScope>
    </ReactFlowProvider>
  );
}

function GroupSelectionScope({
  boundaries,
  clusters,
  initial,
  children,
}: {
  boundaries: readonly FlowGroup[] | undefined;
  clusters: readonly FlowGroup[] | undefined;
  initial: GroupRef | null;
  children: ReactNode;
}) {
  const [group, set] = useState(initial);
  // When the document's groups change, a selected group whose id is gone was renamed or removed.
  // Renaming keeps a group at its index, so a new id where the selected one was is the same group
  // renamed, as for nodes (`carryOverNodes`).
  const [known, setKnown] = useState<GroupLists>({ boundary: boundaries, cluster: clusters });
  if (known.boundary !== boundaries || known.cluster !== clusters) {
    const lists: GroupLists = { boundary: boundaries, cluster: clusters };
    setKnown(lists);
    const before = group ? known[group.kind] : undefined;
    const after = group ? lists[group.kind] : undefined;
    if (group && !after?.some((each) => each.id === group.id)) {
      const index = before?.findIndex((each) => each.id === group.id) ?? -1;
      const atIndex = index >= 0 ? after?.[index] : undefined;
      const renamed = atIndex && !before?.some((each) => each.id === atIndex.id);
      set(renamed ? { kind: group.kind, id: atIndex.id } : null);
    }
  }
  // Only a node or edge selected anew ends the group's: when a group replaces a node, React Flow,
  // controlled by the canvas, unselects the node a render later than the group is set.
  const graphSelection = useStore(graphSelectionOf);
  const [seen, setSeen] = useState(graphSelection);
  if (graphSelection !== seen) {
    setSeen(graphSelection);
    if (graphSelection && group !== null) set(null);
  }
  const value = useMemo(() => ({ group, set }), [group]);
  return <GroupSelectionContext.Provider value={value}>{children}</GroupSelectionContext.Provider>;
}

/**
 * The canvas's selection, of whatever kind, and the way to replace it: `select` takes one element,
 * or null to select nothing. `selectionKey` is the selection as "kind:id", or "" for none.
 */
export function useCanvasSelection(): {
  selection: ElementRef | null;
  selectionKey: string;
  select: (target: ElementRef | null) => void;
} {
  const store = useStoreApi();
  const graphSelection = useStore(graphSelectionOf);
  const { group, set: setGroup } = useContext(GroupSelectionContext);
  const selectionKey = graphSelection || (group ? `${group.kind}:${group.id}` : "");
  const selection = useMemo<ElementRef | null>(() => {
    if (!selectionKey) return null;
    const at = selectionKey.indexOf(":");
    return {
      kind: selectionKey.slice(0, at) as ElementRef["kind"],
      id: selectionKey.slice(at + 1),
    };
  }, [selectionKey]);
  const select = useCallback(
    (target: ElementRef | null) => {
      const state = store.getState();
      if (target?.kind === "node") state.addSelectedNodes([target.id]);
      else if (target?.kind === "edge") state.addSelectedEdges([target.id]);
      else state.unselectNodesAndEdges();
      setGroup(target && isGroupRef(target) ? { kind: target.kind, id: target.id } : null);
    },
    [store, setGroup],
  );
  return { selection, selectionKey, select };
}
