import {
  carriesEvents,
  type FlowDocument,
  type FlowEdge,
  type FlowGroup,
  type FlowNode,
  type GroupKind,
  isPaletteColor,
  joinsGroup,
  type PaletteColor,
  type ValidationIssue,
  validateDocument,
} from "flowbraid";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import type { GuideContent, GuideLevel } from "../../i18n/guide";
import { BreakableName } from "../graph/breakable-name";
import type { GroupMark } from "../graph/canvas-model";
import { ColorSwatch } from "../graph/color-swatch";
import { ARROW_HALF_WIDTH, ARROW_LENGTH, dashFor, strokeFor } from "../graph/edge-style";
import { ExtraGlyph, WarningGlyph } from "../graph/glyphs";
import { groupText } from "../graph/group-text";
import { issuesFor, issueText } from "../graph/issues";
import { CardKind, KindGlyph } from "../graph/kind-label";
import { NodeCardContent } from "../graph/node-card-content";
import { paletteColorOf } from "../graph/palette";
import { MetadataValue } from "../workspace/element-extras";
import { NodeFacts } from "../workspace/element-facts";
import { findGroup, groupMembers, groupOfNode } from "../workspace/group-detail";
import { levelsExample } from "./example";
import styles from "./information-levels.module.css";
import { Inline } from "./inline";

type Levels = GuideContent["levels"];
type Element = FlowNode | FlowEdge;
/** What the parts shared by peeks and panels read: an element, a boundary or a cluster. */
type Described = Element | FlowGroup;

/** Tags the peek shows before it counts the rest; the same as PEEK_TAG_LIMIT in graph/peek.tsx. */
export const PEEK_TAGS = 3;

function cx(...names: (string | false | undefined)[]): string {
  return names.filter(Boolean).join(" ");
}

type Side = "top" | "right" | "bottom" | "left";
const sides: Record<Side, string | undefined> = {
  top: styles["pin-top"],
  right: styles["pin-right"],
  bottom: styles["pin-bottom"],
  left: styles["pin-left"],
};

/** A numbered pin beside a part of a drawing; the number is the part's place in the level's list. */
function Pin<Part extends string>({
  level,
  part,
  side,
}: {
  level: GuideLevel<Part>;
  part: Part;
  side: Side;
}) {
  return (
    <span className={cx(styles.pin, sides[side])}>
      {Object.keys(level.parts).indexOf(part) + 1}
    </span>
  );
}

/** The color of the band a boundary's member wears, as the canvas gives it; none otherwise. */
function bandColor(doc: FlowDocument, node: FlowNode): PaletteColor | undefined {
  if (!joinsGroup("boundary", node.type) || node.boundary === undefined) return undefined;
  return findGroup(doc, "boundary", node.boundary)?.color;
}

/** The cluster a channel's card names, as the canvas gives it; none for applications. */
function clusterMark(doc: FlowDocument, node: FlowNode): GroupMark | undefined {
  const group = groupOfNode(doc, node);
  return group?.kind === "cluster"
    ? { id: group.group.id, name: group.group.name, color: group.color }
    : undefined;
}

/** Classes of a canvas card, as GraphNode sets them apart from selection. */
function cardClasses(node: FlowNode, doc: FlowDocument): string {
  const band = bandColor(doc, node);
  return cx(
    "flow-node",
    `flow-node--${node.type}`,
    node.external && "is-external",
    band && `in-boundary palette--${band}`,
  );
}

/** A level: its name and where it appears, then the drawing and the list of its numbered parts. */
function Level<Part extends string>({
  title,
  level,
  wide = false,
  children,
}: {
  title: string;
  level: GuideLevel<Part>;
  /** The drawing takes the whole width and the list goes below it. */
  wide?: boolean;
  children: ReactNode;
}) {
  return (
    <div className={cx(styles.level, wide && styles["level-wide"])}>
      <div className={styles["level-head"]}>
        <h4 className={styles["level-title"]}>{title}</h4>
        <p className={styles["level-where"]}>
          <Inline text={level.where} />
        </p>
      </div>
      {children}
      <div>
        <ol className={styles["level-parts"]}>
          {Object.entries<{ term: string; text: string }>(level.parts).map(
            ([part, item], index) => (
              <li key={part}>
                <span className={styles["part-number"]} aria-hidden="true">
                  {index + 1}
                </span>
                <strong className={styles["part-term"]}>{item.term}</strong>{" "}
                <Inline text={item.text} />
              </li>
            ),
          )}
        </ol>
        {level.note ? (
          <p className={styles["level-note"]}>
            <Inline text={level.note} />
          </p>
        ) : null}
      </div>
    </div>
  );
}

