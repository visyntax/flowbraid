import type { FlowDocument } from "flowbraid";
import { useCallback, useState } from "react";
import type { WorkspaceDocument } from "./document-list";

/** A document's undo history: the versions before the current one, the current one and the undone ones. */
export type DocumentHistory = {
  readonly past: readonly FlowDocument[];
  readonly present: FlowDocument;
  readonly future: readonly FlowDocument[];
  /** The key of the last change; a next change with the same key merges into its step. */
  readonly mergeKey?: string;
};

export function startHistory(present: FlowDocument): DocumentHistory {
  return { past: [], present, future: [] };
}

/**
 * Makes `next` the current version as one undo step. The undone versions can no longer be redone.
 * Consecutive changes with the same `mergeKey`, such as a run of arrow-key moves, form one step;
 * any other change, undo or redo ends the run.
 */
export function recordChange(
  history: DocumentHistory,
  next: FlowDocument,
  mergeKey?: string,
): DocumentHistory {
  if (next === history.present) return history;
  const merge = mergeKey !== undefined && mergeKey === history.mergeKey;
  return {
    past: merge ? history.past : [...history.past, history.present],
    present: next,
    future: [],
    ...(mergeKey === undefined ? {} : { mergeKey }),
  };
}

export function undoChange(history: DocumentHistory): DocumentHistory {
  const previous = history.past.at(-1);
  if (previous === undefined) return history;
  return {
    past: history.past.slice(0, -1),
    present: previous,
    future: [history.present, ...history.future],
  };
}

export function redoChange(history: DocumentHistory): DocumentHistory {
  const [next, ...rest] = history.future;
  if (next === undefined) return history;
  return { past: [...history.past, history.present], present: next, future: rest };
}

/**
 * The shown document's edits and undo history. Every document of the workspace keeps its own for
 * the session, so switching to another document and back keeps both; a reload starts over from
 * the documents as given.
 */
export function useDocumentHistory(entry: WorkspaceDocument) {
  const [histories, setHistories] = useState<ReadonlyMap<string, DocumentHistory>>(() => new Map());
  const history = histories.get(entry.id) ?? startHistory(entry.document);
  const update = useCallback(
    (step: (current: DocumentHistory) => DocumentHistory) =>
      setHistories((previous) => {
        const current = previous.get(entry.id) ?? startHistory(entry.document);
        const next = step(current);
        return next === current ? previous : new Map(previous).set(entry.id, next);
      }),
    [entry],
  );
  /**
   * Applies `edit` to the current version as one undo step, or merges it into the last step when
   * both carry the same `mergeKey`. An edit that changes nothing adds no step.
   */
  const change = useCallback(
    (edit: (document: FlowDocument) => FlowDocument, mergeKey?: string) =>
      update((current) => recordChange(current, edit(current.present), mergeKey)),
    [update],
  );
  const undo = useCallback(() => update(undoChange), [update]);
  const redo = useCallback(() => update(redoChange), [update]);
  /** Drops a deleted document's edits and history. */
  const forget = useCallback(
    (id: string) =>
      setHistories((previous) => {
        if (!previous.has(id)) return previous;
        const next = new Map(previous);
        next.delete(id);
        return next;
      }),
    [],
  );
  /** Any document of the workspace as edited so far, such as for its name in the list. */
  const presentOf = useCallback(
    (other: WorkspaceDocument) => histories.get(other.id)?.present ?? other.document,
    [histories],
  );
  return { history, change, undo, redo, forget, presentOf };
}
