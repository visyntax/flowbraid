import { deleteNode, type FlowDocument, moveNode } from "flowbraid";
import { describe, expect, it } from "vitest";
import {
  type DocumentHistory,
  recordChange,
  redoChange,
  startHistory,
  undoChange,
} from "../../app/components/workspace/document-history";

const original: FlowDocument = {
  format: "flowbraid",
  version: 1,
  nodes: [
    { id: "a", type: "app", name: "A", position: { x: 0, y: 0 } },
    { id: "t", type: "topic", name: "T", position: { x: 300, y: 0 } },
  ],
  edges: [{ id: "a-t", from: "a", to: "t", type: "publish" }],
};
const moved = moveNode(original, "a", { x: 40, y: 40 });
const deleted = deleteNode(moved, "t");

function edited(): DocumentHistory {
  return recordChange(recordChange(startHistory(original), moved), deleted);
}

describe("document history", () => {
  it("starts without steps to undo or redo", () => {
    expect(startHistory(original)).toEqual({ past: [], present: original, future: [] });
  });

  it("records each change as one step", () => {
    expect(edited()).toEqual({ past: [original, moved], present: deleted, future: [] });
  });

  it("adds no step for a change that leaves the document as it is", () => {
    const history = startHistory(original);
    expect(recordChange(history, moveNode(original, "a", { x: 0, y: 0 }))).toBe(history);
  });

  it("undoes and redoes one step at a time", () => {
    const once = undoChange(edited());
    expect(once).toEqual({ past: [original], present: moved, future: [deleted] });
    const twice = undoChange(once);
    expect(twice).toEqual({ past: [], present: original, future: [moved, deleted] });
    expect(redoChange(twice)).toEqual(once);
    expect(redoChange(redoChange(twice))).toEqual(edited());
  });

  it("changes nothing when there is nothing to undo or redo", () => {
    const history = startHistory(original);
    expect(undoChange(history)).toBe(history);
    expect(redoChange(history)).toBe(history);
  });

  it("merges changes with the same key into one step", () => {
    const once = moveNode(original, "a", { x: 5, y: 0 });
    const twice = moveNode(once, "a", { x: 10, y: 0 });
    const history = recordChange(
      recordChange(startHistory(original), once, "run-1"),
      twice,
      "run-1",
    );
    expect(history).toEqual({ past: [original], present: twice, future: [], mergeKey: "run-1" });
    expect(undoChange(history).present).toBe(original);
  });

  it("starts a new step for another key or a change without one", () => {
    const once = moveNode(original, "a", { x: 5, y: 0 });
    const twice = moveNode(once, "a", { x: 10, y: 0 });
    const keyed = recordChange(startHistory(original), once, "run-1");
    expect(recordChange(keyed, twice, "run-2").past).toEqual([original, once]);
    expect(recordChange(keyed, twice).past).toEqual([original, once]);
    expect(recordChange(keyed, twice).mergeKey).toBeUndefined();
  });

  it("ends a merge on undo and redo", () => {
    const once = moveNode(original, "a", { x: 5, y: 0 });
    const twice = moveNode(once, "a", { x: 10, y: 0 });
    const keyed = recordChange(recordChange(startHistory(original), moved), once, "run-1");
    const afterUndo = recordChange(redoChange(undoChange(keyed)), twice, "run-1");
    expect(afterUndo.past).toEqual([original, moved, once]);
  });

  it("drops the undone steps when a new change is recorded", () => {
    const branched = moveNode(original, "t", { x: 600, y: 0 });
    const history = recordChange(undoChange(undoChange(edited())), branched);
    expect(history).toEqual({ past: [original], present: branched, future: [] });
  });
});