function NodeCardDrawing({
  node,
  doc,
  issues,
  level,
}: {
  node: FlowNode;
  doc: FlowDocument;
  issues: readonly ValidationIssue[];
  level: Levels["node"]["canvas"];
}) {
  const { t } = useTranslation();
  return (
    <div className={styles["card-drawing"]} aria-hidden="true">
      <div className={cardClasses(node, doc)}>
        {issues.length > 0 ? (
          <span className={cx("element-flags", styles["corner-mark"])}>
            <WarningGlyph count={issues.length} />
            <Pin level={level} part="warning" side="top" />
          </span>
        ) : null}
        <span className={cx("node-kind", styles["kind-row"])}>
          <span className={styles["wrap-mark"]}>
            <CardKind kind={node.type} platform={node.platform} />
            <Pin level={level} part="kind" side="top" />
          </span>
        </span>
        <span className={styles["name-mark"]}>
          <strong className="node-name">
            {node.type === "app" ? node.name : <BreakableName name={node.name} />}
          </strong>
          <Pin level={level} part="name" side="left" />
        </span>
        {node.external ? (
          <span className={cx("node-spine", styles["spine-mark"])}>
            {t("external")}
            <Pin level={level} part="external" side="right" />
          </span>
        ) : null}
      </div>
    </div>
  );
}

/** The peek's description and first warning, as peek.tsx composes them. */
function PeekBody({
  element,
  issues,
  children,
}: {
  element: Described;
  issues: readonly ValidationIssue[];
  children: ReactNode;
}) {
  const { t } = useTranslation();
  const first = issues[0];
  return (
    <div className={cx("peek-body", styles.mark)}>
      {element.description ? <p className="peek-description">{element.description}</p> : null}
      {first ? (
        <p className="peek-warning">
          <WarningGlyph count={issues.length} />
          <span>
            {issueText(first, t)}
            {issues.length > 1 ? ` +${issues.length - 1}` : ""}
          </span>
        </p>
      ) : null}
      {children}
    </div>
  );
}

/** The peek's tags as a group of their own at the bottom, as peek.tsx composes them. */
function PeekTags({ element, children }: { element: Described; children: ReactNode }) {
  const tags = [...new Set(element.tags ?? [])];
  const shown = tags.slice(0, PEEK_TAGS);
  return (
    <div className={cx("peek-tags", styles.mark)}>
      {shown.map((tag) => (
        <span className="tag-chip" key={tag}>
          {tag}
        </span>
      ))}
      {tags.length > shown.length ? (
        <span className="tag-more">+{tags.length - shown.length}</span>
      ) : null}
      {children}
    </div>
  );
}

/** The glyphs on the peek's corner pill: notes, code snippets, links, only those present. */
function PeekExtras({ element, children }: { element: Element; children: ReactNode }) {
  return (
    <span className={cx("peek-extras", styles["extras-mark"])}>
      {element.notes ? <ExtraGlyph kind="notes" /> : null}
      {element.snippets?.length ? <ExtraGlyph kind="snippets" /> : null}
      {element.links?.length ? <ExtraGlyph kind="links" /> : null}
      {children}
    </span>
  );
}

function NodePeekDrawing({
  node,
  issues,
  level,
}: {
  node: FlowNode;
  issues: readonly ValidationIssue[];
  level: Levels["node"]["peek"];
}) {
  return (
    <div className={styles["peek-drawing"]} aria-hidden="true">
      <div className={cx("peek", styles["peek-box"])}>
        <div className={cx("peek-head", styles.mark)}>
          <p className="peek-kind">
            <NodeFacts node={node} />
          </p>
          <p className="peek-name">{node.name}</p>
          <p className="peek-id">{node.id}</p>
          <Pin level={level} part="head" side="right" />
        </div>
        <PeekBody element={node} issues={issues}>
          <Pin level={level} part="body" side="right" />
        </PeekBody>
        <PeekTags element={node}>
          <Pin level={level} part="tags" side="right" />
        </PeekTags>
        <PeekExtras element={node}>
          <Pin level={level} part="extras" side="bottom" />
        </PeekExtras>
      </div>
    </div>
  );
}

