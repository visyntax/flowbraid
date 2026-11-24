import { useId, useState } from "react";
import { useFocusRequest } from "./form-dialog";
import styles from "./form-dialog.module.css";

/**
 * A list field of chips, each with a remove button, then an input that adds what is typed. Enter
 * or a comma adds it, several at once when it holds commas, and so does leaving the input;
 * Backspace in the empty input removes the last chip. A removed chip hands focus to the next
 * chip's remove button, or to the input after the last chip: left with the removed button, focus
 * would fall to the body, out of reach of the dialog's keys. Keys pressed while an input method
 * composes belong to it: some browsers send Enter both before and after the last Korean syllable
 * is in, and only the second one adds. While the typed text would add chips, the input carries
 * `data-pending`: the text is not in the list yet, so `FormDialog` asks before Escape drops it. The
 * node modal's tags and the edge modal's events and tags use it.
 */
export function ChipField({
  legend,
  items,
  onChange,
  addLabel,
  removeLabel,
  hint,
  hintId,
  mono = false,
  unique = false,
}: {
  legend: string;
  items: readonly string[];
  onChange: (items: readonly string[]) => void;
  /** The input's name and placeholder. */
  addLabel: string;
  /** The name of a chip's remove button. */
  removeLabel: (item: string) => string;
  hint: string;
  hintId: string;
  /** Square chips in the mono font, as event names are shown. */
  mono?: boolean;
  /** Leaves out what the list already has. */
  unique?: boolean;
}) {
  const [text, setText] = useState("");
  const base = useId();
  const removeId = (index: number) => `${base}-remove-${index}`;
  const inputId = `${base}-input`;
  const focus = useFocusRequest();
  const added = text
    .split(",")
    .map((item) => item.trim())
    .filter(
      (item, index, list) =>
        item !== "" && (!unique || (!items.includes(item) && list.indexOf(item) === index)),
    );
  const add = () => {
    if (added.length > 0) onChange([...items, ...added]);
    setText("");
  };
  const chipClass = mono ? `${styles.chip} ${styles["chip-mono"]}` : styles.chip;
  return (
    <fieldset className={styles.field}>
      <legend className={[styles.label, styles.legend].join(" ")}>{legend}</legend>
      <div className={styles.chips}>
        {items.map((item, index) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: items may repeat, and a chip keeps no state.
          <span key={`${index}:${item}`} className={chipClass}>
            {item}
            <button
              id={removeId(index)}
              type="button"
              className={styles["chip-remove"]}
              aria-label={removeLabel(item)}
              onClick={() => {
                onChange(items.filter((_, at) => at !== index));
                // The next chip moves up to this index.
                focus(index < items.length - 1 ? removeId(index) : inputId);
              }}
            >
              <svg viewBox="0 0 16 16" width="12" height="12" aria-hidden="true">
                <path d="m4.5 4.5 7 7M11.5 4.5l-7 7" />
              </svg>
            </button>
          </span>
        ))}
        <input
          id={inputId}
          className={styles["chip-input"]}
          aria-label={addLabel}
          aria-describedby={hintId}
          placeholder={addLabel}
          value={text}
          data-pending={added.length > 0 || undefined}
          onChange={(event) => setText(event.target.value)}
          onBlur={add}
          onKeyDown={(event) => {
            if (event.nativeEvent.isComposing) return;
            if (event.key === "Enter" || event.key === ",") {
              event.preventDefault();
              add();
            } else if (event.key === "Backspace" && text === "" && items.length > 0) {
              onChange(items.slice(0, -1));
            }
          }}
        />
      </div>
      <p id={hintId} className={styles.hint}>
        {hint}
      </p>
    </fieldset>
  );
}
