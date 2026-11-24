import {
  type ReactNode,
  type RefObject,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { useTranslation } from "react-i18next";
import styles from "./workspace-frame.module.css";

/** What the stacked layout's bar shows in place of the list. */
export type FrameBar = {
  /** The list's title, shown alone while there is no document to show. */
  title: string;
  /** The shown document. Without it the bar cannot be pressed, as in the empty workspace. */
  current?:
    | {
        name: string;
        /** What follows the name on its line, such as a planned document's badge. */
        badge?: ReactNode;
        description?: string | undefined;
        /** How many documents the list holds, such as "4 documents". */
        count: string;
        /** The shown document's action, such as deleting or copying it. */
        action?: ReactNode;
      }
    | undefined;
};

/**
 * The narrowest and the lowest graph area a frame for small screens shows, in CSS px, as the share
 * page's does; other frames need MIN_CANVAS_WIDTH and a 480px viewport. The canvas and the dock
 * take the width as their `minWidth`. Both must match the small screens' queries in
 * workspace-frame.module.css.
 */
export const SMALL_SCREEN_CANVAS_WIDTH = 360;
export const SMALL_SCREEN_CANVAS_HEIGHT = 240;

/**
 * The layout the workspace, the samples page and the share page share: the list column, the canvas
 * box and the notice shown instead of both at unsupported sizes. The pages fill the list and the
 * canvas box. In the stacked layout a bar shows the current document instead of the list, and
 * pressing it slides the list down over the canvas as a drawer. CSS decides the layout; the frame
 * reads it from whether the bar is shown. Without a list, as on the share page, the canvas box
 * takes the whole width at every size.
 */
export function WorkspaceFrame({
  heading,
  list,
  bar,
  smallScreens = false,
  focusTicket = 0,
  canvasRef,
  children,
}: {
  /** The page heading: the shown document's name. The panel that shows it starts closed, so the
      heading is visually hidden. Without it the page names itself elsewhere, as the share page's
      bar does. */
  heading?: string | undefined;
  /** The navigation column's content. */
  list?: ReactNode;
  /** The stacked layout's bar, with the list. */
  bar?: FrameBar | undefined;
  /** The frame shows down to the small screens' graph area, with its own notice below it. Its
      height is that of the area the page gives the frame, which must be a size container named
      frame-area, as under the share page's bar. */
  smallScreens?: boolean;
  /** Incremented to move focus to the shown document, such as after the one before was deleted.
      The list moves it to its item; while the stacked layout's drawer is closed, the bar takes it. */
  focusTicket?: number;
  /** The canvas box, which the pages measure to know whether the canvas, and with it the dock, is
      shown. */
  canvasRef?: RefObject<HTMLDivElement | null> | undefined;
  /** The canvas box's content: the canvas, the dock and the drawer. */
  children: ReactNode;
}) {
  const { t } = useTranslation();
  const main = useRef<HTMLElement>(null);
  const barBox = useRef<HTMLDivElement>(null);
  const toggle = useRef<HTMLButtonElement>(null);
  const listBox = useRef<HTMLDivElement>(null);
  // Whether the bar is shown, that is, whether the layout is stacked.
  const [stacked, setStacked] = useState(false);
  const [listOpen, setListOpen] = useState(false);
  // The drawer belongs to the stacked layout: widening to two columns closes it for good.
  if (listOpen && (!stacked || !bar?.current)) setListOpen(false);

  useLayoutEffect(() => {
    const element = barBox.current;
    if (!element) return;
    const update = () => setStacked(getComputedStyle(element).display !== "none");
    update();
    // Hiding or showing the bar changes its size, which is all the layout queries change.
    const observer = new ResizeObserver(update);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  // Like the document drawer, the closed list leaves the tab order and the accessibility tree at
  // once, before its slide ends. As a column it is never inert. Static HTML carries no inert.
  useLayoutEffect(() => {
    if (listBox.current) listBox.current.inert = stacked && !listOpen;
  }, [stacked, listOpen]);

  // Opening moves focus to the shown document's item, which scrolls into the drawer's view.
  useEffect(() => {
    if (listOpen) listBox.current?.querySelector<HTMLElement>('[aria-current="true"]')?.focus();
  }, [listOpen]);

  useEffect(() => {
    if (!listOpen) return;
    const element = listBox.current;
    if (!element) return;
    const close = () => {
      setListOpen(false);
      toggle.current?.focus();
    };
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") close();
    }
    // Every button in the drawer closes it: a document item chooses a document, and the title
    // row's buttons go on to open the file picker or the new document dialog. The shown
    // document's action is on the bar.
    function onClick(event: MouseEvent) {
      if (event.target instanceof Element && event.target.closest("button")) close();
    }
    // The drawer covers the canvas box. Focus that lands there closes it, so that the focused
    // element is never hidden. The header and the bar stay in view and keep it open.
    function onFocusIn(event: FocusEvent) {
      const focused = event.target;
      if (!(focused instanceof Node) || !main.current?.contains(focused)) return;
      if (element?.contains(focused) || barBox.current?.contains(focused)) return;
      setListOpen(false);
    }
    element.addEventListener("keydown", onKeyDown);
    element.addEventListener("click", onClick);
    document.addEventListener("focusin", onFocusIn);
    return () => {
      element.removeEventListener("keydown", onKeyDown);
      element.removeEventListener("click", onClick);
      document.removeEventListener("focusin", onFocusIn);
    };
  }, [listOpen]);

  // The list item cannot take focus while the drawer hides it; the bar shows the same document.
  const handledTicket = useRef(focusTicket);
  useEffect(() => {
    if (handledTicket.current === focusTicket) return;
    handledTicket.current = focusTicket;
    if (stacked && !listOpen) toggle.current?.focus();
  }, [focusTicket, stacked, listOpen]);

  return (
    // The shell is the size container the layout queries measure.
    <div
      className={[
        styles["workspace-shell"],
        list === undefined ? styles.single : "",
        smallScreens ? styles["small-screens"] : "",
      ]
        .filter(Boolean)
        .join(" ")}
    >
      <main ref={main} id="main" className={styles.workspace} tabIndex={-1}>
        {heading !== undefined ? <h1 className="visually-hidden">{heading}</h1> : null}
        {bar ? (
          <div ref={barBox} className={styles["workspace-bar"]}>
            {bar.current ? (
              <button
                ref={toggle}
                type="button"
                className={[styles["bar-summary"], styles["bar-toggle"]].join(" ")}
                aria-expanded={listOpen}
                aria-controls="document-list"
                onClick={() => setListOpen(!listOpen)}
                onKeyDown={(event) => {
                  if (event.key === "Escape" && listOpen) setListOpen(false);
                }}
              >
                <span className={styles["bar-text"]}>
                  <span className={styles["bar-title"]}>
                    <span className={styles["bar-name"]}>{bar.current.name}</span>
                    {bar.current.badge}
                  </span>
                  <span className={styles["bar-description"]}>{bar.current.description}</span>
                </span>
                <span className={styles["bar-count"]}>{bar.current.count}</span>
                <svg
                  className={styles["bar-chevron"]}
                  width="18"
                  height="18"
                  viewBox="0 0 24 24"
                  fill="none"
                  aria-hidden="true"
                >
                  <path d="m7 10 5 5 5-5" />
                </svg>
              </button>
            ) : (
              // The same box as the button, so the bar keeps its height when documents load.
              <div className={[styles["bar-summary"], styles["is-empty"]].join(" ")}>
                <span className={styles["bar-text"]}>
                  <span className={styles["bar-name"]}>{bar.title}</span>
                  <span className={styles["bar-description"]} />
                </span>
              </div>
            )}
            {bar.current?.action ? (
              <div className={styles["bar-action"]}>{bar.current.action}</div>
            ) : null}
          </div>
        ) : null}
        {list !== undefined ? (
          <div
            ref={listBox}
            id="document-list"
            className={[styles["workspace-list"], listOpen ? styles["is-open"] : ""]
              .filter(Boolean)
              .join(" ")}
          >
            {list}
          </div>
        ) : null}
        <div ref={canvasRef} className={styles["workspace-canvas"]}>
          {children}
          {/* The canvas region's description for assistive technology. The visible instructions
              and the legend are on the guide page (/guide). */}
          <div className="visually-hidden">
            <p id="graph-help">{t("graphHelp")}</p>
            <p id="graph-keyboard-help">{t("graphKeyboardHelp")}</p>
          </div>
        </div>
        {/* Shown by CSS instead of the list and the canvas below a 640px graph area or a 480px
            viewport, or below the small screens' graph area. */}
        <section className={styles["workspace-notice"]} aria-labelledby="workspace-notice-title">
          <h2 id="workspace-notice-title">{t("unsupportedSizeTitle")}</h2>
          <p>
            {smallScreens
              ? t("unsupportedSmallScreenSize", {
                  width: SMALL_SCREEN_CANVAS_WIDTH,
                  height: SMALL_SCREEN_CANVAS_HEIGHT,
                })
              : t("unsupportedSize")}
          </p>
        </section>
      </main>
    </div>
  );
}
