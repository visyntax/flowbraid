import {
  type ChangeKind,
  type DocumentComparison,
  type EdgeType,
  type ElementChange,
  type FlowDocument,
  type FlowEdge,
  type FlowGroup,
  type FlowNode,
  groupKinds,
  groupsOf,
  joinsGroup,
  type Link,
  linkSchema,
  nodeTypes,
  type PropertyChange,
  type Snippet,
  snippetSchema,
} from "flowbraid";
import { useEffect, useMemo, useRef } from "react";
import { useTranslation } from "react-i18next";
import type { ElementRef } from "../graph/canvas-model";
import { changeKeys, propertyLabels } from "../graph/change-text";
import { kindKey } from "../graph/describe";
import { ChangeGlyph } from "../graph/glyphs";
import { groupText } from "../graph/group-text";
import { KindGlyph } from "../graph/kind-label";
import { Button } from "../ui/button";
import { CodeBlock } from "../ui/code-block";
import type { ComparisonSides, ComparisonTarget } from "./comparison-sides";
import { DeleteButton } from "./delete-document";
import { documentTitle } from "./document-title";
import detailStyles from "./element-detail.module.css";
import { keyed, MetadataValue, shownTitle } from "./element-extras";
import panelStyles from "./panel.module.css";
import { PlannedBadge } from "./planned-badge";
import type { StoredSnapshot } from "./snapshot-store";
import styles from "./snapshots.module.css";

/**
 * What the workspace lets the panel's snapshots view do: take and go through the shown document's
 * snapshots, duplicate the document, and compare it with the workspace's other documents.
 */
export type SnapshotActions = {
  /** The snapshots, the newest first; undefined while they are read. */
  list: readonly StoredSnapshot[] | undefined;
  /** Opens the dialog that takes a snapshot of the document as it is now. */
  onTake: () => void;
  /** Opens the dialog that copies the document as it is now into a new one. */
  onDuplicate: () => void;
  /** Opens the dialog that renames the snapshot. */
  onRename: (snapshot: StoredSnapshot) => void;
  /** Opens the dialog that makes a new document from the snapshot. */
  onCopy: (snapshot: StoredSnapshot) => void;
  /** Deletes the snapshot, once the person has said yes. */
  onDelete: (snapshot: StoredSnapshot) => void;
  /** Compares the snapshot with the document as it is now, on the canvas and in the panel. */
  onCompare: (snapshot: StoredSnapshot) => void;
  /** The workspace's other documents, as edited so far, in the list's order. */
  documents: readonly { id: string; document: FlowDocument }[];
  /** Compares the shown document with another, on the canvas and in the panel. */
  onCompareDocument: (id: string) => void;
};

/** The ids the panel moves focus to when it switches between its views. */
export const snapshotsButtonId = "snapshots-button";
export const snapshotsTitleId = "snapshots-title";
export const compareTitleId = "compare-title";
export const takeSnapshotId = "take-snapshot";
export function compareButtonId(snapshot: StoredSnapshot): string {
  return `snapshot-compare-${snapshot.id}`;
}
export function compareDocumentButtonId(id: string): string {
  return `document-compare-${id}`;
}
/** The button that starts a comparison with `target`, where the comparison's way back returns. */
export function compareTargetButtonId(target: ComparisonTarget): string {
  return target.kind === "snapshot"
    ? `snapshot-compare-${target.id}`
    : compareDocumentButtonId(target.id);
}

/** Formats a time as the list's peek does: its date and time, in the language shown. */
export function useTimeFormat(): (time: number) => string {
  const { i18n } = useTranslation();
  return useMemo(() => {
    const format = new Intl.DateTimeFormat(i18n.language, {
      dateStyle: "medium",
      timeStyle: "short",
    });
    return (time: number) => format.format(time);
  }, [i18n.language]);
}

/** What names a snapshot: the name the person gave it, or else the time it was taken. */
export function snapshotName(
  snapshot: StoredSnapshot,
  formatTime: (time: number) => string,
): string {
  return snapshot.label || formatTime(snapshot.createdAt);
}

/**
 * What a comparison is called, on its bar and over its list: a snapshot's name before "Current",
 * or the two documents' names, the earlier first.
 */
