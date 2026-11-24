import { type ReactFlowState, useNodesData, useStore } from "@xyflow/react";
import { carriesEvents, type ValidationIssue } from "flowbraid";
import { type CSSProperties, useLayoutEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  type CanvasEdgeData,
  type CanvasGroup,
  type CanvasNode,
  type CanvasNodeData,
  type ChangeMark,
  type ElementRef,
  NODE_HEIGHT,
  NODE_WIDTH,
} from "./canvas-model";
import { changeKeys, propertyLabel } from "./change-text";
import { ColorSwatch } from "./color-swatch";
import type { ElementExtras } from "./describe";
import { ChangeGlyph, ExtraGlyph, type ExtraKind, WarningGlyph } from "./glyphs";
import { issueText } from "./issues";
import { KindGlyph, KindLabel } from "./kind-label";
import { placeChipPeek } from "./peek-placement";

type BodyData = Pick<ElementExtras, "description"> & { issues: readonly ValidationIssue[] };

/** Tags shown in the peek; the rest is a count. */
export const PEEK_TAG_LIMIT = 3;
/**
 * Distance kept between the peek and the canvas edges, and between the peek and its anchor. The
 * peek's max-width in peek.css keeps the margins and RIGHT_RESERVE clear on a narrow canvas.
 */
const MARGIN = 8;
const GAP = 10;
/** Matches --drawer-handle-width on the canvas in components/workspace/workspace-frame.module.css. */
const RIGHT_RESERVE = 44;

/** A node's top, bottom and horizontal center, in flow coordinates. */
type Anchor = { x: number; top: number; bottom: number };

function sameAnchor(a: Anchor | null, b: Anchor | null): boolean {
  return a?.x === b?.x && a?.top === b?.top && a?.bottom === b?.bottom;
}

function anchorOf(state: ReactFlowState, target: ElementRef): Anchor | null {
  if (target.kind !== "node") return null;
  const node = state.nodeLookup.get(target.id);
  if (!node) return null;
  const { x, y } = node.internals.positionAbsolute;
  return {
    x: x + (node.measured.width ?? NODE_WIDTH) / 2,
    top: y,
    bottom: y + (node.measured.height ?? NODE_HEIGHT),
  };
}

/**
 * The second level of information: a small read-only card next to the hovered or focused element,
 * drawn in screen size whatever the zoom. It shows what the canvas cut short, the context the
 * lines do not spell out, and how much more the panel holds. It takes no pointer events, so it
 * never gets in the way of dragging, and it is hidden from assistive technology because the
 * element's accessibility name and the panel already carry its content.
 */
export function Peek({
  target,
  boundaries,
}: {
  target: ElementRef | null;
  boundaries: readonly CanvasGroup[];
}) {
  if (!target) return null;
  return <PeekCard key={`${target.kind}:${target.id}`} target={target} boundaries={boundaries} />;
}

