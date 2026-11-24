import type { EdgeType } from "flowbraid";
import type { ReactNode } from "react";
import type { RelationTool } from "../graph/canvas-model";

/**
 * The relationship kinds' icons in a 16-unit box, drawn with the current color: a square is an
 * application, a bar a channel (topic or queue), a cylinder a data store and the arrow the
 * direction the relationship runs. Route, which also runs to and from data stores, shows the
 * channels it mostly joins. Influence runs dotted between two circles, any two nodes. The edge
 * modal's kind choice shows them; the canvas names relationships in words.
 */
export const relationShapes: Record<EdgeType, ReactNode> = {
  publish: (
    <>
      <rect x="1" y="5.25" width="5" height="5.5" rx="1.25" />
      <path d="M6.75 8h4.25M9.5 6.25 11.25 8 9.5 9.75" />
      <rect x="12.5" y="3" width="2.5" height="10" rx="1.25" />
    </>
  ),
  subscribe: (
    <>
      <rect x="1" y="3" width="2.5" height="10" rx="1.25" />
      <path d="M4.5 8h4.25M7 6.25 8.75 8 7 9.75" />
      <rect x="10" y="5.25" width="5" height="5.5" rx="1.25" />
    </>
  ),
  route: (
    <>
      <rect x="1" y="3" width="2.5" height="10" rx="1.25" />
      <path d="M4.75 8h6.25M9.25 6.25 11 8l-1.75 1.75" />
      <rect x="12.5" y="3" width="2.5" height="10" rx="1.25" />
    </>
  ),
  write: (
    <>
      <rect x="1" y="5.25" width="4.5" height="5.5" rx="1.25" />
      <path d="M6.25 8h3.5M8 6.25 9.75 8 8 9.75" />
      <ellipse cx="12.75" cy="4.5" rx="2.25" ry="1.25" />
      <path d="M10.5 4.5v7c0 .69 1 1.25 2.25 1.25S15 12.19 15 11.5v-7" />
    </>
  ),
  read: (
    <>
      <ellipse cx="3.25" cy="4.5" rx="2.25" ry="1.25" />
      <path d="M1 4.5v7c0 .69 1 1.25 2.25 1.25s2.25-.56 2.25-1.25v-7" />
      <path d="M6.25 8h3.5M8 6.25 9.75 8 8 9.75" />
      <rect x="10.5" y="5.25" width="4.5" height="5.5" rx="1.25" />
    </>
  ),
  request: (
    <>
      <rect x="1" y="5.75" width="4" height="4.5" rx="1" />
      <path d="M5.75 8h4M8 6.25 9.75 8 8 9.75" />
      <rect x="11" y="5.75" width="4" height="4.5" rx="1" />
    </>
  ),
  influence: (
    <>
      <circle cx="2.75" cy="8" r="1.75" />
      <circle cx="6.25" cy="8" r="0.6" fill="currentColor" stroke="none" />
      <circle cx="8.5" cy="8" r="0.6" fill="currentColor" stroke="none" />
      <path d="M9.75 6 11.75 8l-2 2" />
      <circle cx="13.5" cy="8" r="1.75" />
    </>
  ),
};

/**
 * The dock's flow tool: solid between two circles, any two nodes, since the two ends decide
 * whether it publishes, subscribes, routes, writes or reads. The request and influence tools use
 * their kinds' icons.
 */
const flowShape: ReactNode = (
  <>
    <circle cx="2.75" cy="8" r="1.75" />
    <path d="M4.5 8h7M9.75 6 11.75 8l-2 2" />
    <circle cx="13.5" cy="8" r="1.75" />
  </>
);

/** The icon of a relationship tool in the dock. */
export const relationToolShapes: Record<RelationTool, ReactNode> = {
  flow: flowShape,
  request: relationShapes.request,
  influence: relationShapes.influence,
};

/**
 * A relationship kind's or a relationship tool's icon before its name, sized and stroked like the
 * kind glyphs. Decorative.
 */
export function RelationGlyph({ kind }: { kind: EdgeType | RelationTool }) {
  return (
    <svg className="kind-glyph" viewBox="0 0 16 16" width="14" height="14" aria-hidden="true">
      {kind === "flow" ? flowShape : relationShapes[kind]}
    </svg>
  );
}
