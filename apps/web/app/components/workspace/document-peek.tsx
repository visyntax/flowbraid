import type { FlowDocument } from "flowbraid";
import {
  type FocusEvent,
  type PointerEvent,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";
import { useTranslation } from "react-i18next";
import { DOCUMENT_DESCRIPTION_MAX_LENGTH, DOCUMENT_NAME_MAX_LENGTH } from "./document-form";
import styles from "./document-list.module.css";
import { clipped, documentTitle } from "./document-title";
import { PlannedBadge } from "./planned-badge";

// The canvas's peek waits as long before it opens and after the pointer leaves.
const OPEN_DELAY = 300;
const CLOSE_DELAY = 80;
// Room between the list and the card, and between the card and the window's edges.
const GAP = 8;

type Anchor = { id: string; item: HTMLElement };

/**
 * When the document list's peek opens: after the pointer rests on an item for 300ms, at once
 * while another item's card is open, and when the keyboard focuses an item. Leaving the item
 * closes it 80ms later; a click, blur, Escape, scrolling and resizing close it at once, and Escape
 * also keeps a waiting one from opening. Touch never opens it.
 */
export function useDocumentPeek() {
  const [anchor, setAnchor] = useState<Anchor | null>(null);
  const timer = useRef<number | undefined>(undefined);
  // Whether a card is open, for the handlers: moving to another item then switches at once.
  const open = useRef(false);
  useEffect(() => {
    open.current = anchor !== null;
  }, [anchor]);

  const close = useCallback(() => {
    window.clearTimeout(timer.current);
    setAnchor(null);
  }, []);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  // Escape listens while the list is there, so it also cancels a card still waiting to open.
  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") close();
    }
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [close]);

  useEffect(() => {
    if (!anchor) return;
    // Scroll events do not bubble, so the capture phase catches the list's and the page's.
    document.addEventListener("scroll", close, true);
    window.addEventListener("resize", close);
    return () => {
      document.removeEventListener("scroll", close, true);
      window.removeEventListener("resize", close);
    };
  }, [anchor, close]);

  /** The handlers an item's button spreads; its own click also calls `close`. */
  const itemHandlers = (id: string) => ({
    onPointerEnter(event: PointerEvent<HTMLElement>) {
      if (event.pointerType !== "mouse") return;
      window.clearTimeout(timer.current);
      const item = event.currentTarget;
      if (open.current) setAnchor({ id, item });
      else timer.current = window.setTimeout(() => setAnchor({ id, item }), OPEN_DELAY);
    },
    onPointerLeave(event: PointerEvent<HTMLElement>) {
      if (event.pointerType !== "mouse") return;
      window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => setAnchor(null), CLOSE_DELAY);
    },
    onFocus(event: FocusEvent<HTMLElement>) {
      if (!event.currentTarget.matches(":focus-visible")) return;
      window.clearTimeout(timer.current);
      setAnchor({ id, item: event.currentTarget });
    },
    onBlur: close,
  });

  return { anchor, close, itemHandlers };
}

/**
 * The document list's peek: a card beside the list, level with the item, that shows the whole
 * name and description up to the document modal's limits (longer ones, from an imported file or a
 * copy's name, end in an ellipsis), a planned document's badge after the name, and when the
 * document was added to the workspace. Like the canvas's peek it takes no pointer events and is
 * hidden from assistive technology: the item already reads the same name and description. It
 * opens only where the list has room at its right, so never in the stacked layout's drawer. It
 * lives in `body`, outside the list's scroller and the shell, whose containment would otherwise
 * place and clip it.
 */
export function DocumentPeek({
  item,
  doc,
  createdAt,
}: {
  /** The item's button the card stands beside. */
  item: HTMLElement;
  doc: FlowDocument;
  /** When the document was saved first; samples have none. */
  createdAt?: number | undefined;
}) {
  const { t, i18n } = useTranslation();
  const card = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const element = card.current;
    if (!element) return;
    const list = item.closest("nav")?.getBoundingClientRect();
    const left = (list?.right ?? item.getBoundingClientRect().right) + GAP;
    if (left + element.offsetWidth > window.innerWidth - GAP) {
      element.style.visibility = "hidden";
      return;
    }
    const top = Math.max(
      GAP,
      Math.min(item.getBoundingClientRect().top, window.innerHeight - element.offsetHeight - GAP),
    );
    element.style.left = `${left}px`;
    element.style.top = `${top}px`;
    element.style.visibility = "visible";
  });

  const added =
    createdAt === undefined
      ? undefined
      : new Intl.DateTimeFormat(i18n.language, { dateStyle: "medium", timeStyle: "short" }).format(
          createdAt,
        );
  return createPortal(
    <div ref={card} className={styles.peek} aria-hidden="true">
      <p className={styles["peek-name"]}>
        {clipped(documentTitle(doc.name, t("untitledDocument")), DOCUMENT_NAME_MAX_LENGTH)}{" "}
        <PlannedBadge doc={doc} />
      </p>
      {doc.description ? (
        <p className={styles["peek-description"]}>
          {clipped(doc.description, DOCUMENT_DESCRIPTION_MAX_LENGTH)}
        </p>
      ) : null}
      {added ? (
        <p className={styles["peek-added"]}>{t("documentAddedAt", { time: added })}</p>
      ) : null}
    </div>,
    document.body,
  );
}