/** The panel on the canvas's right edge, drawn smaller, with the handle over a strip of canvas. */
function PanelDrawing({ children }: { children: ReactNode }) {
  const { t } = useTranslation();
  return (
    <div className={styles["panel-drawing"]} aria-hidden="true">
      <span className={styles["panel-handle"]}>{t("selectionPanelToggle")}</span>
      <div className={styles.panel}>{children}</div>
    </div>
  );
}

function PanelHeader({
  eyebrow,
  title,
  facts,
  label,
  element,
  children,
}: {
  eyebrow: string;
  title: string;
  facts: ReactNode;
  label?: string | undefined;
  element: Described;
  children: ReactNode;
}) {
  const { t } = useTranslation();
  return (
    <div className={cx(styles["panel-head"], styles.mark)}>
      <p className={styles["panel-back"]}>← {t("backToDocument")}</p>
      <p className={styles["panel-eyebrow"]}>{eyebrow}</p>
      <p className={styles["panel-title"]}>{title}</p>
      {label ? <p className={styles["panel-label"]}>{label}</p> : null}
      <p className={styles["panel-facts"]}>{facts}</p>
      <p className={styles["panel-id"]}>
        <span>{t("identifier")}</span>
        <code>{element.id}</code>
      </p>
      {element.description ? (
        <p className={styles["panel-description"]}>{element.description}</p>
      ) : null}
      {children}
    </div>
  );
}

/** The button at the end of the panel that switches it to the JSON. */
function PanelCode({ children }: { children: ReactNode }) {
  const { t } = useTranslation();
  return (
    <p className={cx(styles["panel-code-button"], styles.mark)}>
      <span>{t("viewCode")}</span>
      <span>→</span>
      {children}
    </p>
  );
}

function PanelWarnings({
  issues,
  children,
}: {
  issues: readonly ValidationIssue[];
  children?: ReactNode;
}) {
  const { t } = useTranslation();
  return (
    <div className={cx(styles["panel-warnings"], styles.mark)}>
      <p className={styles["panel-heading"]}>{t("warningsTitle")}</p>
      {issues.map((issue) => (
        <p className={styles["panel-warning"]} key={`${issue.code}:${issue.path.join(".")}`}>
          <WarningGlyph count={1} className={styles["warning-glyph"]} />
          <span>{issueText(issue, t)}</span>
        </p>
      ))}
      {children}
    </div>
  );
}

/** The node's edges in one direction, as the panel lists them. */
function PanelRelations({
  title,
  edges,
  direction,
  names,
}: {
  title: string;
  edges: readonly FlowEdge[];
  direction: "out" | "in";
  names: ReadonlyMap<string, string>;
}) {
  const { t } = useTranslation();
  if (edges.length === 0) return null;
  return (
    <div className={styles["panel-group"]}>
      <p className={styles["panel-subheading"]}>
        {title} <span className={styles["panel-mono"]}>{edges.length}</span>
      </p>
      {edges.map((edge) => {
        const other = direction === "out" ? edge.to : edge.from;
        return (
          <p className={styles["panel-item"]} key={edge.id}>
            <span className={styles["panel-item-main"]}>
              <span className={styles["panel-item-kind"]}>{t(edge.type)}</span>
              <span>
                {direction === "out" ? "→" : "←"} {names.get(other) ?? other}
              </span>
            </span>
            {edge.label ? <span className={styles["panel-meta"]}>{edge.label}</span> : null}
            {carriesEvents(edge.type) ? (
              <span className={cx(styles["panel-meta"], styles["panel-mono"])}>
                {edge.events ? edge.events.join(", ") : t("eventsUnspecified")}
              </span>
            ) : null}
          </p>
        );
      })}
    </div>
  );
}

