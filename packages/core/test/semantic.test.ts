import { describe, expect, it } from "vitest";
import { validateDocument } from "../src";
import { codes, makeDocument, makeEdge, makeNode } from "./support";

const nodes = [
  makeNode("app", "app"),
  makeNode("app2", "app"),
  makeNode("topic", "topic"),
  makeNode("queue", "queue"),
  makeNode("store", "store"),
  makeNode("store2", "store"),
];

function validateEdges(edges: unknown[]) {
  return validateDocument(makeDocument({ nodes, edges }));
}

describe("semantic validation", () => {
  it("accepts the usual endpoint patterns without warnings", () => {
    const result = validateEdges([
      makeEdge("p1", "app", "topic", "publish"),
      makeEdge("p2", "app", "queue", "publish"),
      makeEdge("s1", "topic", "app", "subscribe"),
      makeEdge("s2", "queue", "app", "subscribe"),
      makeEdge("r1", "topic", "queue", "route"),
      makeEdge("r2", "queue", "topic", "route"),
      makeEdge("r3", "store", "topic", "route"),
      makeEdge("r4", "queue", "store", "route"),
      makeEdge("r5", "store", "store2", "route"),
      makeEdge("w1", "app", "store", "write"),
      makeEdge("d1", "store", "app2", "read"),
      makeEdge("q1", "app", "app2", "request"),
      makeEdge("i1", "app", "app2", "influence"),
      makeEdge("i2", "topic", "app", "influence"),
      makeEdge("i3", "app", "queue", "influence"),
      makeEdge("i4", "store", "app", "influence"),
    ]);
    expect(result.valid).toBe(true);
    expect(result.issues).toEqual([]);
  });

  it("warns when an edge does not match its endpoint pattern", () => {
    const result = validateEdges([
      makeEdge("p", "topic", "app", "publish"),
      makeEdge("s", "app", "topic", "subscribe"),
      makeEdge("r", "app", "queue", "route"),
      makeEdge("q", "app", "topic", "request"),
      makeEdge("d", "app", "store", "read"),
      makeEdge("w", "app", "topic", "write"),
      makeEdge("p2", "app", "store", "publish"),
    ]);
    expect(result.valid).toBe(true);
    expect(result.issues).toEqual([
      expect.objectContaining({
        severity: "warning",
        code: "endpoint-pattern",
        path: ["edges", 0],
        edgeId: "p",
        edgeType: "publish",
        from: "topic",
        to: "app",
      }),
      expect.objectContaining({
        code: "endpoint-pattern",
        path: ["edges", 1],
        edgeType: "subscribe",
        from: "app",
        to: "topic",
      }),
      expect.objectContaining({
        code: "endpoint-pattern",
        path: ["edges", 2],
        edgeType: "route",
        from: "app",
        to: "queue",
      }),
      expect.objectContaining({
        code: "endpoint-pattern",
        path: ["edges", 3],
        edgeType: "request",
        from: "app",
        to: "topic",
      }),
      expect.objectContaining({
        code: "endpoint-pattern",
        path: ["edges", 4],
        edgeType: "read",
        from: "app",
        to: "store",
      }),
      expect.objectContaining({
        code: "endpoint-pattern",
        path: ["edges", 5],
        edgeType: "write",
        from: "app",
        to: "topic",
      }),
      expect.objectContaining({
        code: "endpoint-pattern",
        path: ["edges", 6],
        edgeType: "publish",
        from: "app",
        to: "store",
      }),
    ]);
  });

  it("warns when an edge that carries no events lists them", () => {
    const result = validateEdges([
      makeEdge("w", "app", "store", "write", { events: ["OrderCreated"] }),
      makeEdge("d", "store", "app", "read", { events: ["OrderCreated"] }),
      makeEdge("q", "app", "app2", "request", { events: ["OrderCreated"] }),
      makeEdge("i", "app", "app2", "influence", { events: ["OrderCreated"] }),
      makeEdge("r", "store", "topic", "route", { events: ["OrderCreated"] }),
    ]);
    expect(result.valid).toBe(true);
    expect(result.issues).toEqual(
      ["w", "d", "q", "i"].map((edgeId, index) =>
        expect.objectContaining({
          severity: "warning",
          code: "non-message-events",
          path: ["edges", index, "events"],
          edgeId,
        }),
      ),
    );
  });

  it("skips endpoint patterns for unresolved endpoints", () => {
    const result = validateEdges([makeEdge("p", "missing", "app", "publish")]);
    expect(codes(result.issues)).toEqual(["unknown-node"]);
  });

  it("warns when a channel names a boundary, unless the boundary does not exist", () => {
    const result = validateDocument(
      makeDocument({
        nodes: [
          makeNode("a", "app", { boundary: "payments" }),
          makeNode("s", "store", { boundary: "payments" }),
          makeNode("t", "topic", { boundary: "payments" }),
          makeNode("q", "queue", { boundary: "payments" }),
          makeNode("u", "topic", { boundary: "missing" }),
        ],
        boundaries: [{ id: "payments", name: "Payments" }],
      }),
    );
    expect(result.issues).toEqual([
      expect.objectContaining({ code: "unknown-boundary", path: ["nodes", 4, "boundary"] }),
      expect.objectContaining({
        severity: "warning",
        code: "channel-boundary",
        path: ["nodes", 2, "boundary"],
        nodeId: "t",
        boundaryId: "payments",
      }),
      expect.objectContaining({
        code: "channel-boundary",
        path: ["nodes", 3, "boundary"],
        nodeId: "q",
      }),
    ]);
  });

  it("warns when an application or a data store names a cluster, unless it does not exist", () => {
    const result = validateDocument(
      makeDocument({
        nodes: [
          makeNode("t", "topic", { cluster: "kafka" }),
          makeNode("q", "queue", { cluster: "kafka" }),
          makeNode("a", "app", { cluster: "kafka" }),
          makeNode("s", "store", { cluster: "kafka" }),
          makeNode("b", "app", { cluster: "missing" }),
        ],
        clusters: [{ id: "kafka", name: "kafka-prod" }],
      }),
    );
    expect(result.issues).toEqual([
      expect.objectContaining({ code: "unknown-cluster", path: ["nodes", 4, "cluster"] }),
      expect.objectContaining({
        severity: "warning",
        code: "non-channel-cluster",
        path: ["nodes", 2, "cluster"],
        nodeId: "a",
        clusterId: "kafka",
      }),
      expect.objectContaining({
        code: "non-channel-cluster",
        path: ["nodes", 3, "cluster"],
        nodeId: "s",
      }),
    ]);
  });

  it("warns about boundary and cluster colors outside the palette", () => {
    const result = validateDocument(
      makeDocument({
        boundaries: [
          { id: "a", name: "A", color: "teal" },
          { id: "b", name: "B", color: "blue" },
          { id: "c", name: "C" },
        ],
        clusters: [
          { id: "k", name: "K", color: "orange" },
          { id: "s", name: "S", color: "teal" },
        ],
      }),
    );
    expect(result.valid).toBe(true);
    expect(result.issues).toEqual([
      expect.objectContaining({
        severity: "warning",
        code: "unknown-color",
        path: ["boundaries", 1, "color"],
        kind: "boundary",
        id: "b",
        color: "blue",
      }),
      expect.objectContaining({
        code: "unknown-color",
        path: ["clusters", 0, "color"],
        kind: "cluster",
        id: "k",
        color: "orange",
      }),
    ]);
  });
});
