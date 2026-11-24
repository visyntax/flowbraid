import { EdgeLabelRenderer, useEdges, type XYPosition } from "@xyflow/react";
import { carriesEvents } from "flowbraid";
import { useTranslation } from "react-i18next";
import { useCanvasInteraction } from "./canvas-interaction";
import type { CanvasEdge, CanvasEdgeLabel, ElementRef } from "./canvas-model";
import { ChangeGlyph, ElementFlags } from "./glyphs";

/**
 * Natural-height stacks keep labels of the same node pair from covering one another. Each chip is
 * a pointer target for its own edge, which is easier to hit than the line: resting on it shows the
 * peek, clicking selects, double-clicking opens the details.
 *
 * A chip has at most two lines: the warning glyph (when validation warned), the kind and the
 * number of events on the first line, the label on the second. Event names never appear on the
 * canvas; the peek and the panel list them. Events on an edge that is not a message edge break the
 * format, so they are not even counted and only the warning glyph tells. While the canvas draws a
 * comparison, the first line starts with the glyph of how the edge differs, and the outline says
 * it too.
 */
export function EdgeLabels({
  labels,
  position,
  above = false,
}: {
  labels: readonly CanvasEdgeLabel[];
  position: XYPosition;
  above?: boolean;
}) {
  const { t } = useTranslation();
  const interaction = useCanvasInteraction();
  const states = new Map(
    useEdges<CanvasEdge>().map((edge) => [
      edge.id,
      { selected: edge.selected === true, emphasis: edge.data?.emphasis },
    ]),
  );
  const directions = new Map<string, CanvasEdgeLabel[]>();
  for (const label of labels) {
    const group = directions.get(label.from) ?? [];
    group.push(label);
    directions.set(label.from, group);
  }

  return (
    <EdgeLabelRenderer>
      {/* The chips repeat what the edges' accessibility names already say, so they stay out of the
          accessibility tree and the tab order; the edge itself is focusable and selectable. */}
      <div
        className="edge-label-group nopan"
        data-edge-group=""
        aria-hidden="true"
        style={{
          transform: `translate(-50%, ${above ? "-100%" : "-50%"}) translate(${position.x}px, ${position.y}px)`,
        }}
      >
        {[...directions].map(([from, group]) => (
          <div className="edge-label-direction" key={from}>
            {directions.size > 1 ? (
              <span className="edge-label-endpoints">
                {group[0]?.fromName} → {group[0]?.toName}
              </span>
            ) : null}
            {group.map((label) => {
              const state = states.get(label.id);
              const classes = ["edge-label", `edge-label--${label.kind}`];
              if (label.change) classes.push(`change-${label.change.kind}`);
              if (state?.selected) classes.push("is-selected");
              if (state?.emphasis) classes.push(`is-${state.emphasis}`);
              const target: ElementRef = { kind: "edge", id: label.id };
              return (
                <button
                  type="button"
                  tabIndex={-1}
                  className={classes.join(" ")}
                  data-edge-id={label.id}
                  key={label.id}
                  onMouseEnter={() => interaction.hover(target)}
                  onMouseLeave={(event) => {
                    // The portal's owning edge receives no enter event when returning to its line.
                    // Hand off in highlight mode so only the line's emphasis remains.
                    const edge =
                      event.relatedTarget instanceof Element
                        ? event.relatedTarget.closest<SVGElement>(".react-flow__edge")
                        : null;
                    interaction.hover(
                      edge?.dataset.id ? { kind: "edge", id: edge.dataset.id } : null,
                      "highlight",
                    );
                  }}
                  onClick={(event) => {
                    // Portal events still bubble to the first edge, which owns the label group.
                    event.stopPropagation();
                    interaction.select(target);
                  }}
                  onDoubleClick={(event) => {
                    event.stopPropagation();
                    interaction.openDetail(target);
                  }}
                >
                  <span className="edge-label-main">
                    {label.change ? <ChangeGlyph kind={label.change.kind} /> : null}
                    <ElementFlags warnings={label.warnings} />
                    <span className="edge-kind">{t(label.kind)}</span>
                    {carriesEvents(label.kind) && label.events ? (
                      <span className="edge-count">{label.events.length}</span>
                    ) : null}
                  </span>
                  {label.label ? <span className="edge-text">{label.label}</span> : null}
                </button>
              );
            })}
          </div>
        ))}
      </div>
    </EdgeLabelRenderer>
  );
}
