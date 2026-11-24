import { useReactFlow, useStoreApi } from "@xyflow/react";
import { useCallback } from "react";
import type { ElementRef } from "./canvas-model";

/** Room kept between a revealed element and the edges of the canvas that shows it. */
const REVEAL_MARGIN = 24;

/**
 * Brings an element of the canvas into sight, such as one picked in the comparison's list: when
 * any of it is outside the canvas, or right of `coveredFrom`, the screen x where the open drawer
 * starts to cover the canvas, the view moves, at the same zoom, to put it in the middle of what
 * shows. Nothing moves for an element already in sight. An edge shows by its chip and a boundary by
 * its name tab; a cluster has nothing of its own on the canvas, so nothing moves for it either.
 * Says whether the canvas has drawn the element, so that a caller can wait for a new one.
 * Must be used inside the canvas's `CanvasProvider`.
 */
export function useRevealOnCanvas(): (target: ElementRef, coveredFrom?: number) => boolean {
  const store = useStoreApi();
  const { setViewport } = useReactFlow();
  return useCallback(
    (target, coveredFrom) => {
      const { domNode, transform } = store.getState();
      if (!domNode || target.kind === "cluster") return false;
      const id = CSS.escape(target.id);
      const element = domNode.querySelector(
        target.kind === "node"
          ? `.react-flow__node[data-id="${id}"]`
          : target.kind === "edge"
            ? `[data-edge-id="${id}"]`
            : `[data-boundary-id="${id}"]`,
      );
      if (!element) return false;
      const canvas = domNode.getBoundingClientRect();
      const right = Math.min(canvas.right, coveredFrom ?? canvas.right);
      const box = element.getBoundingClientRect();
      if (
        box.left >= canvas.left + REVEAL_MARGIN &&
        box.top >= canvas.top + REVEAL_MARGIN &&
        box.right <= right - REVEAL_MARGIN &&
        box.bottom <= canvas.bottom - REVEAL_MARGIN
      ) {
        return true;
      }
      const [x, y, zoom] = transform;
      void setViewport({
        x: x + (canvas.left + right) / 2 - (box.left + box.width / 2),
        y: y + (canvas.top + canvas.bottom) / 2 - (box.top + box.height / 2),
        zoom,
      });
      return true;
    },
    [store, setViewport],
  );
}
