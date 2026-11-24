import { type ReactNode, useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useTranslation } from "react-i18next";
import { Button } from "../ui/button";
import styles from "./form-dialog.module.css";

/**
 * Moves focus to the element with the given id once it is rendered: a field with an error, a new
 * list item or an input that just opened. With `center` it also scrolls the element to the middle
 * of the fields, so that a message under it shows too; the modals point at their first error so.
 */
export function useFocusRequest(): (id: string, center?: boolean) => void {
  const [request, setRequest] = useState<{ id: string; center: boolean } | null>(null);
  useEffect(() => {
    if (!request) return;
    const element = document.getElementById(request.id);
    if (!element) return;
    element.focus({ preventScroll: request.center });
    if (request.center) element.scrollIntoView({ block: "center" });
  }, [request]);
  return (id, center = false) => setRequest({ id, center });
}

/**
 * A modal dialog holding a form: the title, then the fields, which scroll inside on a short window
 * while the title and the buttons stay, then "Cancel" and the submit button. It opens when it is
 * mounted, with focus on the first field. It is drawn at the end of the body: a layout switch
 * hides the side of the page that opened it, and a dialog left there would stay modal but unseen.
 * Escape and "Cancel" close it, clicking outside does not, and `onSubmit` decides whether
 * submitting does. While the draft differs from what the form first showed, or a chip input holds
 * text it has not added, Escape and "Cancel" first ask whether to discard it. A `wide` dialog is as
 * large as the window allows, for the code modal: its body does not scroll, and its first child
 * takes the height the others leave. A `headAction` at the title's right leaves the dialog for
 * another one, asking first like "Cancel"; a `headAside` there acts within the dialog.
 */
export function FormDialog({
  title,
  submitLabel,
  onSubmit,
  onClose,
  failure,
  dirty = false,
  wide = false,
  headAction,
  headAside,
  children,
}: {
  title: string;
  submitLabel: string;
  /** Called on submit with a way to close the dialog, for example once the input is valid. */
  onSubmit: (close: () => void) => void;
  /** Called once the dialog has closed, whichever way. */
  onClose: () => void;
  /** Why submitting did not work, shown beside the buttons. */
  failure?: string | undefined;
  /** Whether the draft differs from what the form first showed. */
  dirty?: boolean;
  wide?: boolean;
  /**
   * A way to another dialog, such as the document modal's to the code modal: the dialog closes,
   * focus goes back to what opened it, and then `onSelect` opens the other one.
   */
  headAction?: { label: string; glyph: ReactNode; onSelect: () => void } | undefined;
  /**
   * What else sits at the title's right and acts within the dialog, such as the code modal's
   * "Copy rules for AI".
   */
  headAside?: ReactNode;
  children: ReactNode;
}) {
  const { t } = useTranslation();
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  // Focus goes back to what opened the dialog, while it is still there and nothing else has taken
  // focus meanwhile, such as a document just created; the page decides where it goes otherwise.
  const opener = useRef<Element | null>(null);
  useEffect(() => {
    if (!dialog.current || dialog.current.open) return;
    opener.current = document.activeElement;
    dialog.current.showModal();
    // Chrome starts on the fields area itself once it scrolls, as it comes before the inputs in it.
    dialog.current.querySelector<HTMLElement>("input, select, textarea")?.focus();
  }, []);
  const close = () => dialog.current?.close();

  // Escape and "Cancel" ask before a changed draft is discarded. Escape is handled on keydown, not
  // through the cancel event: Chrome lets a second Escape close the dialog even when its cancel
  // event is prevented, unless the person did something in between.
  const [asking, setAsking] = useState(false);
  // Text typed into a chip input is not in the draft until the input adds it, at the latest when
  // focus leaves it, so only the focused input can hold some. It says so with `data-pending`.
  const changed = () => dirty || document.activeElement?.hasAttribute("data-pending") === true;
  // Where focus was when the question came, to go back there when the person keeps editing.
  const resume = useRef<HTMLElement | null>(null);
  // What leaving for another dialog goes on to once this one has closed; the question keeps it
  // until the person discards the draft.
  const leaving = useRef<(() => void) | null>(null);
  const ask = (then?: () => void) => {
    resume.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    leaving.current = then ?? null;
    setAsking(true);
  };
  useEffect(() => {
    if (asking) return;
    if (resume.current?.isConnected && dialog.current?.open) resume.current.focus();
    resume.current = null;
  }, [asking]);

  return createPortal(
    <>
      <dialog
        ref={dialog}
        className={wide ? `${styles.dialog} ${styles.wide}` : styles.dialog}
        aria-labelledby={titleId}
        onKeyDown={(event) => {
          if (event.key !== "Escape" || event.nativeEvent.isComposing || !changed()) return;
          event.preventDefault();
          ask();
        }}
        onCancel={(event) => {
          // Close requests other than Escape, where the browser still lets the page ask.
          if (!changed()) return;
          event.preventDefault();
          ask();
        }}
        onClose={(event) => {
          const active = document.activeElement;
          const unclaimed =
            !active || active === document.body || event.currentTarget.contains(active);
          if (unclaimed && opener.current instanceof HTMLElement && opener.current.isConnected) {
            opener.current.focus({ preventScroll: true });
          }
          onClose();
          const then = leaving.current;
          leaving.current = null;
          then?.();
        }}
      >
        <form
          className={styles.form}
          noValidate
          onSubmit={(event) => {
            event.preventDefault();
            onSubmit(close);
          }}
        >
          <header className={styles.head}>
            <h2 id={titleId}>{title}</h2>
            {headAction ? (
              <Button
                variant="quiet"
                size="sm"
                className={styles["head-action"]}
                aria-haspopup="dialog"
                onClick={() => {
                  if (changed()) {
                    ask(headAction.onSelect);
                    return;
                  }
                  leaving.current = headAction.onSelect;
                  close();
                }}
              >
                {headAction.glyph}
                {headAction.label}
              </Button>
            ) : null}
            {headAside}
          </header>
          <div className={styles.body}>{children}</div>
          <footer className={styles.actions}>
            {failure ? (
              <p className={styles.failure} role="alert">
                {failure}
              </p>
            ) : null}
            <Button variant="secondary" size="sm" onClick={() => (changed() ? ask() : close())}>
              {t("cancel")}
            </Button>
            <Button type="submit" size="sm">
              {submitLabel}
            </Button>
          </footer>
        </form>
      </dialog>
      <DiscardQuestion
        open={asking}
        onKeep={() => {
          leaving.current = null;
          setAsking(false);
        }}
        onDiscard={() => {
          setAsking(false);
          close();
        }}
      />
    </>,
    document.body,
  );
}

