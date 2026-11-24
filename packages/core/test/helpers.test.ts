import { describe, expect, it } from "vitest";
import { formatIssue, formatIssuePath, isChannelType, isRecommendedId } from "../src";

describe("helpers", () => {
  it("identifies channel types", () => {
    expect(isChannelType("topic")).toBe(true);
    expect(isChannelType("queue")).toBe(true);
    expect(isChannelType("app")).toBe(false);
    expect(isChannelType("store")).toBe(false);
  });

  it("checks recommended ids", () => {
    for (const id of ["order-service", "orders.created.v1", "a", "0x_1"]) {
      expect(isRecommendedId(id)).toBe(true);
    }
    for (const id of ["", "Order Service", "-orders", ".x", "Orders", "a/b"]) {
      expect(isRecommendedId(id)).toBe(false);
    }
  });

  it("formats issue paths", () => {
    expect(formatIssuePath([])).toBe("document");
    expect(formatIssuePath(["version"])).toBe("version");
    expect(formatIssuePath(["nodes", 0, "position", "x"])).toBe("nodes[0].position.x");
    expect(formatIssuePath([2])).toBe("[2]");
  });

  it("formats issues", () => {
    expect(
      formatIssue({
        severity: "error",
        code: "empty-value",
        path: ["nodes", 0, "id"],
        message: "Must not be empty.",
      }),
    ).toBe("error at nodes[0].id: Must not be empty.");
  });
});
