/*
 * The glyphs of the two ways to add a document. The list's title row and the empty workspace's
 * buttons show the same pictures; each consumer's CSS draws their strokes.
 */

/** "New document": a plus. */
export function NewDocumentGlyph() {
  return (
    <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
      <path d="M8 3v10M3 8h10" />
    </svg>
  );
}

/** "Import a JSON file": an arrow rising out of a tray. */
export function ImportFileGlyph() {
  return (
    <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
      <path d="M2.5 10v2.25a1.25 1.25 0 0 0 1.25 1.25h8.5a1.25 1.25 0 0 0 1.25-1.25V10" />
      <path d="M8 10.5v-8M5 5.5l3-3 3 3" />
    </svg>
  );
}