export function comparisonTitle(
  sides: ComparisonSides,
  formatTime: (time: number) => string,
  t: ReturnType<typeof useTranslation>["t"],
): string {
  if (sides.before.kind === "snapshot") {
    return t("compareTitle", { name: snapshotName(sides.before.snapshot, formatTime) });
  }
  const untitled = t("untitledDocument");
  return t("compareDocumentsTitle", {
    before: documentTitle(sides.before.document.name, untitled),
    after: documentTitle(sides.after.document.name, untitled),
  });
}

/** When the snapshot was taken, if its name does not already say so, and the point in time its document describes. */
function snapshotFacts(
  snapshot: StoredSnapshot,
  formatTime: (time: number) => string,
  t: ReturnType<typeof useTranslation>["t"],
): string[] {
  const facts: string[] = [];
  if (snapshot.label) facts.push(t("snapshotTakenAt", { time: formatTime(snapshot.createdAt) }));
  if (snapshot.document.asOf) facts.push(`${t("asOf")} ${snapshot.document.asOf}`);
  return facts;
}

/** Two overlapping sheets: a copy, as duplicating a document and making one from a snapshot show. */
function CopyGlyph() {
  return (
    <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true" className={styles.glyph}>
      <rect x="5.5" y="5.5" width="8" height="8" rx="1.5" />
      <path d="M10.5 5.5V3.75a1.25 1.25 0 0 0-1.25-1.25h-5.5A1.25 1.25 0 0 0 2.5 3.75v5.5a1.25 1.25 0 0 0 1.25 1.25H5.5" />
    </svg>
  );
}

/**
 * The snapshots, the newest first: each one's name, when it was taken unless that is its name, the
 * point in time its document describes, and its buttons. "Compare with current" opens the
 * comparison; the pencil renames it, the sheets make a new document from it and the trash deletes
 * it, after asking.
 */
function SnapshotList({
  snapshots,
  onCompare,
}: {
  snapshots: SnapshotActions;
  onCompare: (snapshot: StoredSnapshot) => void;
}) {
  const { t } = useTranslation();
  const formatTime = useTimeFormat();
  if (!snapshots.list) return null;
  if (snapshots.list.length === 0) {
    return <p className={panelStyles["panel-note"]}>{t("noSnapshots")}</p>;
  }
  return (
    <ul className={styles["snapshot-list"]}>
      {snapshots.list.map((snapshot) => {
        const name = snapshotName(snapshot, formatTime);
        const nameId = `snapshot-name-${snapshot.id}`;
        const facts = snapshotFacts(snapshot, formatTime, t);
        return (
          <li key={snapshot.id} className={styles.snapshot}>
            <p id={nameId} className={styles["snapshot-name"]}>
              {name}
            </p>
            {facts.length > 0 ? (
              <p className={styles["snapshot-facts"]}>{facts.join(" · ")}</p>
            ) : null}
            <div className={styles["snapshot-actions"]}>
              <Button
                id={compareButtonId(snapshot)}
                variant="secondary"
                size="sm"
                aria-describedby={nameId}
                onClick={() => onCompare(snapshot)}
              >
                {t("compareWithCurrent")}
                <span aria-hidden="true">→</span>
              </Button>
              <span className={styles["snapshot-tools"]}>
                <button
                  type="button"
                  className={styles.tool}
                  aria-label={t("renameSnapshot")}
                  aria-describedby={nameId}
                  aria-haspopup="dialog"
                  title={t("renameSnapshot")}
                  onClick={() => snapshots.onRename(snapshot)}
                >
                  <svg
                    viewBox="0 0 16 16"
                    width="16"
                    height="16"
                    aria-hidden="true"
                    className={styles.glyph}
                  >
                    <path d="M10.9 2.6a1.5 1.5 0 0 1 2.1 2.1L5.6 12.1l-3 .9.9-3z" />
                    <path d="M9.6 3.9l2.1 2.1" />
                  </svg>
                </button>
                <button
                  type="button"
                  className={styles.tool}
                  aria-label={t("newDocumentFromSnapshot")}
                  aria-describedby={nameId}
                  aria-haspopup="dialog"
                  title={t("newDocumentFromSnapshot")}
                  onClick={() => snapshots.onCopy(snapshot)}
                >
                  <CopyGlyph />
                </button>
                <DeleteButton
                  label={t("deleteSnapshot")}
                  title={t("deleteSnapshotTitle")}
                  message={t("deleteSnapshotMessage", { name })}
                  describedBy={nameId}
                  onDelete={() => snapshots.onDelete(snapshot)}
                />
              </span>
            </div>
          </li>
        );
      })}
    </ul>
  );
}

