import { expectTypeOf, it } from "vitest";
import type {
  DocumentStatus,
  FlowDocument,
  FlowEdge,
  FlowGroup,
  FlowNode,
  Link,
  Metadata,
} from "../src";

it("keeps unknown properties in the document types", () => {
  const document: FlowDocument = {
    format: "flowbraid",
    version: 1,
    nodes: [{ id: "a", type: "app", name: "A", color: "red" }],
    edges: [],
    owner: "team-commerce",
  };
  expectTypeOf(document.owner).toEqualTypeOf<unknown>();
  expectTypeOf(document.nodes[0]).toEqualTypeOf<FlowNode | undefined>();
  expectTypeOf(document.edges).toEqualTypeOf<FlowEdge[]>();
  expectTypeOf(document.boundaries).toEqualTypeOf<FlowGroup[] | undefined>();
  expectTypeOf(document.clusters).toEqualTypeOf<FlowGroup[] | undefined>();
});

it("types the document's own fields and metadata values", () => {
  const document: FlowDocument = { format: "flowbraid", version: 1, nodes: [], edges: [] };
  expectTypeOf(document.environment).toEqualTypeOf<string | undefined>();
  expectTypeOf(document.asOf).toEqualTypeOf<string | undefined>();
  expectTypeOf(document.status).toEqualTypeOf<DocumentStatus | undefined>();
  expectTypeOf<DocumentStatus>().toEqualTypeOf<"planned" | "applied">();
  expectTypeOf(document.notes).toEqualTypeOf<string | undefined>();
  expectTypeOf(document.links).toEqualTypeOf<Link[] | undefined>();
  expectTypeOf<Metadata>().toEqualTypeOf<Record<string, string | string[]>>();
  expectTypeOf(document.metadata).toEqualTypeOf<Metadata | undefined>();
});
