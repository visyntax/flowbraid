import { useNodes, useStore } from "@xyflow/react";
import { useLayoutEffect, useRef, useState } from "react";

/** Space between the anchor and the toolbar beside it. */
const GAP = 8;

/**
 * Edit mode's tools for the selected edge or boundary, right of its label chip or name tab: edit,
 * then delete, in the node toolbar's box. Like that toolbar it keeps its size at any zoom, so it is
 * placed in screen pixels from the anchor's box, and placed again whenever the view or the nodes
 * move; the tab moves with its members. "nopan" keeps a press on it from moving the canvas. Must
 * be rendered inside `ReactFlow`.
 */
export function SelectionToolbar({
  anchor,
  editLabel,
  deleteLabel,
  onEdit,
  onDelete,
}: {
  /** The selector of the chip or tab the toolbar goes beside. */
  anchor: string;
  editLabel: string;
  deleteLabel: string;
  onEdit?: (() => void) | undefined;
  onDelete: () => void;
}) {
  const domNode = useStore((state) => state.domNode);
  const transform = useStore((state) => state.transform);
  const nodes = useNodes();
  const toolbar = useRef<HTMLDivElement>(null);
  const [position, setPosition] = useState<{ left: number; top: number } | null>(null);
  // biome-ignore lint/correctness/useExhaustiveDependencies: the anchor moves with the view and the nodes.
  useLayoutEffect(() => {
    const element = toolbar.current;
    const target = domNode?.querySelector<HTMLElement>(anchor);
    if (!domNode || !target || !element) {
      setPosition(null);
      return;
    }
    const canvas = domNode.getBoundingClientRect();
    const box = target.getBoundingClientRect();
    setPosition({
      left: box.right - canvas.left + GAP,
      top: box.top - canvas.top + box.height / 2 - element.offsetHeight / 2,
    });
  }, [domNode, anchor, transform, nodes]);
  return (
    <div
      ref={toolbar}
      className="node-toolbar selection-toolbar nopan"
      style={position ?? { visibility: "hidden" }}
    >
      {onEdit ? (
        <button
          type="button"
          className="node-toolbar-button"
          aria-label={editLabel}
          aria-haspopup="dialog"
          aria-keyshortcuts="Enter"
          title={`${editLabel} (Enter)`}
          onClick={onEdit}
        >
          <svg viewBox="0 0 16 16" width="18" height="18" aria-hidden="true">
            <path d="M10.9 2.6a1.5 1.5 0 0 1 2.1 2.1L5.6 12.1l-3 .9.9-3z" />
            <path d="M9.6 3.9l2.1 2.1" />
          </svg>
        </button>
      ) : null}
      <button
        type="button"
        className="node-toolbar-button"
        aria-label={deleteLabel}
        aria-keyshortcuts="Delete Backspace"
        title={`${deleteLabel} (Delete)`}
        onClick={onDelete}
      >
        <svg viewBox="0 0 16 16" width="18" height="18" aria-hidden="true">
          <path d="M2.5 4.5h11" />
          <path d="M6 4.5V3h4v1.5" />
          <path d="m4 4.5.7 9h6.6l.7-9" />
          <path d="M6.75 7v4M9.25 7v4" />
        </svg>
      </button>
    </div>
  );
}