/**
 * The workspace's other documents to compare the shown one with: each one's name, a planned
 * document's badge, the point in time it describes, and "Compare". Nothing when there are none.
 */
function DocumentChoices({
  documents,
  onCompare,
}: {
  documents: SnapshotActions["documents"];
  onCompare: (id: string) => void;
}) {
  const { t } = useTranslation();
  if (documents.length === 0) return null;
  return (
    <section className={styles["document-choices"]} aria-labelledby="compare-documents-title">
      <h3 id="compare-documents-title">{t("compareWithDocument")}</h3>
      <ul className={styles["snapshot-list"]}>
        {documents.map(({ id, document }) => {
          const nameId = `document-choice-${id}`;
          return (
            <li key={id} className={styles.snapshot}>
              <p id={nameId} className={styles["snapshot-name"]}>
                {documentTitle(document.name, t("untitledDocument"))}{" "}
                <PlannedBadge doc={document} />
              </p>
              {document.asOf ? (
                <p className={styles["snapshot-facts"]}>{`${t("asOf")} ${document.asOf}`}</p>
              ) : null}
              <div className={styles["snapshot-actions"]}>
                <Button
                  id={compareDocumentButtonId(id)}
                  variant="secondary"
                  size="sm"
                  aria-describedby={nameId}
                  onClick={() => onCompare(id)}
                >
                  {t("compareAction")}
                  <span aria-hidden="true">→</span>
                </Button>
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/**
 * The panel's snapshots view, one step into the document like the code view, which the head's
 * glyph button opens: the note that snapshots stay in this browser, "Take snapshot", "Duplicate
 * document", the list, and the other documents to compare with. The head's back button returns to
 * the document's info.
 */
export function SnapshotView({
  eyebrow,
  title,
  snapshots,
  onBack,
  onCompare,
  onCompareDocument,
}: {
  eyebrow: string;
  title: string;
  snapshots: SnapshotActions;
  onBack: () => void;
  onCompare: (snapshot: StoredSnapshot) => void;
  onCompareDocument: (id: string) => void;
}) {
  const { t } = useTranslation();
  return (
    <>
      <div className={panelStyles["panel-head"]}>
        <Button variant="quiet" size="sm" className={panelStyles["panel-back"]} onClick={onBack}>
          <span aria-hidden="true">←</span>
          {t("backToInfo")}
        </Button>
      </div>
      <div className={panelStyles["panel-body"]} tabIndex={-1}>
        <header className={detailStyles["element-header"]}>
          <p className={panelStyles.eyebrow}>{eyebrow}</p>
          <h2 id={snapshotsTitleId} tabIndex={-1}>
            {title}
          </h2>
        </header>
        <div className={panelStyles["panel-view"]}>
          <p className={panelStyles["panel-note"]}>{t("snapshotsNote")}</p>
          <Button
            id={takeSnapshotId}
            variant="secondary"
            size="sm"
            className={styles.take}
            aria-haspopup="dialog"
            onClick={snapshots.onTake}
          >
            <svg
              viewBox="0 0 16 16"
              width="16"
              height="16"
              aria-hidden="true"
              className={styles.glyph}
            >
              <path d="M8 3.5v9M3.5 8h9" />
            </svg>
            {t("takeSnapshot")}
          </Button>
          <Button
            variant="secondary"
            size="sm"
            className={styles.take}
            aria-haspopup="dialog"
            onClick={snapshots.onDuplicate}
          >
            <CopyGlyph />
            {t("duplicateDocument")}
          </Button>
          <SnapshotList snapshots={snapshots} onCompare={onCompare} />
          <DocumentChoices documents={snapshots.documents} onCompare={onCompareDocument} />
        </div>
      </div>
    </>
  );
}

/** Whose properties a change lists, which decides how their values read. */
type Owner = "document" | "node" | "edge" | "group";

/** How a property's value reads. */
type Shape =
  | "text"
  | "kind"
  | "relation"
  | "documentStatus"
  | "flag"
  | "boundary"
  | "cluster"
  | "node"
  | "list"
  | "notes"
  | "snippets"
  | "links"
  | "metadata";

const commonShapes: [string, Shape][] = [
  ["description", "text"],
  ["notes", "notes"],
  ["snippets", "snippets"],
  ["links", "links"],
  ["tags", "list"],
  ["metadata", "metadata"],
];

// Maps, as in the comparison: a property may be named "__proto__".
const shapes: Record<Owner, ReadonlyMap<string, Shape>> = {
  document: new Map<string, Shape>([
    ["name", "text"],
    ["description", "text"],
    ["environment", "text"],
    ["asOf", "text"],
    ["status", "documentStatus"],
    ["notes", "notes"],
    ["links", "links"],
    ["metadata", "metadata"],
  ]),
  node: new Map<string, Shape>([
    ["name", "text"],
    ["type", "kind"],
    ["platform", "text"],
    ["external", "flag"],
    ["boundary", "boundary"],
    ["cluster", "cluster"],
    ...commonShapes,
  ]),
  edge: new Map<string, Shape>([
    ["from", "node"],
    ["to", "node"],
    ["type", "relation"],
    ["label", "text"],
    ["events", "list"],
    ...commonShapes,
  ]),
  group: new Map<string, Shape>([
    ["name", "text"],
    ["description", "text"],
    ["tags", "list"],
    ["metadata", "metadata"],
  ]),
};

// The properties the format defines for a snippet and a link. A list with an item that has any
// other shows as JSON, which the readable form would leave out.
const itemProperties = new Map<Shape, readonly string[]>([
  ["snippets", Object.keys(snippetSchema.shape)],
  ["links", Object.keys(linkSchema.shape)],
]);

function hasOtherProperties(list: unknown, known: readonly string[]): boolean {
  return (
    Array.isArray(list) &&
    list.some(
      (item) =>
        typeof item === "object" &&
        item !== null &&
        Object.keys(item).some((key) => !known.includes(key)),
    )
  );
}

/**
 * How a change's two values read: by the property's shape, except that snippets or links with a
 * property the format does not define read as JSON on both sides, so that a change of it shows.
 */
function shapeOfValues(change: PropertyChange, shape: Shape | undefined): Shape | undefined {
  const known = shape ? itemProperties.get(shape) : undefined;
  if (!known) return shape;
  return hasOtherProperties(change.before, known) || hasOtherProperties(change.after, known)
    ? undefined
    : shape;
}

/** Whether a change shows its two values one under the other rather than on one line. */
function stacks(change: PropertyChange, shape: Shape | undefined): boolean {
  const values = [change.before, change.after];
  if (shape === "notes" || shape === "snippets" || shape === "links") return true;
  if (shape === "metadata") return values.some(Array.isArray);
  if (shape === undefined)
    return values.some((value) => typeof value === "object" && value !== null);
  return values.some((value) => typeof value === "string" && value.includes("\n"));
}

/**
 * What an id refers to in one version: its name there, then the id, which tells apart two of the
 * same name, as when an id alone was changed; only the id when nothing there has it.
 */
function Reference({ name, id }: { name: string | undefined; id: string }) {
  const code = <code className={styles["reference-id"]}>{id}</code>;
  return name === undefined ? (
    code
  ) : (
    <>
      {name} {code}
    </>
  );
}

/** One side of a changed property, read as the panel reads that property elsewhere. */
function ChangeValue({
  value,
  shape,
  doc,
}: {
  value: unknown;
  shape: Shape | undefined;
  /** The version the value belongs to, for the names behind ids. */
  doc: FlowDocument;
}) {
  const { t } = useTranslation();
  if (value === undefined) return <span className={styles.none}>{t("extrasNone")}</span>;
  // An empty text or list is a value too, unlike one left out; written as JSON, it shows.
  if (value === "" || (Array.isArray(value) && value.length === 0)) {
    return <code className={styles.json}>{JSON.stringify(value)}</code>;
  }
  if (
    shape === "kind" &&
    typeof value === "string" &&
    (nodeTypes as readonly string[]).includes(value)
  ) {
    return <>{t(kindKey(value as FlowNode["type"]))}</>;
  }
  if (shape === "relation" && typeof value === "string") return <>{t(value as EdgeType)}</>;
  if (shape === "documentStatus" && (value === "planned" || value === "applied")) {
    return <>{t(value === "planned" ? "documentStatusPlanned" : "documentStatusApplied")}</>;
  }
  if (shape === "flag" && typeof value === "boolean") return <>{value ? t("yes") : t("no")}</>;
  if ((shape === "boundary" || shape === "cluster") && typeof value === "string") {
    const group = groupsOf(doc, shape).find((each) => each.id === value);
    return <Reference name={group?.name} id={value} />;
  }
  if (shape === "node" && typeof value === "string") {
    return <Reference name={doc.nodes.find((node) => node.id === value)?.name} id={value} />;
  }
  if (shape === "list" && Array.isArray(value)) return <>{[...new Set(value)].join(", ")}</>;
  if (shape === "notes" && typeof value === "string") {
    return <span className={styles.text}>{value}</span>;
  }
  if (shape === "snippets" && Array.isArray(value)) {
    return (
      <>
        {keyed(value as Snippet[]).map(({ key, item }, position) => (
          <figure key={key} className={detailStyles.snippet}>
            <figcaption>
              <span>{shownTitle(item.title) ?? t("untitledSnippet", { index: position + 1 })}</span>
              {item.language ? (
                <span className={detailStyles["snippet-language"]}>{item.language}</span>
              ) : null}
            </figcaption>
            <CodeBlock>{item.code}</CodeBlock>
          </figure>
        ))}
      </>
    );
  }
  if (shape === "links" && Array.isArray(value)) {
    return (
      <ul className={detailStyles["link-list"]}>
        {keyed(value as Link[]).map(({ key, item }) => {
          const title = shownTitle(item.title);
          return (
            <li key={key}>
              {title ?? item.url}
              {title ? <span className={detailStyles["link-url"]}>{item.url}</span> : null}
            </li>
          );
        })}
      </ul>
    );
  }
  if (shape === "metadata" && Array.isArray(value)) {
    return (
      <div className={styles.metadata}>
        <MetadataValue value={value as string[]} />
      </div>
    );
  }
  if (typeof value === "string") return <>{value}</>;
  return <code className={styles.json}>{JSON.stringify(value, null, 2)}</code>;
}

/** What the two sides of a comparison are called beside their values. */
type SideNames = { before: string; after: string };

/**
 * The properties of one element, or of the document, that differ: each one's two values, each
 * named by its side.
 */
function PropertyChanges({
  changes,
  owner,
  before,
  after,
  sides,
}: {
  changes: readonly PropertyChange[];
  owner: Owner;
  before: FlowDocument;
  after: FlowDocument;
  sides: SideNames;
}) {
  const { t } = useTranslation();
  return (
    <dl className={styles.properties}>
      {changes.map((change) => {
        const shape = shapes[owner].get(change.property);
        const label = shape ? propertyLabels.get(change.property) : undefined;
        const name = label ? t(label) : <code>{change.property}</code>;
        const values = shapeOfValues(change, shape);
        const was = <ChangeValue value={change.before} shape={values} doc={before} />;
        const is = <ChangeValue value={change.after} shape={values} doc={after} />;
        const stacked = stacks(change, values);
        return (
          // A long value takes the panel's width, under its property's name.
          <div
            key={`${change.property}\u0000${change.key ?? ""}`}
            className={stacked ? styles["stacked-row"] : undefined}
          >
            <dt>
              {change.key === undefined ? (
                name
              ) : (
                <>
                  {name} <code>{change.key}</code>
                </>
              )}
            </dt>
            {stacked ? (
              <dd className={styles.stacked}>
                <p className={styles.side}>{sides.before}</p>
                <div className={styles.before}>{was}</div>
                <p className={styles.side}>{sides.after}</p>
                <div>{is}</div>
              </dd>
            ) : (
              <dd>
                <span className="visually-hidden">{sides.before}: </span>
                <span className={styles.before}>{was}</span>
                <span aria-hidden="true" className={styles.arrow}>
                  {" → "}
                </span>
                <span className="visually-hidden">, {sides.after}: </span>
                {is}
              </dd>
            )}
          </div>
        );
      })}
    </dl>
  );
}

/** How many elements each kind of change covers; changed fields of the document count as one change. */
export function countChanges(comparison: DocumentComparison): Record<ChangeKind, number> {
  const counts = { added: 0, removed: 0, changed: comparison.document.length > 0 ? 1 : 0 };
  for (const list of [
    comparison.boundaries,
    comparison.clusters,
    comparison.nodes,
    comparison.edges,
  ]) {
    for (const change of list) counts[change.kind] += 1;
  }
  return counts;
}

/** An element as the list names it, from the version it is shown in. */
function ElementName({
  owner,
  element,
  doc,
}: {
  owner: Owner;
  element: unknown;
  doc: FlowDocument;
}) {
  const { t } = useTranslation();
  if (owner === "node") {
    const node = element as FlowNode;
    return (
      <>
        <KindGlyph kind={node.type} />
        <span className="visually-hidden">{t(kindKey(node.type))} </span>
        {node.name}
      </>
    );
  }
  if (owner === "edge") {
    const edge = element as FlowEdge;
    const name = (id: string) => doc.nodes.find((node) => node.id === id)?.name ?? id;
    return (
      <>
        <span className={styles.relation}>{t(edge.type)}</span> {name(edge.from)} → {name(edge.to)}
      </>
    );
  }
  return <>{(element as FlowGroup).name}</>;
}

/** How a card in the list and an element on the canvas find each other. */
function changeRef(target: ElementRef): string {
  return `${target.kind}:${target.id}`;
}

/**
 * Whether the canvas draws `target` in the comparison's document `drawn`, so that its card can
 * select it there: every node, an edge between two nodes, a boundary or a cluster with a member.
 */
function onCanvas(drawn: FlowDocument, target: ElementRef): boolean {
  const has = (id: string) => drawn.nodes.some((node) => node.id === id);
  if (target.kind === "node") return has(target.id);
  if (target.kind === "edge") {
    const edge = drawn.edges.find((each) => each.id === target.id);
    return edge !== undefined && has(edge.from) && has(edge.to);
  }
  const kind = target.kind;
  return drawn.nodes.some((node) => node[kind] === target.id && joinsGroup(kind, node.type));
}

/** What links the list to the canvas, which draws the comparison beside it. */
type CanvasLink = {
  /** The comparison's document the canvas draws (canvas-comparison.ts). */
  drawn: FlowDocument;
  /** The selected element, as `changeRef` writes it. */
  selected: string | null;
  onSelect: (target: ElementRef) => void;
};

/** One kind of element's changes under its heading; nothing when none of them changed. */
function ChangeGroup<T>({
  title,
  id,
  owner,
  kind,
  changes,
  before,
  after,
  sides,
  link,
}: {
  title: string;
  id: string;
  owner: Owner;
  /** The kind of element the changes are of, as the canvas selects it. */
  kind: ElementRef["kind"];
  changes: readonly ElementChange<T>[];
  before: FlowDocument;
  after: FlowDocument;
  sides: SideNames;
  link: CanvasLink;
}) {
  const { t } = useTranslation();
  if (changes.length === 0) return null;
  return (
    <section className={detailStyles["element-section"]} aria-labelledby={id}>
      <h3 id={id}>{title}</h3>
      <ul className={styles["change-list"]}>
        {changes.map((change) => {
          const shown = change.kind === "removed" ? change.before : change.after;
          const target = { kind, id: change.id };
          const selected = link.selected === changeRef(target);
          const name = (
            <ElementName
              owner={owner}
              element={shown}
              doc={change.kind === "removed" ? before : after}
            />
          );
          return (
            <li
              key={`${change.kind}:${change.id}`}
              className={[styles.change, selected ? styles["is-selected"] : ""]
                .filter(Boolean)
                .join(" ")}
              data-change={changeRef(target)}
            >
              <p className={styles["change-head"]}>
                <span className={styles.pill}>
                  <ChangeGlyph kind={change.kind} className={styles["pill-glyph"]} />
                  {t(changeKeys[change.kind])}
                </span>
                <span
                  className={[styles["change-name"], change.kind === "removed" ? styles.gone : ""]
                    .filter(Boolean)
                    .join(" ")}
                >
                  {onCanvas(link.drawn, target) ? (
                    // The name selects the element on the canvas, as the text summary's do.
                    <button
                      type="button"
                      className={styles["select-name"]}
                      aria-current={selected ? "true" : undefined}
                      onClick={() => link.onSelect(target)}
                    >
                      {name}
                    </button>
                  ) : (
                    name
                  )}
                </span>
              </p>
              <p className={styles["change-id"]}>{change.id}</p>
              {change.kind === "changed" ? (
                <PropertyChanges
                  changes={change.properties}
                  owner={owner}
                  before={before}
                  after={after}
                  sides={sides}
                />
              ) : null}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/**
 * A comparison, one step into the snapshots view, whose "Compare with current" or another
 * document's "Compare" opens it: how many elements were added, removed or changed, then the
 * document's own fields that changed, then the boundaries, clusters, components and relationships,
 * as the text summary orders them. A changed element lists each property that differs, the
 * earlier side's value before the later one's: a snapshot's before the document as it is now, or
 * the earlier document's before the later one's. The canvas draws the comparison beside it: the
 * name of an element drawn there selects it there, and the element selected there has its card
 * marked and scrolled into view. The head's back button returns to the snapshots.
 */
export function CompareView({
  eyebrow,
  sides,
  comparison,
  drawn,
  selection,
  onSelect,
  onBack,
}: {
  eyebrow: string;
  /** What is compared: a snapshot and the document as it is now, or two documents. */
  sides: ComparisonSides;
  /** What differs between the sides, as the workspace computed it for the canvas too. */
  comparison: DocumentComparison;
  /** The comparison's document the canvas draws (canvas-comparison.ts). */
  drawn: FlowDocument;
  /** The element selected on the canvas. */
  selection: ElementRef | null;
  onSelect: (target: ElementRef) => void;
  onBack: () => void;
}) {
  const { t } = useTranslation();
  const formatTime = useTimeFormat();
  const before = sides.before.document;
  const after = sides.after.document;
  const snapshot = sides.before.kind === "snapshot" ? sides.before.snapshot : undefined;
  const names: SideNames = snapshot
    ? { before: t("compareSnapshot"), after: t("compareCurrent") }
    : { before: t("compareBefore"), after: t("compareAfter") };
  const counts = countChanges(comparison);
  const total = counts.added + counts.removed + counts.changed;
  const facts = snapshot ? snapshotFacts(snapshot, formatTime, t) : [];
  const selected = selection ? changeRef(selection) : null;
  const link = { drawn, selected, onSelect };
  // The card of what is selected on the canvas comes into view; nothing moves for an element
  // that did not change, which has no card.
  const body = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!selected) return;
    body.current
      ?.querySelector(`[data-change="${CSS.escape(selected)}"]`)
      ?.scrollIntoView({ block: "nearest" });
  }, [selected]);
  return (
    <>
      <div className={panelStyles["panel-head"]}>
        <Button variant="quiet" size="sm" className={panelStyles["panel-back"]} onClick={onBack}>
          <span aria-hidden="true">←</span>
          {t("backToSnapshots")}
        </Button>
      </div>
      <div ref={body} className={panelStyles["panel-body"]} tabIndex={-1}>
        <header className={detailStyles["element-header"]}>
          <p className={panelStyles.eyebrow}>{eyebrow}</p>
          <h2 id={compareTitleId} tabIndex={-1}>
            {comparisonTitle(sides, formatTime, t)}
          </h2>
          {facts.length > 0 ? <p className={styles["compare-facts"]}>{facts.join(" · ")}</p> : null}
        </header>
        <div className={panelStyles["panel-view"]}>
          {total === 0 ? (
            <p className={panelStyles["panel-note"]}>{t("noDifferences")}</p>
          ) : (
            <>
              <p className={styles.counts}>
                {(["added", "removed", "changed"] as const)
                  .map((kind) => `${t(changeKeys[kind])} ${counts[kind]}`)
                  .join(" · ")}
              </p>
              {comparison.document.length > 0 ? (
                <section
                  className={detailStyles["element-section"]}
                  aria-labelledby="compare-document-title"
                >
                  <h3 id="compare-document-title">{t("compareDocument")}</h3>
                  <PropertyChanges
                    changes={comparison.document}
                    owner="document"
                    before={before}
                    after={after}
                    sides={names}
                  />
                </section>
              ) : null}
              {groupKinds.map((kind) => (
                <ChangeGroup
                  key={kind}
                  title={t(groupText[kind].listTitle)}
                  id={`compare-${kind}-title`}
                  owner="group"
                  kind={kind}
                  changes={kind === "boundary" ? comparison.boundaries : comparison.clusters}
                  before={before}
                  after={after}
                  sides={names}
                  link={link}
                />
              ))}
              <ChangeGroup
                title={t("nodesTitle")}
                id="compare-nodes-title"
                owner="node"
                kind="node"
                changes={comparison.nodes}
                before={before}
                after={after}
                sides={names}
                link={link}
              />
              <ChangeGroup
                title={t("edgesTitle")}
                id="compare-edges-title"
                owner="edge"
                kind="edge"
                changes={comparison.edges}
                before={before}
                after={after}
                sides={names}
                link={link}
              />
            </>
          )}
        </div>
      </div>
    </>
  );
}