/** Notes, code snippets and links, each led by the glyph the peek's pill shows. */
function PanelExtras({ element, children }: { element: Element; children: ReactNode }) {
  const { t } = useTranslation();
  return (
    <div className={cx(styles["panel-section"], styles.mark)}>
      {element.notes ? (
        <div className={styles["panel-group"]}>
          <p className={styles["panel-heading"]}>
            <ExtraGlyph kind="notes" />
            {t("notesTitle")}
          </p>
          <p className={styles["panel-clip"]}>{element.notes}</p>
        </div>
      ) : null}
      {element.snippets?.length ? (
        <div className={styles["panel-group"]}>
          <p className={styles["panel-heading"]}>
            <ExtraGlyph kind="snippets" />
            {t("snippetsTitle")}
          </p>
          {element.snippets.map((snippet, position) => (
            <div key={snippet.code}>
              <p className={styles["panel-caption"]}>
                <span>{snippet.title ?? t("untitledSnippet", { index: position + 1 })}</span>
                {snippet.language ? (
                  <span className={styles["panel-mono"]}>{snippet.language}</span>
                ) : null}
              </p>
              <pre className={styles["panel-code"]}>{snippet.code}</pre>
            </div>
          ))}
        </div>
      ) : null}
      {element.links?.length ? (
        <div className={styles["panel-group"]}>
          <p className={styles["panel-heading"]}>
            <ExtraGlyph kind="links" />
            {t("linksTitle")}
          </p>
          {element.links.map((link) => (
            <p className={styles["panel-link"]} key={link.url}>
              {link.title ?? link.url}
            </p>
          ))}
        </div>
      ) : null}
      {children}
    </div>
  );
}

function PanelTags({ element, children }: { element: Described; children: ReactNode }) {
  const { t } = useTranslation();
  const tags = [...new Set(element.tags ?? [])];
  const metadata = Object.entries(element.metadata ?? {});
  return (
    <div className={cx(styles["panel-section"], styles.mark)}>
      {tags.length > 0 ? (
        <div className={styles["panel-group"]}>
          <p className={styles["panel-heading"]}>{t("tagsTitle")}</p>
          <p className={styles["panel-tags"]}>
            {tags.map((tag) => (
              <span className="tag-chip" key={tag}>
                {tag}
              </span>
            ))}
          </p>
        </div>
      ) : null}
      {metadata.length > 0 ? (
        <div className={styles["panel-group"]}>
          <p className={styles["panel-heading"]}>{t("metadataTitle")}</p>
          <dl className={styles["panel-metadata"]}>
            {metadata.map(([key, value]) => (
              <div key={key}>
                <dt>
                  <code>{key}</code>
                </dt>
                <dd>
                  <MetadataValue value={value} />
                </dd>
              </div>
            ))}
          </dl>
        </div>
      ) : null}
      {children}
    </div>
  );
}

function NodePanelDrawing({
  node,
  doc,
  issues,
  level,
}: {
  node: FlowNode;
  doc: FlowDocument;
  issues: readonly ValidationIssue[];
  level: Levels["node"]["detail"];
}) {
  const { t } = useTranslation();
  const names = new Map(doc.nodes.map((candidate) => [candidate.id, candidate.name]));
  const outgoing = doc.edges.filter((edge) => edge.from === node.id);
  const incoming = doc.edges.filter((edge) => edge.to === node.id && edge.from !== node.id);
  return (
    <PanelDrawing>
      <PanelHeader
        eyebrow={t("nodeEyebrow")}
        title={node.name}
        facts={<NodeFacts node={node} />}
        element={node}
      >
        <Pin level={level} part="head" side="right" />
      </PanelHeader>
      {issues.length > 0 ? (
        <PanelWarnings issues={issues}>
          <Pin level={level} part="warnings" side="right" />
        </PanelWarnings>
      ) : null}
      <div className={cx(styles["panel-section"], styles.mark)}>
        <p className={styles["panel-heading"]}>{t("edgesTitle")}</p>
        <PanelRelations title={t("outgoing")} edges={outgoing} direction="out" names={names} />
        <PanelRelations title={t("incoming")} edges={incoming} direction="in" names={names} />
        <Pin level={level} part="relationships" side="right" />
      </div>
      <PanelExtras element={node}>
        <Pin level={level} part="extras" side="right" />
      </PanelExtras>
      <PanelTags element={node}>
        <Pin level={level} part="tags" side="right" />
      </PanelTags>
      <PanelCode>
        <Pin level={level} part="code" side="right" />
      </PanelCode>
    </PanelDrawing>
  );
}