function PeekCard({
  target,
  boundaries,
}: {
  target: ElementRef;
  boundaries: readonly CanvasGroup[];
}) {
  const anchor = useStore((state) => anchorOf(state, target), sameAnchor);
  const transform = useStore((state) => state.transform);
  const domNode = useStore((state) => state.domNode);
  const width = useStore((state) => state.width);
  const height = useStore((state) => state.height);
  const card = useRef<HTMLDivElement>(null);
  const [placement, setPlacement] = useState<{ left: number; top: number } | null>(null);

  // Chip and tab bounds are already zoomed screen pixels. Read them when opening, not when the
  // hover timer starts, and subtract the canvas origin rather than applying zoom again.
  useLayoutEffect(() => {
    const element = card.current;
    if (!element) return;
    // Both pointer hover and keyboard focus resolve the same chip, or a boundary's name tab, in
    // this canvas.
    const id = CSS.escape(target.id);
    const chip =
      target.kind === "edge"
        ? domNode?.querySelector<HTMLElement>(`[data-edge-id="${id}"]`)
        : target.kind === "boundary"
          ? domNode?.querySelector<HTMLElement>(`[data-boundary-id="${id}"]`)
          : null;
    // This marker belongs to placement behavior, independently of the group's CSS classes.
    const group = target.kind === "edge" ? chip?.closest("[data-edge-group]") : null;
    const update = () => {
      const cardWidth = element.offsetWidth;
      // scrollHeight also counts the extras pill that hangs below the border.
      const cardHeight = Math.max(element.offsetHeight, element.scrollHeight);
      if (target.kind !== "node") {
        if (!domNode || !chip) {
          setPlacement(null);
          return;
        }
        const canvasRect = domNode.getBoundingClientRect();
        const boundsOf = (element: Element) => {
          const rect = element.getBoundingClientRect();
          return {
            left: rect.left - canvasRect.left,
            right: rect.right - canvasRect.left,
            top: rect.top - canvasRect.top,
            bottom: rect.bottom - canvasRect.top,
          };
        };
        setPlacement(
          placeChipPeek(
            boundsOf(chip),
            { width: cardWidth, height: cardHeight },
            {
              left: MARGIN,
              top: MARGIN,
              right: width - RIGHT_RESERVE - MARGIN,
              bottom: height - MARGIN,
            },
            GAP,
            group ? boundsOf(group) : undefined,
          ),
        );
        return;
      }
      if (!anchor) {
        setPlacement(null);
        return;
      }
      // Nodes retain their graph-coordinate anchors for both hover and focus.
      const [tx, ty, zoom] = transform;
      const anchorX = anchor.x * zoom + tx;
      const anchorTop = anchor.top * zoom + ty;
      const anchorBottom = anchor.bottom * zoom + ty;
      let top = anchorTop - GAP - cardHeight;
      if (top < MARGIN) top = anchorBottom + GAP;
      top = Math.max(MARGIN, Math.min(top, height - MARGIN - cardHeight));
      const left = Math.max(
        MARGIN,
        Math.min(anchorX - cardWidth / 2, width - RIGHT_RESERVE - MARGIN - cardWidth),
      );
      setPlacement({ left, top });
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(element);
    if (chip) observer.observe(chip);
    // Sibling chips and direction headings also determine the space to avoid.
    if (group) observer.observe(group);
    return () => observer.disconnect();
  }, [anchor, transform, width, height, domNode, target.kind, target.id]);

  const style: CSSProperties = placement
    ? { left: placement.left, top: placement.top }
    : { left: 0, top: 0, visibility: "hidden" };
  return (
    <div ref={card} className="peek" style={style} aria-hidden="true">
      {target.kind === "node" ? <NodePeek id={target.id} /> : null}
      {target.kind === "edge" ? <EdgePeek id={target.id} /> : null}
      {target.kind === "boundary" ? (
        <BoundaryPeek boundary={boundaries.find((boundary) => boundary.id === target.id)} />
      ) : null}
    </div>
  );
}

function BoundaryPeek({ boundary }: { boundary: CanvasGroup | undefined }) {
  return boundary ? <BoundaryPeekContent boundary={boundary} /> : null;
}

function NodePeek({ id }: { id: string }) {
  const node = useNodesData<CanvasNode>(id);
  return node ? <NodePeekContent id={id} data={node.data} /> : null;
}

function EdgePeek({ id }: { id: string }) {
  const data = useStore((state) => state.edgeLookup.get(id)?.data as CanvasEdgeData | undefined);
  return data ? <EdgePeekContent id={id} data={data} /> : null;
}

/** Every distinct event of an edge as a badge; the peek is the first place that names them. */
function EventList({ events }: { events: readonly string[] }) {
  return (
    <p className="event-list">
      {[...new Set(events)].map((event) => (
        <span className="event-chip" key={event}>
          {event}
        </span>
      ))}
    </p>
  );
}

/** The tags as the last group, a div like the others so that `.peek p` keeps its rule's margin. */
function Tags({ tags }: { tags: readonly string[] }) {
  const unique = [...new Set(tags)];
  if (unique.length === 0) return null;
  const shown = unique.slice(0, PEEK_TAG_LIMIT);
  const rest = unique.length - shown.length;
  return (
    <div className="peek-tags">
      {shown.map((tag) => (
        <span className="tag-chip" key={tag}>
          {tag}
        </span>
      ))}
      {rest > 0 ? <span className="tag-more">+{rest}</span> : null}
    </div>
  );
}

/**
 * What the panel holds beyond the peek, as glyphs on a pill at the peek's bottom-right corner:
 * notes, code snippets, links, in that order and only those present. Nothing when there is nothing.
 */
function Extras({ data }: { data: ElementExtras }) {
  const kinds: ExtraKind[] = [];
  if (data.hasNotes) kinds.push("notes");
  if (data.snippetCount > 0) kinds.push("snippets");
  if (data.linkCount > 0) kinds.push("links");
  if (kinds.length === 0) return null;
  return (
    <span className="peek-extras">
      {kinds.map((kind) => (
        <ExtraGlyph kind={kind} key={kind} />
      ))}
    </span>
  );
}

/** How the element differs in the comparison the canvas draws, first on the kind row. */
function ChangeLabel({ change }: { change: ChangeMark | undefined }) {
  const { t } = useTranslation();
  if (!change) return null;
  return (
    <span className="peek-change">
      <ChangeGlyph kind={change.kind} />
      {t(changeKeys[change.kind])}
    </span>
  );
}

/**
 * The properties of a changed element that differ, by name, as a group under the head: a title
 * line, then the names, as the events group has them.
 */
function ChangedProperties({
  kind,
  change,
}: {
  kind: ElementRef["kind"];
  change: ChangeMark | undefined;
}) {
  const { t } = useTranslation();
  if (change?.kind !== "changed" || change.properties.length === 0) return null;
  return (
    <div className="peek-changes">
      <p className="peek-term">{t("changedProperties")}</p>
      <p>
        {change.properties.map((property, index) => {
          const label = propertyLabel(kind, property);
          return (
            <span key={property}>
              {index > 0 ? " · " : null}
              {label ? t(label) : <code>{property}</code>}
            </span>
          );
        })}
      </p>
    </div>
  );
}

/** Description and warnings as a group of their own; nothing when both are empty. */
function Body({ data }: { data: BodyData }) {
  if (!data.description && data.issues.length === 0) return null;
  return (
    <div className="peek-body">
      {data.description ? <p className="peek-description">{data.description}</p> : null}
      <Warnings issues={data.issues} />
    </div>
  );
}

function Warnings({ issues }: { issues: readonly ValidationIssue[] }) {
  const { t } = useTranslation();
  const first = issues[0];
  if (!first) return null;
  return (
    <p className="peek-warning">
      <WarningGlyph count={issues.length} />
      <span>
        {issueText(first, t)}
        {issues.length > 1 ? ` +${issues.length - 1}` : ""}
      </span>
    </p>
  );
}

/**
 * Peek content of a node: what the card shows (the kind row, the name and a channel's cluster) and
 * the id as a head, with the boundary an application or a data store belongs to or the whole name
 * of a channel's cluster last, then the description and warnings, and the tags, as groups below a
 * rule each.
 * Exported for tests; the canvas renders it through `Peek`.
 */
export function NodePeekContent({ id, data }: { id: string; data: CanvasNodeData }) {
  const { t } = useTranslation();
  return (
    <>
      <div className="peek-head">
        <p className="peek-kind">
          <ChangeLabel change={data.change} />
          <KindLabel kind={data.kind} />
          {data.platform ? <span className="node-platform">{data.platform}</span> : null}
          {data.external ? <span className="node-tag">{t("external")}</span> : null}
        </p>
        <p className="peek-name">{data.name}</p>
        <p className="peek-id">{id}</p>
        {data.boundary ? (
          <p className="peek-group">
            <ColorSwatch color={data.boundary.color} />
            {t("inBoundary", { name: data.boundary.name })}
          </p>
        ) : null}
        {data.cluster ? (
          <p className="peek-group">
            <ColorSwatch color={data.cluster.color} />
            {t("inCluster", { name: data.cluster.name })}
          </p>
        ) : null}
      </div>
      <ChangedProperties kind="node" change={data.change} />
      <Body data={data} />
      <Tags tags={data.tags} />
      <Extras data={data} />
    </>
  );
}

/**
 * Peek content of a boundary: the kind row (its color, the word and how many members it has), the
 * name and the id as a head; then the description and warnings, and the tags, as groups below a
 * rule each, like a node's.
 * Exported for tests; the canvas renders it through `Peek`.
 */
export function BoundaryPeekContent({ boundary }: { boundary: CanvasGroup }) {
  const { t } = useTranslation();
  return (
    <>
      <div className="peek-head">
        <p className="peek-kind">
          <ChangeLabel change={boundary.change} />
          <ColorSwatch color={boundary.color} />
          <strong>{t("boundaryLabel")}</strong>
          <span>{t("boundaryMembers", { count: boundary.members.length })}</span>
        </p>
        <p className="peek-name">{boundary.name}</p>
        <p className="peek-id">{boundary.id}</p>
      </div>
      <ChangedProperties kind="boundary" change={boundary.change} />
      <Body data={boundary} />
      <Tags tags={boundary.tags} />
    </>
  );
}

/**
 * Peek content of an edge: the kind row, both endpoint names (each led by its node's kind glyph),
 * the label and the id as a head; then the description and warnings, on a message edge the
 * events, and the tags, as groups below a rule each.
 * Exported for tests; the canvas renders it through `Peek`.
 */
export function EdgePeekContent({ id, data }: { id: string; data: CanvasEdgeData }) {
  const { t } = useTranslation();
  return (
    <>
      <div className="peek-head">
        <p className="peek-kind">
          <ChangeLabel change={data.change} />
          <strong className="edge-kind">{t(data.kind)}</strong>
        </p>
        <p className="peek-name">
          <span className="peek-endpoint">
            <KindGlyph kind={data.fromKind} />
            {data.fromName}
          </span>{" "}
          →{" "}
          <span className="peek-endpoint">
            <KindGlyph kind={data.toKind} />
            {data.toName}
          </span>
        </p>
        {data.label ? <p className="peek-label">{data.label}</p> : null}
        <p className="peek-id">{id}</p>
      </div>
      <ChangedProperties kind="edge" change={data.change} />
      <Body data={data} />
      {carriesEvents(data.kind) ? (
        <div className="peek-events">
          <p className="peek-term">{t("events")}</p>
          {data.events ? <EventList events={data.events} /> : <p>{t("eventsUnspecified")}</p>}
        </div>
      ) : null}
      <Tags tags={data.tags} />
      <Extras data={data} />
    </>
  );
}
