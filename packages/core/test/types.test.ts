import { expectTypeOf, it } from "vitest";
import type {
  DocumentStatus,
  documentProperties,
  edgeProperties,
  FlowDocument,
  FlowEdge,
  FlowGroup,
  FlowNode,
  groupProperties,
  Link,
  linkProperties,
  Metadata,
  nodeProperties,
  Position,
  positionProperties,
  Snippet,
  snippetProperties,
} from "../src";

/** The properties a type names, without the index signature that admits any other. */
type Named<T> = keyof {
  [Key in keyof T as string extends Key ? never : number extends Key ? never : Key]: T[Key];
};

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

it("lists the properties each document type names, and no others", () => {
  expectTypeOf<(typeof documentProperties)[number]>().toEqualTypeOf<Named<FlowDocument>>();
  expectTypeOf<(typeof nodeProperties)[number]>().toEqualTypeOf<Named<FlowNode>>();
  expectTypeOf<(typeof edgeProperties)[number]>().toEqualTypeOf<Named<FlowEdge>>();
  expectTypeOf<(typeof groupProperties)[number]>().toEqualTypeOf<Named<FlowGroup>>();
  expectTypeOf<(typeof snippetProperties)[number]>().toEqualTypeOf<Named<Snippet>>();
  expectTypeOf<(typeof linkProperties)[number]>().toEqualTypeOf<Named<Link>>();
  expectTypeOf<(typeof positionProperties)[number]>().toEqualTypeOf<Named<Position>>();
});
