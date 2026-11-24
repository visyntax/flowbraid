import type { FlowDocument } from "flowbraid";
import { describe, expect, it } from "vitest";
import {
  type ComparisonSide,
  comparisonOrder,
  comparisonSides,
} from "../../app/components/workspace/comparison-sides";
import type { StoredSnapshot } from "../../app/components/workspace/snapshot-store";
import { commerceExample, commercePlanExample } from "../../app/samples/commerce";

const current = { id: "current", document: commerceExample };
const plan = { id: "plan", document: commercePlanExample };
const other = { id: "other", document: { ...commerceExample, name: "Commerce copy" } };
const otherPlan = { id: "other-plan", document: { ...commercePlanExample, name: "Plan B" } };

const snapshot: StoredSnapshot = {
  documentId: "current",
  id: "s1",
  createdAt: Date.UTC(2026, 9, 1),
  document: { ...commerceExample, asOf: "2026-08-01" },
};

/** Each side's id, or the snapshot's, in the order before → after. */
function ids(sides: { before: ComparisonSide; after: ComparisonSide } | undefined) {
  return (
    sides &&
    [sides.before, sides.after].map((side) =>
      side.kind === "snapshot" ? `snapshot:${side.snapshot.id}` : side.id,
    )
  );
}

describe("comparisonOrder", () => {
  it("puts a planned document after the one it plans for, whichever is shown", () => {
    expect(comparisonOrder(current, plan)).toEqual({ before: current, after: plan });
    expect(comparisonOrder(plan, current)).toEqual({ before: current, after: plan });
  });

  it("puts the other document first when both are planned or neither is", () => {
    expect(comparisonOrder(current, other)).toEqual({ before: other, after: current });
    expect(comparisonOrder(plan, otherPlan)).toEqual({ before: otherPlan, after: plan });
  });
});

describe("comparisonSides", () => {
  const documents = [current, plan, other];

  it("puts a snapshot before the shown document", () => {
    const sides = comparisonSides(current, { kind: "snapshot", id: "s1" }, [snapshot], documents);
    expect(ids(sides)).toEqual(["snapshot:s1", "current"]);
    expect(sides?.before.document).toBe(snapshot.document);
    expect(sides?.after.document).toBe(commerceExample);
  });

  it("orders another document of the workspace by the documents' status", () => {
    expect(ids(comparisonSides(current, { kind: "document", id: "plan" }, [], documents))).toEqual([
      "current",
      "plan",
    ]);
    expect(ids(comparisonSides(plan, { kind: "document", id: "current" }, [], documents))).toEqual([
      "current",
      "plan",
    ]);
    expect(ids(comparisonSides(current, { kind: "document", id: "other" }, [], documents))).toEqual(
      ["other", "current"],
    );
  });

  it("compares the documents as edited so far", () => {
    const edited: FlowDocument = { ...commercePlanExample, name: "Edited plan" };
    const sides = comparisonSides(
      current,
      { kind: "document", id: "plan" },
      [],
      [current, { id: "plan", document: edited }],
    );
    expect(sides?.after.document).toBe(edited);
  });

  it("has no sides while the target is missing or is the shown document", () => {
    expect(comparisonSides(current, { kind: "snapshot", id: "s1" }, undefined, documents)).toBe(
      undefined,
    );
    expect(comparisonSides(current, { kind: "snapshot", id: "gone" }, [snapshot], documents)).toBe(
      undefined,
    );
    expect(comparisonSides(current, { kind: "document", id: "gone" }, [], documents)).toBe(
      undefined,
    );
    expect(comparisonSides(current, { kind: "document", id: "current" }, [], documents)).toBe(
      undefined,
    );
  });
});
