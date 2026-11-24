import type { NodeType } from "flowbraid";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { kindKey } from "./describe";

/** The glyph shapes in a 16-unit box, drawn with the stroke that `.kind-glyph` sets. */
export const kindShapes: Record<NodeType, ReactNode> = {
  app: (
    <>
      <path d="M8 1.75 13.5 4.9v6.2L8 14.25 2.5 11.1V4.9z" />
      <path d="M2.5 4.9 8 8l5.5-3.1M8 8v6.25" />
    </>
  ),
  topic: (
    <>
      <circle cx="4" cy="12" r="1.1" fill="currentColor" stroke="none" />
      <path d="M3 7.75a5.25 5.25 0 0 1 5.25 5.25" />
      <path d="M3 3.5a9.5 9.5 0 0 1 9.5 9.5" />
    </>
  ),
  queue: (
    <>
      <rect x="1" y="4" width="14" height="8" rx="1.5" />
      <path d="M5.67 4v8M10.33 4v8" />
    </>
  ),
  store: (
    <>
      <ellipse cx="8" cy="4" rx="5.25" ry="2" />
      <path d="M2.75 4v8c0 1.1 2.35 2 5.25 2s5.25-.9 5.25-2V4" />
      <path d="M2.75 8c0 1.1 2.35 2 5.25 2s5.25-.9 5.25-2" />
    </>
  ),
};

/**
 * The mark every kind carries wherever it is named, so that kinds tell apart at a glance: an
 * application is a box (a deployable unit), a topic broadcasts (a dot with two spreading arcs),
 * a queue lines messages up (a bar split into cells), a data store keeps data (a cylinder). The
 * kind's name always stands beside the glyph, so the glyph is decorative for assistive technology.
 */
export function KindGlyph({ kind }: { kind: NodeType }) {
  return (
    <svg
      className={`kind-glyph kind-glyph--${kind}`}
      viewBox="0 0 16 16"
      width="14"
      height="14"
      aria-hidden="true"
    >
      {kindShapes[kind]}
    </svg>
  );
}

/** The translated name of a node's kind, led by its glyph. */
export function KindLabel({ kind }: { kind: NodeType }) {
  const { t } = useTranslation();
  return (
    <span className="kind-label">
      <KindGlyph kind={kind} />
      {t(kindKey(kind))}
    </span>
  );
}

/**
 * The start of a card's kind row. With a platform, the card shows the kind glyph and the platform
 * only: the glyph and the card's shape already say the kind and the peek names it, while a
 * visually hidden name keeps it for assistive technology. Without one, the kind's name.
 */
export function CardKind({ kind, platform }: { kind: NodeType; platform: string | undefined }) {
  const { t } = useTranslation();
  if (!platform) return <KindLabel kind={kind} />;
  return (
    <span className="kind-label">
      <KindGlyph kind={kind} />
      <span className="visually-hidden">{t(kindKey(kind))}</span>
      <span className="node-platform">{platform}</span>
    </span>
  );
}
