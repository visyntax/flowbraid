import { describe, expect, it } from "vitest";
import { validateDocument } from "../src";
import { makeDocument, makeEdge, makeNode } from "./support";

describe("reference validation", () => {
  it("reports edges whose endpoints do not exist", () => {
    const result = validateDocument(
      makeDocument({
        nodes: [makeNode("a")],
        edges: [makeEdge("e", "a", "missing", "publish"), makeEdge("f", "ghost", "a", "subscribe")],
      }),
    );
    expect(result.valid).toBe(false);
    expect(result.document).toBeDefined();
    expect(result.issues).toEqual([
      expect.objectContaining({
        severity: "error",
        code: "unknown-node",
        path: ["edges", 0, "to"],
        edgeId: "e",
        nodeId: "missing",
      }),
      expect.objectContaining({
        code: "unknown-node",
        path: ["edges", 1, "from"],
        edgeId: "f",
        nodeId: "ghost",
      }),
    ]);
  });

  it("rejects self-loops on flow and request edges", () => {
    const result = validateDocument(
      makeDocument({
        nodes: [makeNode("t", "topic"), makeNode("a"), makeNode("s", "store")],
        edges: [
          makeEdge("e", "t", "t", "route"),
          makeEdge("r", "a", "a", "request"),
          makeEdge("c", "s", "s", "route"),
        ],
      }),
    );
    expect(result.valid).toBe(false);
    expect(result.issues).toEqual([
      expect.objectContaining({
        severity: "error",
        code: "self-loop",
        path: ["edges", 0],
        edgeId: "e",
      }),
      expect.objectContaining({
        severity: "error",
        code: "self-loop",
        path: ["edges", 1],
        edgeId: "r",
      }),
      expect.objectContaining({
        severity: "error",
        code: "self-loop",
        path: ["edges", 2],
        edgeId: "c",
      }),
    ]);
  });

  it("reports nodes whose boundary does not exist", () => {
    const result = validateDocument(
      makeDocument({
        nodes: [
          makeNode("a", "app", { boundary: "payments" }),
          makeNode("b", "app", { boundary: "billing" }),
          makeNode("c", "app", { boundary: "" }),
        ],
        boundaries: [{ id: "payments", name: "Payments" }],
      }),
    );
    expect(result.valid).toBe(false);
    expect(result.document).toBeDefined();
    expect(result.issues).toEqual([
      expect.objectContaining({
        severity: "error",
        code: "unknown-boundary",
        path: ["nodes", 1, "boundary"],
        nodeId: "b",
        boundaryId: "billing",
      }),
      expect.objectContaining({
        code: "unknown-boundary",
        path: ["nodes", 2, "boundary"],
        nodeId: "c",
        boundaryId: "",
      }),
    ]);
  });

  it("reports nodes whose cluster does not exist, after the same node's boundary", () => {
    const result = validateDocument(
      makeDocument({
        nodes: [
          makeNode("t", "topic", { cluster: "kafka" }),
          makeNode("u", "topic", { cluster: "sqs" }),
          makeNode("a", "app", { boundary: "billing", cluster: "sqs" }),
        ],
        clusters: [{ id: "kafka", name: "kafka-prod" }],
      }),
    );
    expect(result.valid).toBe(false);
    expect(result.issues).toEqual([
      expect.objectContaining({
        severity: "error",
        code: "unknown-cluster",
        path: ["nodes", 1, "cluster"],
        nodeId: "u",
        clusterId: "sqs",
      }),
      expect.objectContaining({ code: "unknown-boundary", path: ["nodes", 2, "boundary"] }),
      expect.objectContaining({ code: "unknown-cluster", path: ["nodes", 2, "cluster"] }),
    ]);
  });

  it("accepts nodes in existing boundaries, nodes outside them and boundaries without members", () => {
    const result = validateDocument(
      makeDocument({
        nodes: [makeNode("a", "app", { boundary: "payments" }), makeNode("b")],
        boundaries: [
          { id: "payments", name: "Payments" },
          { id: "settlement", name: "Settlement" },
        ],
        clusters: [{ id: "kafka", name: "kafka-prod" }],
      }),
    );
    expect(result.valid).toBe(true);
    expect(result.issues).toEqual([]);
  });

  it("allows self-loops on influence edges", () => {
    const result = validateDocument(
      makeDocument({
        nodes: [makeNode("a")],
        edges: [makeEdge("e", "a", "a", "influence")],
      }),
    );
    expect(result.valid).toBe(true);
    expect(result.issues).toEqual([]);
  });
});