/**
 * The question before a changed draft is discarded: a small dialog over the modal, the delete
 * confirmation's box, starting on "Keep editing". Escape keeps editing too. It is handled on keydown
 * like the modal's own Escape: left to the browser, Chrome groups this dialog with the modal after a
 * few questions and closes both. A close from the browser without an answer also keeps editing.
 */
function DiscardQuestion({
  open,
  onKeep,
  onDiscard,
}: {
  open: boolean;
  onKeep: () => void;
  onDiscard: () => void;
}) {
  const { t } = useTranslation();
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  useEffect(() => {
    const element = dialog.current;
    if (!element) return;
    if (open && !element.open) {
      element.returnValue = "";
      element.showModal();
    }
    if (!open && element.open) element.close("answered");
  }, [open]);
  // The question closes before the modal hears the answer, so focus can go back into the modal.
  const answer = (then: () => void) => {
    dialog.current?.close("answered");
    then();
  };
  return (
    <dialog
      ref={dialog}
      className={styles.question}
      aria-labelledby={titleId}
      aria-describedby={`${titleId}-message`}
      onKeyDown={(event) => {
        if (event.key !== "Escape" || event.nativeEvent.isComposing) return;
        event.preventDefault();
        answer(onKeep);
      }}
      onCancel={(event) => {
        event.preventDefault();
        answer(onKeep);
      }}
      onClose={(event) => {
        if (event.currentTarget.returnValue !== "answered") onKeep();
      }}
    >
      <h2 id={titleId}>{t("discardTitle")}</h2>
      <p id={`${titleId}-message`}>{t("discardMessage")}</p>
      <div className={styles["question-actions"]}>
        <Button variant="secondary" size="sm" onClick={() => answer(onKeep)}>
          {t("keepEditing")}
        </Button>
        <Button size="sm" onClick={() => answer(onDiscard)}>
          {t("discard")}
        </Button>
      </div>
    </dialog>
  );
}

/** The warning triangle, decorative beside a message that says it in words. */
export function NoticeGlyph() {
  return (
    <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true" className={styles.notice}>
      <path d="M8 2.2 14.3 13.5H1.7z" />
      <path d="M8 6.2v3.4" />
      <circle cx="8" cy="11.6" r="0.75" fill="currentColor" stroke="none" />
    </svg>
  );
}

/**
 * What is wrong with a field, right under it: an error that keeps the form from being saved, then
 * warnings that do not. The field's control refers to it with `aria-describedby`.
 */
export function FieldProblems({
  id,
  error,
  warnings = [],
}: {
  id: string;
  error?: string | undefined;
  warnings?: readonly string[];
}) {
  if (!error && warnings.length === 0) return null;
  return (
    <div id={id} className={styles.problems}>
      {error ? (
        <p className={styles.error}>
          <NoticeGlyph />
          {error}
        </p>
      ) : null}
      {warnings.map((warning) => (
        <p key={warning} className={styles.warning}>
          <NoticeGlyph />
          {warning}
        </p>
      ))}
    </div>
  );
}
