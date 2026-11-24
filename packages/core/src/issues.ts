import type { EdgeType, GroupKind, NodeType } from "./document";

export type IssueSeverity = "error" | "warning";
export type IssuePath = readonly (string | number)[];

type Issue<Code extends string, Severity extends IssueSeverity> = {
  severity: Severity;
  code: Code;
  path: IssuePath;
  message: string;
};

export type ValidationIssue =
  // Structure errors
  | Issue<"invalid-json", "error">
  | (Issue<"missing-property", "error"> & { property: string })
  | (Issue<"invalid-type", "error"> & { expected: string })
  | (Issue<"invalid-value", "error"> & { expected: readonly (string | number)[] })
  | Issue<"empty-value", "error">
  | Issue<"invalid", "error">
  | (Issue<"unsupported-version", "error"> & { version: number; supported: readonly number[] })
  | (Issue<"duplicate-id", "error"> & { kind: "node" | "edge" | GroupKind; id: string })
  // Reference errors
  | (Issue<"unknown-node", "error"> & { edgeId: string; nodeId: string })
  | (Issue<"self-loop", "error"> & { edgeId: string })
  | (Issue<"unknown-boundary", "error"> & { nodeId: string; boundaryId: string })
  | (Issue<"unknown-cluster", "error"> & { nodeId: string; clusterId: string })
  // Semantic warnings
  | (Issue<"endpoint-pattern", "warning"> & {
      edgeId: string;
      edgeType: Exclude<EdgeType, "influence">;
      from: NodeType;
      to: NodeType;
    })
  | (Issue<"non-message-events", "warning"> & { edgeId: string })
  | (Issue<"channel-boundary", "warning"> & { nodeId: string; boundaryId: string })
  | (Issue<"non-channel-cluster", "warning"> & { nodeId: string; clusterId: string })
  | (Issue<"unknown-color", "warning"> & { kind: GroupKind; id: string; color: string });

export type IssueCode = ValidationIssue["code"];

export function formatIssuePath(path: IssuePath): string {
  if (path.length === 0) return "document";
  let result = "";
  for (const segment of path) {
    if (typeof segment === "number") result += `[${segment}]`;
    else result += result ? `.${segment}` : segment;
  }
  return result;
}

export function formatIssue(issue: ValidationIssue): string {
  return `${issue.severity} at ${formatIssuePath(issue.path)}: ${issue.message}`;
}
