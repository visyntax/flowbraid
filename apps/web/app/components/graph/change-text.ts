import { type ChangeKind, edgeSchema, groupSchema, nodeSchema } from "flowbraid";
import type { ElementRef } from "./canvas-model";

/**
 * The words of a comparison, shared by the canvas's marks and peek and the panel's list: each kind
 * of change, and the properties that differ.
 */
export const changeKeys = {
  added: "changeAdded",
  removed: "changeRemoved",
  changed: "changeChanged",
} as const satisfies Record<ChangeKind, string>;

const labelEntries = [
  ["name", "fieldName"],
  ["type", "fieldKind"],
  ["platform", "fieldPlatform"],
  ["external", "external"],
  ["boundary", "boundaryLabel"],
  ["cluster", "clusterLabel"],
  ["from", "fromNode"],
  ["to", "toNode"],
  ["label", "fieldLabel"],
  ["events", "events"],
  ["environment", "environment"],
  ["asOf", "asOf"],
  ["description", "fieldDescription"],
  ["notes", "notesTitle"],
  ["snippets", "snippetsTitle"],
  ["links", "linksTitle"],
  ["tags", "tagsTitle"],
  ["status", "fieldStatus"],
  ["metadata", "metadataTitle"],
] as const;

/** The words for each property the format defines, by its name; a Map, since one may be "__proto__". */
export const propertyLabels: ReadonlyMap<string, (typeof labelEntries)[number][1]> = new Map(
  labelEntries,
);

/** The properties the format defines for each kind of element. */
const formatProperties: Record<ElementRef["kind"], ReadonlySet<string>> = {
  node: new Set(Object.keys(nodeSchema.shape)),
  edge: new Set(Object.keys(edgeSchema.shape)),
  boundary: new Set(Object.keys(groupSchema.shape)),
  cluster: new Set(Object.keys(groupSchema.shape)),
};

/**
 * The words for an element's property, or undefined for one the format does not define for that
 * kind of element, which goes by its own name.
 */
export function propertyLabel(kind: ElementRef["kind"], property: string) {
  return formatProperties[kind].has(property) ? propertyLabels.get(property) : undefined;
}
