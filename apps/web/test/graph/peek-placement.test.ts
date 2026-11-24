import { describe, expect, it } from "vitest";
import { type PeekBounds, placeChipPeek } from "../../app/components/graph/peek-placement";

const area = { left: 8, top: 8, right: 752, bottom: 592 };
const card = { width: 288, height: 180 };
const gap = 10;

function assertClear(anchor: PeekBounds, size = card, bounds = area) {
  const placement = placeChipPeek(anchor, size, bounds, gap);
  expect(placement).not.toBeNull();
  if (!placement) throw new Error("Expected space beside the chip");
  const { left, top } = placement;
  expect(left).toBeGreaterThanOrEqual(bounds.left);
  expect(top).toBeGreaterThanOrEqual(bounds.top);
  expect(left + size.width).toBeLessThanOrEqual(bounds.right);
  expect(top + size.height).toBeLessThanOrEqual(bounds.bottom);
  expect(
    top + size.height + gap <= anchor.top ||
      top >= anchor.bottom + gap ||
      left + size.width + gap <= anchor.left ||
      left >= anchor.right + gap,
  ).toBe(true);
  return placement;
}

describe("chip peek placement", () => {
  it("tracks each chip in the same stack instead of their shared edge midpoint", () => {
    const upper = { left: 200, right: 400, top: 220, bottom: 260 };
    const lower = { ...upper, top: 280, bottom: 330 };
    const first = assertClear(upper);
    const second = assertClear(lower);
    expect(first.top + card.height).toBe(upper.top - gap);
    expect(second.top + card.height).toBe(lower.top - gap);
    expect(second.top - first.top).toBe(lower.top - upper.top);
  });

  it("opens below the actual lower chip when there is no room above it", () => {
    const chip = { left: 200, right: 400, top: 100, bottom: 145 };
    expect(assertClear(chip).top).toBe(chip.bottom + gap);
  });

  it.each([0.4, 1, 1.8])("uses measured CSS bounds directly at zoom %s", (zoom) => {
    const chip = { left: 200, right: 200 + 200 * zoom, top: 100, bottom: 100 + 44 * zoom };
    expect(assertClear(chip).top).toBe(chip.bottom + gap);
  });

  it("reserves the right-hand drawer handle while centering on a chip", () => {
    const chip = { left: 660, right: 730, top: 300, bottom: 350 };
    const placement = assertClear(chip);
    expect(placement.left + card.width).toBe(area.right);
  });

  it.each([
    { left: 100, right: 260, top: 170, bottom: 230 },
    { left: 450, right: 650, top: 170, bottom: 230 },
  ])("uses a side when neither above nor below fits ($left)", (chip) => {
    const shortArea = { ...area, bottom: 392 };
    const tallCard = { width: 288, height: 250 };
    assertClear(chip, tallCard, shortArea);
  });

  it("does not clamp a tall card onto the chip when no side fits", () => {
    const chip = { left: 220, right: 550, top: 170, bottom: 230 };
    expect(
      placeChipPeek(chip, { width: 288, height: 250 }, { ...area, bottom: 392 }, gap),
    ).toBeNull();
  });

  it("clears the entire group even when a position beside the chip already fits", () => {
    const chip = { left: 280, right: 380, top: 100, bottom: 140 };
    const group = { left: 180, right: 560, top: 60, bottom: 300 };
    expect(placeChipPeek(chip, card, area, gap, group)).toEqual({
      left: (chip.left + chip.right - card.width) / 2,
      top: group.bottom + gap,
    });
  });

  it("leaves room for direction headings above a lower chip", () => {
    const chip = { left: 280, right: 380, top: 350, bottom: 390 };
    const group = { left: 180, right: 560, top: 280, bottom: 400 };
    expect(placeChipPeek(chip, card, area, gap, group)?.top).toBe(group.top - gap - card.height);
  });

  it("centers a side placement on the chip while clearing the wider group", () => {
    const chip = { left: 180, right: 240, top: 130, bottom: 170 };
    const group = { left: 100, right: 260, top: 50, bottom: 350 };
    const tallCard = { width: 288, height: 250 };
    expect(placeChipPeek(chip, tallCard, { ...area, bottom: 392 }, gap, group)).toEqual({
      left: group.right + gap,
      top: (chip.top + chip.bottom - tallCard.height) / 2,
    });
  });

  it("falls back to clearing the chip when no side of the group fits", () => {
    const chip = { left: 220, right: 550, top: 100, bottom: 140 };
    const group = { left: 100, right: 650, top: 80, bottom: 420 };
    expect(placeChipPeek(chip, card, area, gap, group)).toEqual(assertClear(chip));
  });

  it("stays hidden when neither the group nor the chip has enough room", () => {
    const chip = { left: 220, right: 550, top: 170, bottom: 230 };
    const group = { left: 100, right: 650, top: 80, bottom: 320 };
    expect(
      placeChipPeek(chip, { width: 288, height: 250 }, { ...area, bottom: 392 }, gap, group),
    ).toBeNull();
  });

  it("keeps a card larger than the canvas hidden", () => {
    const chip = { left: 220, right: 400, top: 170, bottom: 230 };
    expect(placeChipPeek(chip, { width: 800, height: 180 }, area, gap)).toBeNull();
    expect(placeChipPeek(chip, { width: 288, height: 600 }, area, gap)).toBeNull();
  });
});
