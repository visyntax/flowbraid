import type { ValidationIssue } from "flowbraid";
import { createInstance } from "i18next";
import { describe, expect, it } from "vitest";
import { describeBoundary, describeEdge, describeNode } from "../../app/components/graph/describe";
import { resources } from "../../app/i18n/resources";

async function translator(language = "en") {
  const i18n = createInstance();
  await i18n.init({ resources, lng: language, interpolation: { escapeValue: false } });
  return i18n.t;
}

describe("describeEdge", () => {
  it("reads the events of message edges but never those of influence edges", async () => {
    const t = await translator();
    const base = { fromName: "A", toName: "B", events: ["Created"] };
    expect(describeEdge({ ...base, kind: "publish" }, t)).toBe(
      "Publish from A to B, Events: Created",
    );
    expect(describeEdge({ ...base, kind: "influence", warnings: 1 }, t)).toBe(
      "Influence from A to B, 1 validation warnings",
    );
  });
});

describe("boundaries and clusters in accessibility labels", () => {
  const app = { kind: "app" as const, name: "Checkout", external: false };

  it("names the boundary an application belongs to", async () => {
    const t = await translator();
    expect(describeNode(app, t)).toBe("Application Checkout");
    expect(describeNode({ ...app, boundary: { name: "Payments" } }, t)).toBe(
      "Application Checkout, in boundary Payments",
    );
  });

  it("names the cluster a channel belongs to", async () => {
    const topic = { ...app, kind: "topic" as const, name: "orders.v1" };
    expect(describeNode({ ...topic, cluster: { name: "kafka-prod" } }, await translator())).toBe(
      "Topic orders.v1, in cluster kafka-prod",
    );
    expect(
      describeNode({ ...topic, cluster: { name: "kafka-prod" } }, await translator("ko")),
    ).toBe("토픽 orders.v1, 클러스터 kafka-prod");
  });

  it("names a boundary with how many members belong to it and its warnings", async () => {
    const warning: ValidationIssue = {
      severity: "warning",
      code: "unknown-color",
      path: ["boundaries", 0, "color"],
      kind: "boundary",
      id: "payments",
      color: "blue",
      message: "",
    };
    expect(
      describeBoundary({ name: "Payments", members: ["a"], issues: [] }, await translator()),
    ).toBe("Boundary Payments, 1 member");
    expect(
      describeBoundary(
        { name: "Payments", members: ["a", "b"], issues: [warning] },
        await translator("ko"),
      ),
    ).toBe("경계 Payments, 구성원 2개, 검증 경고 1개");
  });
});

describe("comparison marks in accessibility labels", () => {
  it("says how a node, an edge and a boundary differ from the snapshot, right after the name", async () => {
    const t = await translator();
    const node = {
      kind: "app" as const,
      name: "Checkout",
      external: true,
      boundary: { name: "Payments" },
    };
    expect(describeNode({ ...node, change: { kind: "added" } }, t)).toBe(
      "Application Checkout, Added, in boundary Payments, External",
    );
    expect(
      describeEdge(
        {
          kind: "publish",
          fromName: "A",
          toName: "B",
          events: ["Created"],
          change: { kind: "removed" },
        },
        t,
      ),
    ).toBe("Publish from A to B, Removed, Events: Created");
    expect(
      describeBoundary(
        { name: "Payments", members: ["a"], issues: [], change: { kind: "changed" } },
        t,
      ),
    ).toBe("Boundary Payments, Changed, 1 member");
    expect(describeNode({ ...node, change: { kind: "changed" } }, await translator("ko"))).toBe(
      "애플리케이션 Checkout, 변경, 경계 Payments, 외부",
    );
  });
});
