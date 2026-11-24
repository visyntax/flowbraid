import {
  type FlowDocument,
  type GroupKind,
  groupKinds,
  groupsOf,
  isPaletteColor,
  type PaletteColor,
  paletteColors,
} from "flowbraid";

/**
 * The color the canvas draws a boundary or a cluster with: the palette color it names, or else the
 * palette's color for its place among the groups of its kind, so that groups of a kind without a
 * color differ, up to six. The colors other groups name are not avoided, so a document that names
 * only some colors can draw two groups alike, and in a document that names none the first boundary
 * and the first cluster are alike.
 */
export function paletteColorOf(color: string | undefined, index: number): PaletteColor {
  if (isPaletteColor(color)) return color;
  return paletteColors[index % paletteColors.length] ?? "teal";
}

/**
 * The color a new group of `kind` is given, which the document then records: the first palette
 * color no boundary and no cluster is drawn with. When every color is drawn, it is the one the
 * canvas would draw the new group with without a color. Recorded, it stays when another group is
 * deleted, unlike a color that follows the group's place.
 */
export function unusedPaletteColor(doc: FlowDocument, kind: GroupKind): PaletteColor {
  const drawn = new Set(
    groupKinds.flatMap((each) =>
      groupsOf(doc, each).map((group, index) => paletteColorOf(group.color, index)),
    ),
  );
  return (
    paletteColors.find((color) => !drawn.has(color)) ??
    paletteColorOf(undefined, groupsOf(doc, kind).length)
  );
}
