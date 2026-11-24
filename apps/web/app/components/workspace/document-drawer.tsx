import { type ReactNode, type RefObject, useEffect, useLayoutEffect, useRef } from "react";
import styles from "./document-drawer.module.css";

function overlaps(a: DOMRect, b: DOMRect) {
  return a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
}

/** A controlled, nonmodal drawer over the canvas. Its contents stay mounted while closed. */
export function DocumentDrawer({
  open,
  onOpenChange,
  toggleLabel,
  label,
  panelRef,
  flashTicket = 0,
  children,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  toggleLabel: string;
  label: string;
  /** Shared with DocumentPanel for selection scrolling and content focus. */
  panelRef: RefObject<HTMLElement | null>;
  /** Incremented to flash the handle once, when the closed drawer's contents change. */
  flashTicket?: number;
  children?: ReactNode;
}) {
  const drawer = useRef<HTMLDivElement>(null);
  const toggle = useRef<HTMLButtonElement>(null);

  // Escape from either the handle or its contents closes the open drawer and returns focus to the
  // always-visible handle. The drawer takes that key, so that the workspace's own Escape, such as
  // dropping a relationship tool's start, waits for the next one.
  useEffect(() => {
    const element = drawer.current;
    if (!element || !open) return;
    function onKeyDown(event: KeyboardEvent) {
      if (event.key !== "Escape") return;
      event.preventDefault();
      onOpenChange(false);
      toggle.current?.focus();
    }
    element.addEventListener("keydown", onKeyDown);
    return () => element.removeEventListener("keydown", onKeyDown);
  }, [open, onOpenChange]);

  // Static HTML must stay readable without JavaScript. On the client, the layout effect removes
  // inert before DocumentPanel's passive title-focus effect in the same update that opens it.
  // Closing excludes content from tab order and accessibility before the slide finishes.
  useLayoutEffect(() => {
    if (panelRef.current) panelRef.current.inert = !open;
  }, [open, panelRef]);

  // Keep keyboard focus visible when it lands on canvas content covered by the open panel.
  // Pointer focus cannot reach covered elements; the rest of the workspace stays interactive.
  // A modal dialog sits above everything, and the dock and its notices above the drawer, so the
  // panel never covers what they hold.
  useEffect(() => {
    if (!open) return;
    function onFocusIn(event: FocusEvent) {
      const focused = event.target;
      if (!(focused instanceof Element) || !panelRef.current) return;
      if (drawer.current?.contains(focused) || !focused.matches(":focus-visible")) return;
      if (focused.closest("dialog, [data-above-drawer]")) return;
      const focusedRect = focused.getBoundingClientRect();
      const panelRect = panelRef.current.getBoundingClientRect();
      // The panel cannot hide an element wider than itself, such as the canvas region that takes
      // focus after a deletion; part of it always stays in view.
      if (focusedRect.width > panelRect.width || !overlaps(focusedRect, panelRect)) return;
      onOpenChange(false);
    }
    document.addEventListener("focusin", onFocusIn);
    return () => document.removeEventListener("focusin", onFocusIn);
  }, [open, onOpenChange, panelRef]);

  // Each new flash ticket flashes the handle once, restarting a flash still under way. Opening the
  // drawer cuts it short, and the mark goes when the flash ends, so that nothing replays it later.
  useEffect(() => {
    const element = toggle.current;
    if (!element || flashTicket === 0) return;
    element.removeAttribute("data-flashing");
    // Reading the layout between removing the mark and setting it again restarts the animation.
    void element.offsetWidth;
    element.setAttribute("data-flashing", "");
  }, [flashTicket]);
  useEffect(() => {
    if (open) toggle.current?.removeAttribute("data-flashing");
  }, [open]);

  return (
    <div
      ref={drawer}
      className={[styles["document-drawer"], open ? styles["is-open"] : ""]
        .filter(Boolean)
        .join(" ")}
    >
      <button
        ref={toggle}
        type="button"
        className={styles["document-panel-toggle"]}
        aria-expanded={open}
        aria-controls="document-panel"
        onClick={() => onOpenChange(!open)}
        onAnimationEnd={(event) => event.currentTarget.removeAttribute("data-flashing")}
      >
        <svg
          className={styles["panel-toggle-chevron"]}
          width="18"
          height="18"
          viewBox="0 0 24 24"
          fill="none"
          aria-hidden="true"
        >
          <path d="m14 7-5 5 5 5" />
        </svg>
        <span className={styles["document-panel-toggle-label"]}>{toggleLabel}</span>
      </button>
      <aside
        ref={panelRef}
        id="document-panel"
        className={styles["workspace-panel"]}
        aria-label={label}
        tabIndex={-1}
      >
        {children}
      </aside>
    </div>
  );
}
