import { describe, expect, it } from "vitest";
import { validateDocument, validateStructure } from "../src";
import { codes, makeDocument, makeEdge, makeNode } from "./support";

describe("structure validation", () => {
  it("accepts a minimal document", () => {
    const result = validateDocument(makeDocument());
    expect(result.valid).toBe(true);
    expect(result.issues).toEqual([]);
    expect(result.document).toEqual(makeDocument());
  });

  it("rejects values that are not objects", () => {
    for (const value of ["text", null, [], 42, undefined]) {
      const result = validateStructure(value);
      expect(result.document).toBeUndefined();
      expect(result.issues).toEqual([
        expect.objectContaining({ code: "invalid-type", path: [], expected: "object" }),
      ]);
    }
  });

  it("requires format, version, nodes and edges", () => {
    const result = validateStructure({});
    expect(result.issues).toHaveLength(4);
    expect(result.issues).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ code: "missing-property", path: ["format"], property: "format" }),
        expect.objectContaining({ code: "missing-property", path: ["version"] }),
        expect.objectContaining({ code: "missing-property", path: ["nodes"] }),
        expect.objectContaining({ code: "missing-property", path: ["edges"] }),
      ]),
    );
  });

  it("checks the format identifier", () => {
    const result = validateStructure(makeDocument({ format: "event-flow" }));
    expect(result.issues).toEqual([
      expect.objectContaining({ code: "invalid-value", path: ["format"], expected: ["flowbraid"] }),
    ]);
  });

  it("requires a supported integer version", () => {
    expect(validateStructure(makeDocument({ version: "1" })).issues).toEqual([
      expect.objectContaining({ code: "invalid-type", path: ["version"], expected: "number" }),
    ]);
    expect(validateStructure(makeDocument({ version: 1.5 })).issues).toEqual([
      expect.objectContaining({ code: "invalid-type", path: ["version"], expected: "integer" }),
    ]);
    expect(validateStructure(makeDocument({ version: 2 })).issues).toEqual([
      expect.objectContaining({
        code: "unsupported-version",
        path: ["version"],
        version: 2,
        supported: [1],
      }),
    ]);
  });

  it("reports an integer version outside the safe range only as unsupported", () => {
    for (const version of [2 ** 53, -(2 ** 53), 1e21]) {
      expect(validateStructure(makeDocument({ version })).issues).toEqual([
        {
          severity: "error",
          code: "unsupported-version",
          path: ["version"],
          version,
          supported: [1],
          message: `Unsupported version ${version}. Supported versions: 1.`,
        },
      ]);
    }
  });

  it("takes a number too large for JSON.parse, which reads it as infinite, for no number", () => {
    const result = validateStructure(
      JSON.parse(`{
        "format": "flowbraid",
        "version": 1e400,
        "nodes": [{ "id": "a", "type": "app", "name": "A", "position": { "x": 1e400, "y": -1e400 } }],
        "edges": []
      }`),
    );
    expect(result.issues).toEqual([
      expect.objectContaining({ code: "invalid-type", path: ["version"], expected: "number" }),
      expect.objectContaining({
        code: "invalid-type",
        path: ["nodes", 0, "position", "x"],
        expected: "number",
      }),
      expect.objectContaining({
        code: "invalid-type",
        path: ["nodes", 0, "position", "y"],
        expected: "number",
      }),
    ]);
  });

  it("requires nodes and edges to be arrays", () => {
    const result = validateStructure(makeDocument({ nodes: {}, edges: "none" }));
    expect(result.issues).toEqual([
      expect.objectContaining({ code: "invalid-type", path: ["nodes"], expected: "array" }),
      expect.objectContaining({ code: "invalid-type", path: ["edges"], expected: "array" }),
    ]);
  });

  it("requires nodes and edges to be objects", () => {
    const result = validateStructure(makeDocument({ nodes: ["a"], edges: [null] }));
    expect(result.issues).toEqual([
      expect.objectContaining({ code: "invalid-type", path: ["nodes", 0], expected: "object" }),
      expect.objectContaining({ code: "invalid-type", path: ["edges", 0], expected: "object" }),
    ]);
  });

  it("requires node id, type and name", () => {
    const result = validateStructure(makeDocument({ nodes: [{}] }));
    expect(result.issues).toEqual([
      expect.objectContaining({
        code: "missing-property",
        path: ["nodes", 0, "id"],
        property: "id",
      }),
      expect.objectContaining({ code: "missing-property", path: ["nodes", 0, "type"] }),
      expect.objectContaining({ code: "missing-property", path: ["nodes", 0, "name"] }),
    ]);
  });

  it("requires edge id, from, to and type", () => {
    const result = validateStructure(makeDocument({ edges: [{}] }));
    expect(result.issues).toEqual([
      expect.objectContaining({ code: "missing-property", path: ["edges", 0, "id"] }),
      expect.objectContaining({ code: "missing-property", path: ["edges", 0, "from"] }),
      expect.objectContaining({ code: "missing-property", path: ["edges", 0, "to"] }),
      expect.objectContaining({ code: "missing-property", path: ["edges", 0, "type"] }),
    ]);
  });

  it("rejects empty required strings", () => {
    const result = validateStructure(
      makeDocument({
        nodes: [makeNode("", "app", { name: "" })],
        edges: [makeEdge("", "", "", "influence")],
      }),
    );
    expect(result.issues).toEqual([
      expect.objectContaining({ code: "empty-value", path: ["nodes", 0, "id"] }),
      expect.objectContaining({ code: "empty-value", path: ["nodes", 0, "name"] }),
      expect.objectContaining({ code: "empty-value", path: ["edges", 0, "id"] }),
      expect.objectContaining({ code: "empty-value", path: ["edges", 0, "from"] }),
      expect.objectContaining({ code: "empty-value", path: ["edges", 0, "to"] }),
    ]);
  });

  it("rejects unknown node and edge types", () => {
    const result = validateStructure(
      makeDocument({
        nodes: [makeNode("a", "service")],
        edges: [makeEdge("e", "a", "a", "call")],
      }),
    );
    expect(result.issues).toEqual([
      expect.objectContaining({
        code: "invalid-value",
        path: ["nodes", 0, "type"],
        expected: ["app", "topic", "queue", "store"],
      }),
      expect.objectContaining({
        code: "invalid-value",
        path: ["edges", 0, "type"],
        expected: ["publish", "subscribe", "route", "write", "read", "request", "influence"],
      }),
    ]);
  });

  it("rejects duplicate ids within nodes and within edges", () => {
    const result = validateStructure(
      makeDocument({
        nodes: [makeNode("a"), makeNode("b", "topic"), makeNode("a", "queue")],
        edges: [makeEdge("a", "a", "b", "publish"), makeEdge("a", "b", "a", "subscribe")],
      }),
    );
    expect(result.document).toBeUndefined();
    expect(result.issues).toEqual([
      expect.objectContaining({
        code: "duplicate-id",
        path: ["nodes", 2, "id"],
        kind: "node",
        id: "a",
      }),
      expect.objectContaining({
        code: "duplicate-id",
        path: ["edges", 1, "id"],
        kind: "edge",
        id: "a",
      }),
    ]);
  });

  it("checks the types of optional properties", () => {
    const result = validateStructure(
      makeDocument({
        nodes: [
          makeNode("a", "app", {
            description: null,
            tags: ["x", 1],
            external: "yes",
            position: { x: "0" },
            platform: 1,
            metadata: [],
          }),
        ],
        edges: [
          makeEdge("e", "a", "a", "influence", {
            label: 3,
            snippets: [{}],
            links: [{ title: "Docs" }],
            metadata: null,
          }),
        ],
      }),
    );
    expect(result.issues).toHaveLength(11);
    expect(result.issues).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          code: "invalid-type",
          path: ["nodes", 0, "description"],
          expected: "string",
        }),
        expect.objectContaining({
          code: "invalid-type",
          path: ["nodes", 0, "tags", 1],
          expected: "string",
        }),
        expect.objectContaining({
          code: "invalid-type",
          path: ["nodes", 0, "external"],
          expected: "boolean",
        }),
        expect.objectContaining({
          code: "invalid-type",
          path: ["nodes", 0, "position", "x"],
          expected: "number",
        }),
        expect.objectContaining({ code: "missing-property", path: ["nodes", 0, "position", "y"] }),
        expect.objectContaining({
          code: "invalid-type",
          path: ["nodes", 0, "platform"],
          expected: "string",
        }),
        expect.objectContaining({
          code: "invalid-type",
          path: ["nodes", 0, "metadata"],
          expected: "object",
        }),
        expect.objectContaining({
          code: "invalid-type",
          path: ["edges", 0, "label"],
          expected: "string",
        }),
        expect.objectContaining({
          code: "missing-property",
          path: ["edges", 0, "snippets", 0, "code"],
        }),
        expect.objectContaining({
          code: "missing-property",
          path: ["edges", 0, "links", 0, "url"],
        }),
        expect.objectContaining({
          code: "invalid-type",
          path: ["edges", 0, "metadata"],
          expected: "object",
        }),
      ]),
    );
  });

  it("checks the types of the document's own optional properties", () => {
    const result = validateStructure(
      makeDocument({
        name: 1,
        description: [],
        environment: 2,
        asOf: { date: "2026-10-14" },
        notes: false,
        links: [{ title: "Design" }, "https://example.com"],
        metadata: "none",
      }),
    );
    expect(result.issues).toEqual([
      expect.objectContaining({ code: "invalid-type", path: ["name"], expected: "string" }),
      expect.objectContaining({ code: "invalid-type", path: ["description"], expected: "string" }),
      expect.objectContaining({ code: "invalid-type", path: ["environment"], expected: "string" }),
      expect.objectContaining({ code: "invalid-type", path: ["asOf"], expected: "string" }),
      expect.objectContaining({ code: "invalid-type", path: ["notes"], expected: "string" }),
      expect.objectContaining({ code: "missing-property", path: ["links", 0, "url"] }),
      expect.objectContaining({ code: "invalid-type", path: ["links", 1], expected: "object" }),
      expect.objectContaining({ code: "invalid-type", path: ["metadata"], expected: "object" }),
    ]);
  });

  it("accepts a planned or an applied document status and nothing else", () => {
    for (const status of ["planned", "applied"]) {
      expect(validateStructure(makeDocument({ status })).issues).toEqual([]);
    }
    for (const status of ["draft", "Planned", 1, null]) {
      expect(validateStructure(makeDocument({ status })).issues).toEqual([
        expect.objectContaining({
          code: "invalid-value",
          path: ["status"],
          expected: ["planned", "applied"],
        }),
      ]);
    }
  });

  it("accepts metadata values that are strings or lists of strings, empty ones included", () => {
    const metadata = {
      team: "payments",
      partitions: "12",
      steps: ["one", "two"],
      blank: "",
      none: [],
    };
    const result = validateDocument(
      makeDocument({
        metadata,
        nodes: [makeNode("a", "app", { metadata })],
        edges: [makeEdge("e", "a", "a", "influence", { metadata })],
        boundaries: [{ id: "b", name: "B", metadata }],
        clusters: [{ id: "k", name: "K", metadata }],
      }),
    );
    expect(result.valid).toBe(true);
    expect(result.issues).toEqual([]);
  });

  it("reports any other metadata value as the wrong type, at its key", () => {
    const metadata = {
      partitions: 12,
      fifo: true,
      filterPolicy: { eventType: ["OrderCreated"] },
      owner: null,
      steps: ["one", 2],
    };
    const result = validateStructure(
      makeDocument({
        metadata,
        nodes: [makeNode("a", "app", { metadata })],
        edges: [makeEdge("e", "a", "a", "influence", { metadata })],
        boundaries: [{ id: "b", name: "B", metadata }],
        clusters: [{ id: "k", name: "K", metadata }],
      }),
    );
    expect(result.document).toBeUndefined();
    const holders: (string | number)[][] = [
      [],
      ["nodes", 0],
      ["edges", 0],
      ["boundaries", 0],
      ["clusters", 0],
    ];
    expect(result.issues).toEqual(
      holders.flatMap((holder) =>
        Object.keys(metadata).map((key) =>
          expect.objectContaining({
            severity: "error",
            code: "invalid-type",
            path: [...holder, "metadata", key],
            expected: "string | string[]",
          }),
        ),
      ),
    );
  });

  it('checks the metadata key "__proto__", which JSON keeps, like any other', () => {
    // JSON.parse keeps "__proto__" as an own property; an object literal would set the prototype.
    const metadata = () => JSON.parse('{ "team": "payments", "__proto__": 12 }');
    const result = validateStructure(
      makeDocument({
        metadata: metadata(),
        nodes: [makeNode("a", "app", { metadata: metadata() })],
        edges: [makeEdge("e", "a", "a", "influence", { metadata: metadata() })],
        boundaries: [{ id: "b", name: "B", metadata: metadata() }],
        clusters: [{ id: "k", name: "K", metadata: JSON.parse('{ "__proto__": null }') }],
      }),
    );
    expect(result.document).toBeUndefined();
    expect(result.issues).toEqual(
      [[], ["nodes", 0], ["edges", 0], ["boundaries", 0], ["clusters", 0]].map((holder) =>
        expect.objectContaining({
          code: "invalid-type",
          path: [...holder, "metadata", "__proto__"],
          expected: "string | string[]",
        }),
      ),
    );
    const fine = JSON.parse('{ "__proto__": ["one", "two"] }');
    expect(validateDocument(makeDocument({ metadata: fine }))).toMatchObject({
      valid: true,
      issues: [],
    });
  });

  it('reports the metadata key "__proto__" in its place among the other keys', () => {
    const result = validateStructure(
      makeDocument({ metadata: JSON.parse('{ "a": 1, "__proto__": 2, "b": 3 }'), nodes: [{}] }),
    );
    expect(result.issues.map(({ code, path }) => ({ code, path }))).toEqual([
      { code: "invalid-type", path: ["metadata", "a"] },
      { code: "invalid-type", path: ["metadata", "__proto__"] },
      { code: "invalid-type", path: ["metadata", "b"] },
      { code: "missing-property", path: ["nodes", 0, "id"] },
      { code: "missing-property", path: ["nodes", 0, "type"] },
      { code: "missing-property", path: ["nodes", 0, "name"] },
    ]);
  });

  it("checks boundaries and the boundary a node names", () => {
    expect(validateStructure(makeDocument({ boundaries: {} })).issues).toEqual([
      expect.objectContaining({ code: "invalid-type", path: ["boundaries"], expected: "array" }),
    ]);
    const result = validateStructure(
      makeDocument({
        nodes: [makeNode("a", "app", { boundary: 1 })],
        boundaries: [
          "payments",
          {},
          { id: "", name: "" },
          { id: "b", name: "B", description: 1, tags: [1], metadata: [], color: 2 },
        ],
      }),
    );
    expect(result.issues).toHaveLength(10);
    expect(result.issues).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          code: "invalid-type",
          path: ["nodes", 0, "boundary"],
          expected: "string",
        }),
        expect.objectContaining({
          code: "invalid-type",
          path: ["boundaries", 0],
          expected: "object",
        }),
        expect.objectContaining({ code: "missing-property", path: ["boundaries", 1, "id"] }),
        expect.objectContaining({ code: "missing-property", path: ["boundaries", 1, "name"] }),
        expect.objectContaining({ code: "empty-value", path: ["boundaries", 2, "id"] }),
        expect.objectContaining({ code: "empty-value", path: ["boundaries", 2, "name"] }),
        expect.objectContaining({ code: "invalid-type", path: ["boundaries", 3, "description"] }),
        expect.objectContaining({ code: "invalid-type", path: ["boundaries", 3, "tags", 0] }),
        expect.objectContaining({
          code: "invalid-type",
          path: ["boundaries", 3, "metadata"],
          expected: "object",
        }),
        expect.objectContaining({ code: "invalid-type", path: ["boundaries", 3, "color"] }),
      ]),
    );
  });

  it("rejects duplicate boundary ids, which do not clash with node or edge ids", () => {
    const result = validateStructure(
      makeDocument({
        nodes: [makeNode("payments")],
        edges: [makeEdge("payments", "payments", "payments", "influence")],
        boundaries: [
          { id: "payments", name: "Payments" },
          { id: "payments", name: "Billing" },
        ],
      }),
    );
    expect(result.issues).toEqual([
      expect.objectContaining({
        code: "duplicate-id",
        path: ["boundaries", 1, "id"],
        kind: "boundary",
        id: "payments",
      }),
    ]);
  });

  it("checks clusters and the cluster a node names as it checks boundaries", () => {
    expect(validateStructure(makeDocument({ clusters: {} })).issues).toEqual([
      expect.objectContaining({ code: "invalid-type", path: ["clusters"], expected: "array" }),
    ]);
    const result = validateStructure(
      makeDocument({
        nodes: [makeNode("t", "topic", { cluster: 1 })],
        clusters: [{}, { id: "k", name: "K", color: 2 }],
      }),
    );
    expect(result.issues).toHaveLength(4);
    expect(result.issues).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          code: "invalid-type",
          path: ["nodes", 0, "cluster"],
          expected: "string",
        }),
        expect.objectContaining({ code: "missing-property", path: ["clusters", 0, "id"] }),
        expect.objectContaining({ code: "missing-property", path: ["clusters", 0, "name"] }),
        expect.objectContaining({ code: "invalid-type", path: ["clusters", 1, "color"] }),
      ]),
    );
  });

  it("rejects duplicate cluster ids, which do not clash with boundary ids", () => {
    const result = validateStructure(
      makeDocument({
        boundaries: [{ id: "prod", name: "Prod" }],
        clusters: [
          { id: "prod", name: "kafka-prod" },
          { id: "prod", name: "sqs-prod" },
        ],
      }),
    );
    expect(result.issues).toEqual([
      expect.objectContaining({
        code: "duplicate-id",
        path: ["clusters", 1, "id"],
        kind: "cluster",
        id: "prod",
      }),
    ]);
  });

  it("requires events to list at least one non-empty event type", () => {
    const result = validateStructure(
      makeDocument({
        nodes: [makeNode("a"), makeNode("t", "topic")],
        edges: [
          makeEdge("e1", "a", "t", "publish", { events: [] }),
          makeEdge("e2", "a", "t", "publish", { events: ["OrderCreated", ""] }),
        ],
      }),
    );
    expect(result.issues).toEqual([
      expect.objectContaining({ code: "empty-value", path: ["edges", 0, "events"] }),
      expect.objectContaining({ code: "empty-value", path: ["edges", 1, "events", 1] }),
    ]);
  });

  it("reports a value of the wrong type once, whatever length it has", () => {
    const result = validateStructure(
      JSON.parse(`{
        "format": "flowbraid",
        "version": 1,
        "nodes": [{ "id": [], "type": "app", "name": { "length": { "toString": 1 } } }],
        "edges": [{ "id": "e", "from": "a", "to": "a", "type": "influence", "events": "" }]
      }`),
    );
    expect(result.issues).toEqual([
      expect.objectContaining({
        code: "invalid-type",
        path: ["nodes", 0, "id"],
        expected: "string",
      }),
      expect.objectContaining({
        code: "invalid-type",
        path: ["nodes", 0, "name"],
        expected: "string",
      }),
      expect.objectContaining({
        code: "invalid-type",
        path: ["edges", 0, "events"],
        expected: "array",
      }),
    ]);
  });

  it("keeps unknown properties and does not report them", () => {
    const input = makeDocument({
      owner: "team-commerce",
      nodes: [makeNode("a", "app", { color: "#fff", position: { x: 1, y: 2, z: 3 } })],
      edges: [
        makeEdge("e", "a", "a", "influence", {
          weight: 2,
          snippets: [{ code: "x", author: "me" }],
          links: [{ url: "https://example.com", kind: "docs" }],
        }),
      ],
      boundaries: [{ id: "b", name: "B", owner: "team-commerce" }],
      clusters: [{ id: "k", name: "K", region: "ap-northeast-2" }],
    });
    const result = validateDocument(input);
    expect(result.valid).toBe(true);
    expect(result.issues).toEqual([]);
    expect(result.document).toEqual(input);
    expect(JSON.parse(JSON.stringify(result.document))).toEqual(input);
  });

  it("returns a valid input itself, with its properties in their order", () => {
    const text = JSON.stringify({
      name: "Orders",
      "x-owner": "team-commerce",
      version: 1,
      edges: [{ type: "influence", "x-weight": 2, to: "a", from: "a", id: "e" }],
      format: "flowbraid",
      nodes: [{ "x-color": "#fff", name: "A", type: "app", id: "a", position: { y: 2, x: 1 } }],
    });
    const input: unknown = JSON.parse(text);
    const result = validateStructure(input);
    expect(result.issues).toEqual([]);
    expect(result.document).toBe(input);
    expect(JSON.stringify(result.document)).toBe(text);
    expect(validateDocument(input).document).toBe(input);
  });

  it("gives each structure issue its details and an English message", () => {
    const result = validateStructure(
      makeDocument({
        format: "event-flow",
        version: 1.5,
        status: "draft",
        metadata: { team: 1 },
        nodes: [{ id: "", type: "app" }],
        edges: [makeEdge("e", "a", "a", "influence", { events: [] })],
      }),
    );
    expect(result.issues).toEqual([
      {
        severity: "error",
        code: "invalid-value",
        path: ["format"],
        expected: ["flowbraid"],
        message: 'Expected "flowbraid".',
      },
      {
        severity: "error",
        code: "invalid-type",
        path: ["version"],
        expected: "integer",
        message: "Expected integer.",
      },
      {
        severity: "error",
        code: "invalid-value",
        path: ["status"],
        expected: ["planned", "applied"],
        message: 'Expected "planned" or "applied".',
      },
      {
        severity: "error",
        code: "invalid-type",
        path: ["metadata", "team"],
        expected: "string | string[]",
        message: "Expected string | string[].",
      },
      {
        severity: "error",
        code: "empty-value",
        path: ["nodes", 0, "id"],
        message: "Must not be empty.",
      },
      {
        severity: "error",
        code: "missing-property",
        path: ["nodes", 0, "name"],
        property: "name",
        message: 'Missing required property "name".',
      },
      {
        severity: "error",
        code: "empty-value",
        path: ["edges", 0, "events"],
        message: "Must contain at least one item.",
      },
    ]);
  });

  it("reports all structure issues at once", () => {
    const result = validateStructure(
      makeDocument({
        format: "event-flow",
        nodes: [makeNode("a", "app", { name: undefined }), makeNode("a")],
        edges: [makeEdge("e", "a", "a", "publish"), makeEdge("e", "a", "a", "publish")],
      }),
    );
    expect(result.document).toBeUndefined();
    expect(codes(result.issues)).toEqual([
      "invalid-value",
      "missing-property",
      "duplicate-id",
      "duplicate-id",
    ]);
  });
});
