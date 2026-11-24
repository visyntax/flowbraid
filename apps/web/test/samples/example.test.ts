import {
  carriesEvents,
  compareDocuments,
  formatIssuePath,
  isRecommendedId,
  joinsGroup,
  parseDocument,
  validateDocument,
} from "flowbraid";
import { describe, expect, it } from "vitest";
import { commerceExample, commercePlanExample } from "../../app/samples/commerce";
import { inventoryExample } from "../../app/samples/inventory";
import { peekKeyboardFocusExample, peekLabelGroupsExample } from "../../app/samples/peek-review";
import { settlementExample } from "../../app/samples/settlement";
import { trackingExample } from "../../app/samples/tracking";

describe("commerce example", () => {
  it("is a valid document without warnings", () => {
    const result = validateDocument(commerceExample);
    expect(result.valid).toBe(true);
    expect(result.issues).toEqual([]);
    expect(result.document).toEqual(commerceExample);
  });

  it("round-trips through JSON text", () => {
    const result = parseDocument(JSON.stringify(commerceExample));
    expect(result.valid).toBe(true);
    expect(result.document).toEqual(commerceExample);
  });

  it("uses recommended ids", () => {
    for (const element of [...commerceExample.nodes, ...commerceExample.edges]) {
      expect(isRecommendedId(element.id)).toBe(true);
    }
  });
});

describe("commerce plan example", () => {
  it("is a planned document, valid without warnings", () => {
    const result = validateDocument(commercePlanExample);
    expect(result.valid).toBe(true);
    expect(result.issues).toEqual([]);
    expect(commercePlanExample.status).toBe("planned");
  });

  it("round-trips through JSON text and uses recommended ids", () => {
    expect(parseDocument(JSON.stringify(commercePlanExample)).document).toEqual(
      commercePlanExample,
    );
    for (const element of [...commercePlanExample.nodes, ...commercePlanExample.edges]) {
      expect(isRecommendedId(element.id)).toBe(true);
    }
  });

  it("adds the v2 topic, its publish and Billing Service's subscription, and removes the old one", () => {
    const comparison = compareDocuments(commerceExample, commercePlanExample);
    expect(comparison.nodes.map(({ kind, id }) => [kind, id])).toEqual([
      ["added", "orders-created-v2"],
    ]);
    expect(comparison.edges.map(({ kind, id }) => [kind, id])).toEqual([
      ["added", "order-service-publish-orders-created-v2"],
      ["added", "orders-created-v2-subscribe-billing"],
      ["removed", "orders-created-subscribe-billing"],
    ]);
  });
});

describe("inventory example", () => {
  it("is a valid document without warnings and records no positions", () => {
    const result = validateDocument(inventoryExample);
    expect(result.valid).toBe(true);
    expect(result.issues).toEqual([]);
    expect(inventoryExample.nodes.every((node) => node.position === undefined)).toBe(true);
  });

  it("round-trips through JSON text and uses recommended ids", () => {
    expect(parseDocument(JSON.stringify(inventoryExample)).document).toEqual(inventoryExample);
    for (const element of [...inventoryExample.nodes, ...inventoryExample.edges]) {
      expect(isRecommendedId(element.id)).toBe(true);
    }
  });

  it("forwards the database's changes to the topic and writes the search index", () => {
    const stores = inventoryExample.nodes.filter((node) => node.type === "store");
    expect(stores.map((node) => node.id)).toEqual(["inventory-db", "products-index"]);
    expect(
      inventoryExample.edges.map((edge) => [edge.from, edge.type, edge.to, edge.events]),
    ).toEqual(
      expect.arrayContaining([
        ["inventory-service", "write", "inventory-db", undefined],
        ["inventory-db", "route", "inventory-updated", ["StockChanged"]],
        ["search-indexer", "write", "products-index", undefined],
      ]),
    );
    expect(inventoryExample.edges.some((edge) => edge.type === "publish")).toBe(false);
  });
});

describe("tracking example", () => {
  it("is a valid document without warnings", () => {
    const result = validateDocument(trackingExample);
    expect(result.valid).toBe(true);
    expect(result.issues).toEqual([]);
  });

  it("round-trips through JSON text and uses recommended ids", () => {
    expect(parseDocument(JSON.stringify(trackingExample)).document).toEqual(trackingExample);
    for (const element of [...trackingExample.nodes, ...trackingExample.edges]) {
      expect(isRecommendedId(element.id)).toBe(true);
    }
  });

  it("carries a channel and an application whose names are 30 characters long", () => {
    const long = trackingExample.nodes.filter((node) => node.name.length === 30);
    expect(long.map((node) => node.type).sort()).toEqual(["app", "topic"]);
  });

  it("carries an external queue whose platform is 30 characters long", () => {
    const broker = trackingExample.nodes.find((node) => node.id === "customs-broker-queue");
    expect(broker?.platform?.length).toBe(30);
    expect(broker?.external).toBe(true);
  });

  it("names a platform on every application, the carriers' as external ones", () => {
    const apps = trackingExample.nodes.filter((node) => node.type === "app");
    expect(apps.length).toBeGreaterThan(0);
    expect(apps.every((node) => node.platform !== undefined)).toBe(true);
    const carriers = apps.filter((node) => node.id.startsWith("carrier-gateway"));
    expect(carriers.map((node) => node.external)).toEqual([true, true]);
  });
});

