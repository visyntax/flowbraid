import { commerceExample, commercePlanExample } from "../../samples/commerce";
import { inventoryExample } from "../../samples/inventory";
import { settlementExample } from "../../samples/settlement";
import { trackingExample } from "../../samples/tracking";
import type { WorkspaceDocument } from "./document-list";

/**
 * The samples everyone sees, in order: the samples page opens the first one by default, and a plan
 * follows the document it is drawn from. The home shows them as cards. The ids are the samples'
 * addresses on the samples page.
 */
export const publicSamples: readonly [WorkspaceDocument, ...WorkspaceDocument[]] = [
  { id: "settlement", document: settlementExample },
  { id: "tracking", document: trackingExample },
  { id: "commerce", document: commerceExample },
  { id: "commerce-v2", document: commercePlanExample },
  { id: "inventory", document: inventoryExample },
];

/** The sample whose id the address's part from "#" names, or else the first one. */
export function addressedSample(
  samples: readonly [WorkspaceDocument, ...WorkspaceDocument[]],
  hash: string,
): WorkspaceDocument {
  return samples.find(({ id }) => hash === `#${id}`) ?? samples[0];
}
