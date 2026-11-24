/** A rectangle measured in CSS pixels relative to the canvas. */
export type PeekBounds = { left: number; top: number; right: number; bottom: number };
type Size = { width: number; height: number };
type Placement = { left: number; top: number };

/**
 * Prefer clearing the whole label group, then fall back to clearing just the target chip.
 * In each pass try above, below, right, then left, centered on the chip and inside the canvas.
 * If no side fits, the details panel still holds the content.
 */
export function placeChipPeek(
  anchor: PeekBounds,
  card: Size,
  area: PeekBounds,
  gap: number,
  group?: PeekBounds,
): Placement | null {
  if (card.width > area.right - area.left || card.height > area.bottom - area.top) return null;
  const centeredLeft = Math.max(
    area.left,
    Math.min((anchor.left + anchor.right - card.width) / 2, area.right - card.width),
  );
  const centeredTop = Math.max(
    area.top,
    Math.min((anchor.top + anchor.bottom - card.height) / 2, area.bottom - card.height),
  );
  const beside = (avoid: PeekBounds): Placement | null => {
    const candidates = [
      { left: centeredLeft, top: avoid.top - gap - card.height },
      { left: centeredLeft, top: avoid.bottom + gap },
      { left: avoid.right + gap, top: centeredTop },
      { left: avoid.left - gap - card.width, top: centeredTop },
    ];
    return (
      candidates.find(
        ({ left, top }) =>
          left >= area.left &&
          top >= area.top &&
          left + card.width <= area.right &&
          top + card.height <= area.bottom,
      ) ?? null
    );
  };
  return (group && beside(group)) ?? beside(anchor);
}
