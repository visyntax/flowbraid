import type { PaletteColor } from "flowbraid";

/**
 * A small square in a boundary's or a cluster's color, before its name in the peeks, the panel and
 * the summary. The name beside it says which group it is, so the square is hidden from assistive
 * technology.
 */
export function ColorSwatch({ color }: { color: PaletteColor }) {
  return <span className={`color-swatch palette--${color}`} aria-hidden="true" />;
}