function EdgeCanvasDrawing({
  edge,
  from,
  to,
  doc,
  issues,
  level,
  label,
}: {
  edge: FlowEdge;
  from: FlowNode;
  to: FlowNode;
  doc: FlowDocument;
  issues: readonly ValidationIssue[];
  level: Levels["edge"]["canvas"];
  label: string;
}) {
  const { t } = useTranslation();
  const stroke = strokeFor();
  const card = (node: FlowNode) => (
    <div className={cx(cardClasses(node, doc), styles["edge-end"])}>
      <NodeCardContent
        kind={node.type}
        name={node.name}
        platform={node.platform}
        cluster={clusterMark(doc, node)}
      />
    </div>
  );
  // Like the relationship table, the drawing scrolls inside this region on narrow screens.
  return (
    <section className={styles["edge-scroll"]} aria-label={label}>
      <div className={styles["edge-drawing"]} aria-hidden="true">
        {card(from)}
        <div className={styles["edge-link"]}>
          <svg className={styles["edge-line"]} aria-hidden="true">
            <line
              x1="0"
              y1="50%"
              x2="100%"
              y2="50%"
              stroke={stroke}
              strokeWidth={1.5}
              strokeLinecap="round"
              strokeDasharray={dashFor(edge.type)}
            />
          </svg>
          <svg
            className={styles["edge-arrow"]}
            width={ARROW_LENGTH}
            height={ARROW_HALF_WIDTH * 2}
            viewBox={`0 0 ${ARROW_LENGTH} ${ARROW_HALF_WIDTH * 2}`}
            aria-hidden="true"
          >
            <polygon
              points={`${ARROW_LENGTH},${ARROW_HALF_WIDTH} 0,0 0,${ARROW_HALF_WIDTH * 2}`}
              fill={stroke}
            />
          </svg>
          <span className={styles["line-mark"]}>
            <Pin level={level} part="line" side="bottom" />
          </span>
          <span className={cx("edge-label", `edge-label--${edge.type}`, styles.chip)}>
            <span className="edge-label-main">
              {issues.length > 0 ? (
                <span className="element-flags">
                  <WarningGlyph count={issues.length} />
                </span>
              ) : null}
              <span className={cx("edge-kind", styles.mark)}>
                {t(edge.type)}
                <Pin level={level} part="kind" side="top" />
              </span>
              {carriesEvents(edge.type) && edge.events ? (
                <span className={cx("edge-count", styles.mark)}>
                  {edge.events.length}
                  <Pin level={level} part="count" side="top" />
                </span>
              ) : null}
            </span>
            {edge.label ? (
              <span className={styles["label-mark"]}>
                <span className="edge-text">{edge.label}</span>
                <Pin level={level} part="label" side="bottom" />
              </span>
            ) : null}
          </span>
        </div>
        {card(to)}
      </div>
    </section>
  );
}

function EdgePeekDrawing({
  edge,
  from,
  to,
  issues,
  level,
}: {
  edge: FlowEdge;
  from: FlowNode;
  to: FlowNode;
  issues: readonly ValidationIssue[];
  level: Levels["edge"]["peek"];
}) {
  const { t } = useTranslation();
  return (
    <div className={styles["peek-drawing"]} aria-hidden="true">
      <div className={cx("peek", styles["peek-box"])}>
        <div className={cx("peek-head", styles.mark)}>
          <p className="peek-kind">
            <strong className="edge-kind">{t(edge.type)}</strong>
          </p>
          <p className="peek-name">
            <span className="peek-endpoint">
              <KindGlyph kind={from.type} />
              {from.name}
            </span>{" "}
            →{" "}
            <span className="peek-endpoint">
              <KindGlyph kind={to.type} />
              {to.name}
            </span>
          </p>
          {edge.label ? <p className="peek-label">{edge.label}</p> : null}
          <p className="peek-id">{edge.id}</p>
          <Pin level={level} part="head" side="right" />
        </div>
        <PeekBody element={edge} issues={issues}>
          <Pin level={level} part="body" side="right" />
        </PeekBody>
        <div className={cx("peek-events", styles.mark)}>
          <p className="peek-term">{t("events")}</p>
          {edge.events ? (
            <p className="event-list">
              {[...new Set(edge.events)].map((event) => (
                <span className="event-chip" key={event}>
                  {event}
                </span>
              ))}
            </p>
          ) : (
            <p>{t("eventsUnspecified")}</p>
          )}
          <Pin level={level} part="events" side="right" />
        </div>
        <PeekTags element={edge}>
          <Pin level={level} part="tags" side="right" />
        </PeekTags>
        <PeekExtras element={edge}>
          <Pin level={level} part="extras" side="bottom" />
        </PeekExtras>
      </div>
    </div>
  );
}

