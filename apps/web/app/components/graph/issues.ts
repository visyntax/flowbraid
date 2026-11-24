import {
  type GroupKind,
  type groupCollections,
  paletteColors,
  type ValidationIssue,
} from "flowbraid";
import type { TFunction } from "i18next";
import { kindKey } from "./describe";

/**
 * The issues whose path points at the node, edge, boundary or cluster at `index` in the document's
 * array.
 */
export function issuesFor(
  issues: readonly ValidationIssue[],
  collection: "nodes" | "edges" | (typeof groupCollections)[GroupKind],
  index: number,
): ValidationIssue[] {
  return issues.filter((issue) => issue.path[0] === collection && issue.path[1] === index);
}

const duplicateIdKeys = {
  node: "issueDuplicateNodeId",
  edge: "issueDuplicateEdgeId",
  boundary: "issueDuplicateBoundaryId",
  cluster: "issueDuplicateClusterId",
} as const;

/** Translated one-line text of an issue. Every code has one, so a new code needs its text. */
export function issueText(issue: ValidationIssue, t: TFunction): string {
  switch (issue.code) {
    case "invalid-json":
      return t("issueInvalidJson");
    case "missing-property":
      return t("issueMissingProperty", { property: issue.property });
    case "invalid-type":
      return t("issueInvalidType", { expected: issue.expected });
    case "invalid-value":
      return t("issueInvalidValue", {
        expected: issue.expected.map((value) => JSON.stringify(value)).join(", "),
      });
    case "empty-value":
      return t("issueEmptyValue");
    case "invalid":
      return t("issueInvalid");
    case "unsupported-version":
      return t("issueUnsupportedVersion", {
        version: issue.version,
        supported: issue.supported.join(", "),
      });
    case "duplicate-id":
      return t(duplicateIdKeys[issue.kind], { id: issue.id });
    case "endpoint-pattern":
      return t("issueEndpointPattern", {
        type: t(issue.edgeType),
        from: t(kindKey(issue.from)),
        to: t(kindKey(issue.to)),
      });
    case "non-message-events":
      return t("issueNonMessageEvents");
    case "unknown-node":
      return t("issueUnknownNode", { node: issue.nodeId });
    case "self-loop":
      return t("issueSelfLoop");
    case "unknown-boundary":
      return t("issueUnknownBoundary", { boundary: issue.boundaryId });
    case "unknown-cluster":
      return t("issueUnknownCluster", { cluster: issue.clusterId });
    case "channel-boundary":
      return t("issueChannelBoundary");
    case "non-channel-cluster":
      return t("issueNonChannelCluster");
    case "unknown-color":
      return t("issueUnknownColor", { color: issue.color, colors: paletteColors.join(", ") });
  }
}
