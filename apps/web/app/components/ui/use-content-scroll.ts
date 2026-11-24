import { type RefObject, useLayoutEffect, useRef } from "react";
import { useLocation, useNavigationType } from "react-router";
import { createScrollPositions, scrollEntryKey } from "./scroll-positions";

/** The body scroller owns restoration; router internals and window scroll are not involved. */
export function useContentScroll(ref: RefObject<HTMLDivElement | null>) {
  const { key, pathname, search, hash } = useLocation();
  const navigationType = useNavigationType();
  const positions = useRef<ReturnType<typeof createScrollPositions> | null>(null);
  const initialKey = useRef<string | null>(key);

  useLayoutEffect(() => {
    const element = ref.current;
    if (!element) return;
    const previousRestoration = window.history.scrollRestoration;
    window.history.scrollRestoration = "manual";
    return () => {
      window.history.scrollRestoration = previousRestoration;
    };
  }, [ref]);

  useLayoutEffect(() => {
    const element = ref.current;
    if (!element) return;
    positions.current ??= createScrollPositions(() => window.sessionStorage);
    const store = positions.current;
    const entry = scrollEntryKey(window.history, `${key}:${pathname}${search}${hash}`);
    const saved = navigationType === "POP" ? store.get(entry) : undefined;
    // StrictMode replays effects; returning to this key after navigation is a normal POP.
    if (initialKey.current !== key) initialKey.current = null;
    const isInitialVisit = initialKey.current === key;
    let target: HTMLElement | null = null;
    try {
      target = hash ? document.getElementById(decodeURIComponent(hash.slice(1))) : null;
    } catch {
      // Malformed URL fragments behave like an unknown anchor.
    }
    if (target && !element.contains(target)) target = null;
    let active = true;
    let interrupted = false;
    const restore = () => {
      if (!active || interrupted) return;
      // PUSH/REPLACE without an anchor resets to 0, including a REPLACE that changes only the hash
      // (picking a sample); preventScrollReset is ignored.
      const top =
        saved ??
        (target
          ? element.scrollTop +
            target.getBoundingClientRect().top -
            element.getBoundingClientRect().top -
            (Number.parseFloat(getComputedStyle(target).scrollMarginTop) || 0)
          : 0);
      element.scrollTo({ top, behavior: "instant" });
      store.set(entry, element.scrollTop);
    };
    const remember = () => store.set(entry, element.scrollTop);
    const persist = () => {
      remember();
      store.save();
    };
    const interrupt = () => {
      interrupted = true;
      remember();
    };
    const visibility = () => {
      if (document.visibilityState === "hidden") persist();
    };
    // The inline script handles initial restoration once. Hydration leaves the page untouched: a
    // correction here, after fonts load for example, would undo a scroll the user made meanwhile.
    if (!isInitialVisit) {
      restore();
      if (saved === undefined) target?.focus({ preventScroll: true });
      // Later navigations may need font correction, but never undo a user's scroll.
      void document.fonts.ready.then(restore);
    }
    remember();
    element.addEventListener("scroll", remember);
    document.addEventListener("click", remember, true);
    document.addEventListener("keydown", interrupt, true);
    document.addEventListener("pointerdown", interrupt, true);
    document.addEventListener("touchstart", interrupt, { passive: true, capture: true });
    document.addEventListener("wheel", interrupt, { passive: true, capture: true });
    document.addEventListener("visibilitychange", visibility);
    window.addEventListener("pagehide", persist);
    return () => {
      active = false;
      // The outgoing DOM may already have shrunk. Keep its last observed position.
      store.save();
      element.removeEventListener("scroll", remember);
      document.removeEventListener("click", remember, true);
      document.removeEventListener("keydown", interrupt, true);
      document.removeEventListener("pointerdown", interrupt, true);
      document.removeEventListener("touchstart", interrupt, true);
      document.removeEventListener("wheel", interrupt, true);
      document.removeEventListener("visibilitychange", visibility);
      window.removeEventListener("pagehide", persist);
    };
  }, [ref, key, pathname, search, hash, navigationType]);

  useLayoutEffect(() => {
    const element = ref.current;
    if (!element) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.altKey || event.metaKey) return;
      if (event.ctrlKey && (event.shiftKey || (event.key !== "Home" && event.key !== "End")))
        return;
      const target = event.target;
      if (!(target instanceof HTMLElement) || element.contains(target)) return;
      // Native scrolling handles the main, tables and panels. Forward only from outside them.
      if (
        target !== document.body &&
        target !== document.documentElement &&
        !target.closest("header")
      )
        return;
      if (target.closest('button, input, select, textarea, [contenteditable="true"]')) return;
      const page = element.clientHeight * 0.9;
      let top: number;
      switch (event.key) {
        case "ArrowDown":
          top = element.scrollTop + 40;
          break;
        case "ArrowUp":
          top = element.scrollTop - 40;
          break;
        case "PageDown":
          top = element.scrollTop + page;
          break;
        case "PageUp":
          top = element.scrollTop - page;
          break;
        case " ":
          top = element.scrollTop + (event.shiftKey ? -page : page);
          break;
        case "Home":
          top = 0;
          break;
        case "End":
          top = element.scrollHeight;
          break;
        default:
          return;
      }
      event.preventDefault();
      element.scrollTo({ top, behavior: "instant" });
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [ref]);
}