function EdgePanelDrawing({
  edge,
  from,
  to,
  issues,
  level,
}: {
  edge: FlowEdge;
  from: FlowNode;
  to: FlowNode;
  issues: readonly ValidationIssue[];
  level: Levels["edge"]["detail"];
}) {
  const { t } = useTranslation();
  const ends = [
    { side: "fromNode", node: from },
    { side: "toNode", node: to },
  ] as const;
  return (
    <PanelDrawing>
      <PanelHeader
        eyebrow={t("edgeEyebrow")}
        title={`${from.name} → ${to.name}`}
        facts={<strong className="edge-kind">{t(edge.type)}</strong>}
        label={edge.label}
        element={edge}
      >
        <Pin level={level} part="head" side="right" />
      </PanelHeader>
      {issues.length > 0 ? <PanelWarnings issues={issues} /> : null}
      <div className={cx(styles["panel-section"], styles.mark)}>
        <p className={styles["panel-heading"]}>{t("nodesTitle")}</p>
        {ends.map(({ side, node }) => (
          <p className={styles["panel-item"]} key={side}>
            <span className={styles["panel-meta"]}>{t(side)}</span>
            <span className={styles["panel-item-main"]}>
              <span className={styles["panel-item-kind"]}>{node.name}</span>
              <NodeFacts node={node} />
            </span>
          </p>
        ))}
        <Pin level={level} part="endpoints" side="right" />
      </div>
      <div className={cx(styles["panel-section"], styles.mark)}>
        <p className={styles["panel-heading"]}>{t("events")}</p>
        {edge.events ? (
          <ul className={styles["panel-events"]}>
            {[...new Set(edge.events)].map((event) => (
              <li key={event}>{event}</li>
            ))}
          </ul>
        ) : (
          <p>{t("eventsUnspecified")}</p>
        )}
        <Pin level={level} part="events" side="right" />
      </div>
      <PanelExtras element={edge}>
        <Pin level={level} part="extras" side="right" />
      </PanelExtras>
      <PanelTags element={edge}>
        <Pin level={level} part="tags" side="right" />
      </PanelTags>
      <PanelCode>
        <Pin level={level} part="code" side="right" />
      </PanelCode>
    </PanelDrawing>
  );
}

/**
 * A boundary on the canvas: its region, here in the flow around its members instead of over the
 * canvas, its name tab, and the members' cards with their band.
 */
function BoundaryCanvasDrawing({
  boundary,
  color,
  members,
  doc,
  level,
}: {
  boundary: FlowGroup;
  color: PaletteColor;
  members: readonly FlowNode[];
  doc: FlowDocument;
  level: Levels["boundary"]["canvas"];
}) {
  return (
    <div className={styles["boundary-drawing"]} aria-hidden="true">
      <div className={cx("boundary", `palette--${color}`, styles.region)}>
        <span className={cx("boundary-tab", `palette--${color}`, styles.tab)}>
          {boundary.name}
          <Pin level={level} part="tab" side="top" />
        </span>
        {members.map((node, index) => (
          <div className={cardClasses(node, doc)} key={node.id}>
            <NodeCardContent kind={node.type} name={node.name} platform={node.platform} />
            {index === 0 ? (
              <span className={styles["band-mark"]}>
                <Pin level={level} part="band" side="bottom" />
              </span>
            ) : null}
          </div>
        ))}
        <span className={styles["region-mark"]}>
          <Pin level={level} part="region" side="top" />
        </span>
      </div>
    </div>
  );
}

/** The boundary's peek, as peek.tsx composes it: its kind row, name and id, then the groups. */
function BoundaryPeekDrawing({
  boundary,
  color,
  members,
  issues,
  level,
}: {
  boundary: FlowGroup;
  color: PaletteColor;
  members: readonly FlowNode[];
  issues: readonly ValidationIssue[];
  level: Levels["boundary"]["peek"];
}) {
  const { t } = useTranslation();
  return (
    <div className={styles["peek-drawing"]} aria-hidden="true">
      <div className={cx("peek", styles["peek-box"])}>
        <div className={cx("peek-head", styles.mark)}>
          <p className="peek-kind">
            <ColorSwatch color={color} />
            <strong>{t("boundaryLabel")}</strong>
            <span>{t("boundaryMembers", { count: members.length })}</span>
          </p>
          <p className="peek-name">{boundary.name}</p>
          <p className="peek-id">{boundary.id}</p>
          <Pin level={level} part="head" side="right" />
        </div>
        <PeekBody element={boundary} issues={issues}>
          <Pin level={level} part="body" side="right" />
        </PeekBody>
        <PeekTags element={boundary}>
          <Pin level={level} part="tags" side="right" />
        </PeekTags>
      </div>
    </div>
  );
}

