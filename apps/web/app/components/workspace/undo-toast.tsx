import { useEffect, useRef, useState } from "react";
import styles from "./undo-toast.module.css";

/** How long the notice stays when nobody points at it or focuses it. */
export const TOAST_DURATION = 3000;

/**
 * A short notice with an undo action, shown right above the dock after a deletion. The region is
 * always rendered, so screen readers announce each new message. The notice stays while the
 * pointer is over it or focus is inside it; otherwise it is dismissed after TOAST_DURATION. A new
 * message (a new `noticeKey`) replaces the shown one and starts the time again.
 */
export function UndoToast({
  noticeKey,
  message,
  undoLabel,
  onUndo,
  onDismiss,
}: {
  /** Changes for every new notice; undefined hides the notice. */
  noticeKey: number | undefined;
  message: string;
  undoLabel: string;
  onUndo: () => void;
  onDismiss: () => void;
}) {
  const toast = useRef<HTMLDivElement>(null);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const held = hovered || focused;
  useEffect(() => {
    if (noticeKey === undefined || held) return;
    const timer = window.setTimeout(onDismiss, TOAST_DURATION);
    return () => window.clearTimeout(timer);
  }, [noticeKey, held, onDismiss]);
  // Follow the pointer and focus on the shown notice. A hidden notice cannot hold the next one.
  useEffect(() => {
    const element = toast.current;
    if (noticeKey === undefined || !element) {
      setHovered(false);
      setFocused(false);
      return;
    }
    const enter = () => setHovered(true);
    const leave = () => setHovered(false);
    const focusIn = () => setFocused(true);
    const focusOut = (event: FocusEvent) => {
      if (!(event.relatedTarget instanceof Node && element.contains(event.relatedTarget))) {
        setFocused(false);
      }
    };
    element.addEventListener("pointerenter", enter);
    element.addEventListener("pointerleave", leave);
    element.addEventListener("focusin", focusIn);
    element.addEventListener("focusout", focusOut);
    return () => {
      element.removeEventListener("pointerenter", enter);
      element.removeEventListener("pointerleave", leave);
      element.removeEventListener("focusin", focusIn);
      element.removeEventListener("focusout", focusOut);
    };
  }, [noticeKey]);

  return (
    <div role="status" className={styles.region}>
      {noticeKey === undefined ? null : (
        <div key={noticeKey} ref={toast} className={styles.toast}>
          <p className={styles.message}>{message}</p>
          <button type="button" className={styles.action} onClick={onUndo}>
            {undoLabel}
          </button>
        </div>
      )}
    </div>
  );
}
