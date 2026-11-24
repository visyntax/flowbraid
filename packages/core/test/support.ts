import type { ValidationIssue } from "../src";

type Properties = Record<string, unknown>;

export function makeDocument(overrides: Properties = {}): Properties {
  return { format: "flowbraid", version: 1, nodes: [], edges: [], ...overrides };
}

export function makeNode(id: string, type = "app", extra: Properties = {}): Properties {
  return { id, type, name: id, ...extra };
}

export function makeEdge(
  id: string,
  from: string,
  to: string,
  type: string,
  extra: Properties = {},
): Properties {
  return { id, from, to, type, ...extra };
}

export function codes(issues: ValidationIssue[]): string[] {
  return issues.map((issue) => issue.code);
}