/**
 * A cluster on the canvas: the line under its channel's name, drawn as `NodeCardContent` draws
 * the card, so that a pin can stand beside the line.
 */
function ClusterCanvasDrawing({
  channel,
  cluster,
  color,
  doc,
  level,
}: {
  channel: FlowNode;
  cluster: FlowGroup;
  color: PaletteColor;
  doc: FlowDocument;
  level: Levels["cluster"]["canvas"];
}) {
  return (
    <div className={styles["card-drawing"]} aria-hidden="true">
      <div className={cardClasses(channel, doc)}>
        <span className="node-kind">
          <CardKind kind={channel.type} platform={channel.platform} />
        </span>
        <strong className="node-name">
          <BreakableName name={channel.name} />
        </strong>
        <span className={cx("node-cluster", `palette--${color}`, styles["cluster-mark"])}>
          <span className="node-cluster-name">{cluster.name}</span>
          <Pin level={level} part="line" side="left" />
        </span>
      </div>
    </div>
  );
}

/** The peek of a channel in the cluster, as peek.tsx composes its head: the cluster comes last. */
function ClusterPeekDrawing({
  channel,
  cluster,
  color,
  level,
}: {
  channel: FlowNode;
  cluster: FlowGroup;
  color: PaletteColor;
  level: Levels["cluster"]["peek"];
}) {
  const { t } = useTranslation();
  return (
    <div className={styles["peek-drawing"]} aria-hidden="true">
      <div className={cx("peek", styles["peek-box"])}>
        <div className="peek-head">
          <p className="peek-kind">
            <NodeFacts node={channel} />
          </p>
          <p className="peek-name">{channel.name}</p>
          <p className="peek-id">{channel.id}</p>
          <p className={cx("peek-group", styles.mark)}>
            <ColorSwatch color={color} />
            {t("inCluster", { name: cluster.name })}
            <Pin level={level} part="line" side="right" />
          </p>
        </div>
      </div>
    </div>
  );
}

/** The details panel of a boundary or a cluster, which the two kinds share. */
function GroupPanelDrawing({
  kind,
  group,
  color,
  members,
  issues,
  level,
}: {
  kind: GroupKind;
  group: FlowGroup;
  color: PaletteColor;
  members: readonly FlowNode[];
  issues: readonly ValidationIssue[];
  level: GuideLevel<"head" | "members" | "tags" | "code">;
}) {
  const { t } = useTranslation();
  const text = groupText[kind];
  return (
    <PanelDrawing>
      <PanelHeader
        eyebrow={t(text.eyebrow)}
        title={group.name}
        facts={
          <>
            <ColorSwatch color={color} />
            {isPaletteColor(group.color) ? <code>{group.color}</code> : null}
            <span>{t(text.members, { count: members.length })}</span>
          </>
        }
        element={group}
      >
        <Pin level={level} part="head" side="right" />
      </PanelHeader>
      {issues.length > 0 ? <PanelWarnings issues={issues} /> : null}
      <div className={cx(styles["panel-section"], styles.mark)}>
        <p className={styles["panel-heading"]}>{t(text.membersTitle)}</p>
        {members.map((node) => (
          <p className={styles["panel-item"]} key={node.id}>
            <span className={styles["panel-item-main"]}>
              <span className={styles["panel-item-kind"]}>{node.name}</span>
              <NodeFacts node={node} />
            </span>
          </p>
        ))}
        <Pin level={level} part="members" side="right" />
      </div>
      <PanelTags element={group}>
        <Pin level={level} part="tags" side="right" />
      </PanelTags>
      <PanelCode>
        <Pin level={level} part="code" side="right" />
      </PanelCode>
    </PanelDrawing>
  );
}

function Block({
  title,
  example,
  children,
}: {
  title: string;
  example: string;
  children: ReactNode;
}) {
  return (
    <div className={styles.block}>
      <h3 className={styles["block-title"]}>{title}</h3>
      <p className={styles["block-example"]}>{example}</p>
      {children}
    </div>
  );
}

