import { carriesEvents } from "flowbraid";
import type { CSSProperties } from "react";
import { useTranslation } from "react-i18next";
import { dashFor, strokeFor } from "../graph/edge-style";
import { NodeCardContent } from "../graph/node-card-content";
import styles from "./canvas-figure.module.css";
import { homeFlow, homeFlowArrangements } from "./example";
import { type FigureLayout, figureLayout } from "./figure-layout";

const layouts = {
  wide: figureLayout(homeFlow, homeFlowArrangements.wide),
  narrow: figureLayout(homeFlow, homeFlowArrangements.narrow),
};

/** Canvas pixels at the default font size, written in rem so that the figure grows with the font. */
function rem(pixels: number): string {
  return `${Math.round((pixels / 16) * 10000) / 10000}rem`;
}

/** A coordinate inside the stage's SVG, whose units are canvas pixels. */
function coordinate(value: number): number {
  return Math.round(value * 100) / 100;
}

/**
 * The home's picture of what Flowbraid records: a small flow drawn with the canvas's own cards,
 * chips and boundary, static and out of the Tab order. It reads as one image whose description
 * says only what both arrangements show. Below a 40rem figure the narrow arrangement takes over,
 * and either one shrinks to the largest step that fits (canvas-figure.module.css).
 */
export function CanvasFigure() {
  const { t } = useTranslation();
  return (
    <figure className={styles.figure} role="img" aria-label={t("homeFigure")}>
      <Stage layout={layouts.wide} className={styles.wide} />
      <Stage layout={layouts.narrow} className={styles.narrow} />
    </figure>
  );
}

function Stage({ layout, className }: { layout: FigureLayout; className: string | undefined }) {
  const { t } = useTranslation();
  const stroke = strokeFor();
  // Chrome would expose the cards' text inside the image; the image's description stands for it.
  return (
    <div
      className={[styles.stage, className].join(" ")}
      style={{ width: rem(layout.width), height: rem(layout.height) }}
      aria-hidden="true"
    >
      {layout.boundaries.map(({ group, color, x, y, width, height }) => (
        <div
          key={group.id}
          className={`boundary palette--${color}`}
          style={{ left: rem(x), top: rem(y), width: rem(width), height: rem(height) }}
        >
          <span className={[`boundary-tab palette--${color}`, styles.tab].join(" ")}>
            {group.name}
          </span>
        </div>
      ))}
      <svg
        className={styles.edges}
        viewBox={`0 0 ${layout.width} ${layout.height}`}
        aria-hidden="true"
      >
        {layout.edges.map(({ edge, start, end, arrow }) => (
          <g key={edge.id}>
            <line
              x1={coordinate(start.x)}
              y1={coordinate(start.y)}
              x2={coordinate(end.x)}
              y2={coordinate(end.y)}
              stroke={stroke}
              strokeWidth={1.5}
              strokeLinecap="round"
              strokeDasharray={dashFor(edge.type)}
            />
            <polygon
              points={arrow
                .map((point) => `${coordinate(point.x)},${coordinate(point.y)}`)
                .join(" ")}
              fill={stroke}
            />
          </g>
        ))}
      </svg>
      {layout.cards.map(({ node, band, x, y, width }) => (
        <div
          key={node.id}
          className={styles.card}
          style={{ left: rem(x), top: rem(y), "--flow-node-width": rem(width) } as CSSProperties}
        >
          <div
            className={[
              "flow-node",
              `flow-node--${node.type}`,
              node.external && "is-external",
              band && `in-boundary palette--${band}`,
            ]
              .filter(Boolean)
              .join(" ")}
          >
            <NodeCardContent kind={node.type} name={node.name} platform={node.platform} />
            {node.external ? <span className="node-spine">{t("external")}</span> : null}
          </div>
        </div>
      ))}
      {layout.edges.map(({ edge, chip }) => (
        <div key={edge.id} className={styles.chip} style={{ left: rem(chip.x), top: rem(chip.y) }}>
          <span className={[`edge-label edge-label--${edge.type}`, styles.label].join(" ")}>
            <span className="edge-label-main">
              <span className="edge-kind">{t(edge.type)}</span>
              {carriesEvents(edge.type) && edge.events ? (
                <span className="edge-count">{edge.events.length}</span>
              ) : null}
            </span>
          </span>
        </div>
      ))}
    </div>
  );
}
