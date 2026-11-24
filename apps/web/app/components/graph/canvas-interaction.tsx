import { createContext, useContext } from "react";
import type { ElementRef } from "./canvas-model";

/**
 * What the pieces rendered inside React Flow (label chips and boundary name tabs) can ask the
 * canvas to do. The canvas owns the peek timer and the selection; chips and tabs only report intent.
 */
export type CanvasInteraction = {
  /** Emphasize the target and open a delayed peek, unless only highlighting a line. Null leaves it. */
  hover: (target: ElementRef | null, mode?: "peek" | "highlight") => void;
  /** Select one element, replacing the current selection. */
  select: (target: ElementRef) => void;
  /** Open the target's details in the document panel, or in edit mode its modal. */
  openDetail: (target: ElementRef) => void;
};

const noop = () => {};

const CanvasInteractionContext = createContext<CanvasInteraction>({
  hover: noop,
  select: noop,
  openDetail: noop,
});

export const CanvasInteractionProvider = CanvasInteractionContext.Provider;

export function useCanvasInteraction(): CanvasInteraction {
  return useContext(CanvasInteractionContext);
}