/**
 * The guide's information levels: an example node, relationship, boundary and cluster, each drawn
 * on the canvas, in the peek and in the details panel. Numbered pins on a drawing point at its
 * parts, and the list of the level explains them under the same numbers. The drawings are built
 * from the canvas vocabulary so they look like the workspace, and are hidden from assistive
 * technology because the lists carry their content. Example values come from a document validated
 * like any other, so the warning the drawings show is the one validation reports.
 */
export function InformationLevels({ content }: { content: Levels }) {
  const { node, edge, boundary, cluster, stages } = content;
  const {
    doc,
    gateway,
    orderService,
    topic,
    publish,
    boundary: ordering,
    cluster: kafka,
  } = levelsExample(content.example);
  const issues = validateDocument(doc).issues;
  const gatewayIssues = issuesFor(issues, "nodes", doc.nodes.indexOf(gateway));
  const publishIssues = issuesFor(issues, "edges", doc.edges.indexOf(publish));
  const orderingIndex = (doc.boundaries ?? []).indexOf(ordering);
  const orderingIssues = issuesFor(issues, "boundaries", orderingIndex);
  const color = paletteColorOf(ordering.color, orderingIndex);
  const members = groupMembers(doc, "boundary", ordering.id);
  const kafkaIndex = (doc.clusters ?? []).indexOf(kafka);
  const kafkaIssues = issuesFor(issues, "clusters", kafkaIndex);
  const kafkaColor = paletteColorOf(kafka.color, kafkaIndex);
  const channels = groupMembers(doc, "cluster", kafka.id);
  return (
    <div className={styles.levels}>
      <Block title={node.title} example={node.example}>
        <Level title={stages.canvas} level={node.canvas}>
          <NodeCardDrawing node={gateway} doc={doc} issues={gatewayIssues} level={node.canvas} />
        </Level>
        <Level title={stages.peek} level={node.peek}>
          <NodePeekDrawing node={gateway} issues={gatewayIssues} level={node.peek} />
        </Level>
        <Level title={stages.detail} level={node.detail}>
          <NodePanelDrawing node={gateway} doc={doc} issues={gatewayIssues} level={node.detail} />
        </Level>
      </Block>
      <Block title={edge.title} example={edge.example}>
        <Level title={stages.canvas} level={edge.canvas} wide>
          <EdgeCanvasDrawing
            edge={publish}
            from={orderService}
            to={topic}
            doc={doc}
            issues={publishIssues}
            level={edge.canvas}
            label={edge.drawingLabel}
          />
        </Level>
        <Level title={stages.peek} level={edge.peek}>
          <EdgePeekDrawing
            edge={publish}
            from={orderService}
            to={topic}
            issues={publishIssues}
            level={edge.peek}
          />
        </Level>
        <Level title={stages.detail} level={edge.detail}>
          <EdgePanelDrawing
            edge={publish}
            from={orderService}
            to={topic}
            issues={publishIssues}
            level={edge.detail}
          />
        </Level>
      </Block>
      <Block title={boundary.title} example={boundary.example}>
        <Level title={stages.canvas} level={boundary.canvas}>
          <BoundaryCanvasDrawing
            boundary={ordering}
            color={color}
            members={members}
            doc={doc}
            level={boundary.canvas}
          />
        </Level>
        <Level title={stages.peek} level={boundary.peek}>
          <BoundaryPeekDrawing
            boundary={ordering}
            color={color}
            members={members}
            issues={orderingIssues}
            level={boundary.peek}
          />
        </Level>
        <Level title={stages.detail} level={boundary.detail}>
          <GroupPanelDrawing
            kind="boundary"
            group={ordering}
            color={color}
            members={members}
            issues={orderingIssues}
            level={boundary.detail}
          />
        </Level>
      </Block>
      <Block title={cluster.title} example={cluster.example}>
        <Level title={stages.canvas} level={cluster.canvas}>
          <ClusterCanvasDrawing
            channel={topic}
            cluster={kafka}
            color={kafkaColor}
            doc={doc}
            level={cluster.canvas}
          />
        </Level>
        <Level title={stages.peek} level={cluster.peek}>
          <ClusterPeekDrawing
            channel={topic}
            cluster={kafka}
            color={kafkaColor}
            level={cluster.peek}
          />
        </Level>
        <Level title={stages.detail} level={cluster.detail}>
          <GroupPanelDrawing
            kind="cluster"
            group={kafka}
            color={kafkaColor}
            members={channels}
            issues={kafkaIssues}
            level={cluster.detail}
          />
        </Level>
      </Block>
    </div>
  );
}