describe("settlement example", () => {
  it("is valid, and its only issues are the deliberate warnings", () => {
    const result = validateDocument(settlementExample);
    expect(result.valid).toBe(true);
    expect(result.issues.map((issue) => `${issue.code} at ${formatIssuePath(issue.path)}`)).toEqual(
      [
        "channel-boundary at nodes[10].boundary",
        "endpoint-pattern at edges[3]",
        "unknown-color at boundaries[1].color",
      ],
    );
    expect(settlementExample.nodes[10]?.id).toBe("settlement-requests-dlq");
    expect(settlementExample.edges[3]?.id).toBe("authorized-subscribe-ledger-shadow");
    expect(settlementExample.boundaries?.[1]?.id).toBe("settlement");
  });

  it("round-trips through JSON text and uses recommended ids", () => {
    expect(parseDocument(JSON.stringify(settlementExample)).document).toEqual(settlementExample);
    for (const element of [
      ...settlementExample.nodes,
      ...settlementExample.edges,
      ...(settlementExample.boundaries ?? []),
      ...(settlementExample.clusters ?? []),
    ]) {
      expect(isRecommendedId(element.id)).toBe(true);
    }
  });

  it("groups applications and the ledger table into two boundaries and leaves others outside", () => {
    const boundaries = settlementExample.boundaries ?? [];
    expect(boundaries.map((boundary) => boundary.id)).toEqual(["payments", "settlement"]);
    const members = (id: string) =>
      settlementExample.nodes
        .filter((node) => joinsGroup("boundary", node.type) && node.boundary === id)
        .map((node) => node.id);
    expect(members("payments")).toEqual(["checkout-service", "fraud-service"]);
    expect(members("settlement")).toEqual([
      "ledger-service",
      "ledger-entries",
      "settlement-batch",
      "settlement-service",
    ]);
    const outside = settlementExample.nodes.filter(
      (node) => node.type === "app" && node.boundary === undefined,
    );
    expect(outside.map((node) => node.id)).toEqual(["stripe", "ops-dashboard"]);
    for (const property of ["description", "tags", "metadata", "color"]) {
      expect(boundaries.some((boundary) => property in boundary)).toBe(true);
    }
  });

  it("puts the Kafka topic in a cluster of its own color and leaves the other channels outside", () => {
    expect(settlementExample.clusters).toEqual([
      expect.objectContaining({ id: "kafka-prod-1", name: "kafka-prod-1", color: "olive" }),
    ]);
    const members = settlementExample.nodes.filter((node) => node.cluster !== undefined);
    expect(members.map((node) => [node.id, node.cluster])).toEqual([
      ["payments-authorized", "kafka-prod-1"],
    ]);
    const colors = [
      ...(settlementExample.boundaries ?? []),
      ...(settlementExample.clusters ?? []),
    ].map((group) => group.color);
    expect(new Set(colors).size).toBe(colors.length);
  });

  it("exercises every optional property", () => {
    const elements = [...settlementExample.nodes, ...settlementExample.edges];
    for (const property of ["description", "notes", "snippets", "links", "tags", "metadata"]) {
      expect(settlementExample.nodes.some((node) => property in node)).toBe(true);
      expect(settlementExample.edges.some((edge) => property in edge)).toBe(true);
    }
    for (const property of ["description", "environment", "asOf", "notes", "links", "metadata"]) {
      expect(property in settlementExample).toBe(true);
    }
    const values = [
      settlementExample,
      ...elements,
      ...(settlementExample.boundaries ?? []),
    ].flatMap((holder) => Object.values(holder.metadata ?? {}));
    expect(values.some((value) => Array.isArray(value))).toBe(true);
    expect(settlementExample.nodes.some((node) => node.external)).toBe(true);
    expect(settlementExample.edges.some((edge) => (edge.events?.length ?? 0) > 3)).toBe(true);
    expect(settlementExample.edges.some((edge) => edge.from === edge.to)).toBe(true);
    expect(
      settlementExample.edges.some((edge) => carriesEvents(edge.type) && edge.events === undefined),
    ).toBe(true);
  });

  it("draws the dashboard's direct reads of the ledger table through the table", () => {
    const ledgerEdges = settlementExample.edges.filter(
      (edge) => edge.from === "ledger-entries" || edge.to === "ledger-entries",
    );
    expect(ledgerEdges.map((edge) => [edge.from, edge.type, edge.to])).toEqual([
      ["ledger-service", "write", "ledger-entries"],
      ["ledger-entries", "read", "ops-dashboard"],
    ]);
    expect(
      settlementExample.edges.some(
        (edge) => edge.from === "ledger-service" && edge.to === "ops-dashboard",
      ),
    ).toBe(false);
  });

  it("subscribes one application to one topic twice, told apart by id", () => {
    const pair = settlementExample.edges.filter(
      (edge) =>
        edge.from === "payments-authorized" &&
        edge.to === "fraud-service" &&
        edge.type === "subscribe",
    );
    expect(pair.map((edge) => edge.id)).toEqual([
      "authorized-subscribe-fraud",
      "authorized-subscribe-fraud-training",
    ]);
    expect(new Set(pair.flatMap((edge) => edge.events ?? [])).size).toBe(4);
  });
});

describe("peek review examples", () => {
  it.each([peekLabelGroupsExample, peekKeyboardFocusExample])(
    "$name is a valid document without warnings that lists its steps",
    (example) => {
      const result = validateDocument(example);
      expect(result.valid).toBe(true);
      expect(result.issues).toEqual([]);
      expect(Array.isArray(example.metadata?.steps)).toBe(true);
    },
  );
});
