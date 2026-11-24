/**
 * Text entry and dialogs keep the editing keys (Delete, Backspace, undo and redo) for their own
 * content, so the workspace shortcuts leave key presses from there alone. While a dialog is open
 * they leave every key alone: the dialogs are modal, so the page behind them is inert even when
 * focus has fallen out of the dialog to the body.
 */
export function keepsEditingKeys(target: EventTarget | null): boolean {
  return (
    document.querySelector("dialog[open]") !== null ||
    (target instanceof Element &&
      target.closest(
        "input, textarea, select, [contenteditable]:not([contenteditable='false']), dialog, [role='dialog']",
      ) !== null)
  );
}
