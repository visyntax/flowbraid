import type { ChangeKind } from "flowbraid";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";

/** The warning mark on cards, chips, the peek and the panel. It has a text name; the shape is the cue, not a color. */
export function WarningGlyph({
  count,
  className,
}: {
  count: number;
  className?: string | undefined;
}) {
  const { t } = useTranslation();
  return (
    <svg
      className={["flag-glyph flag-glyph--warning", className].filter(Boolean).join(" ")}
      viewBox="0 0 16 16"
      width="14"
      height="14"
      role="img"
      aria-label={t("warningsAvailable", { count })}
    >
      <path d="M8 2.2 14.3 13.5H1.7z" />
      <path d="M8 6.2v3.4" />
      <circle cx="8" cy="11.6" r="0.75" fill="currentColor" stroke="none" />
    </svg>
  );
}

/** Shapes of the change glyphs in a 16-unit box: a plus, a minus, a tilde. */
const changeShapes: Record<ChangeKind, string> = {
  added: "M8 4.5v7M4.5 8h7",
  removed: "M4.5 8h7",
  changed: "M4.25 9.25c1.1-1.9 2.4-2.25 3.75-1.25s2.65.65 3.75-1.25",
};

/**
 * The mark of how an element differs in the comparison the canvas draws: a plus, a minus or a
 * tilde on a disc in the color of the change, ink for a changed element. It is decorative: the
 * element's accessible name, its peek and the panel's list say it in words.
 */
export function ChangeGlyph({
  kind,
  className,
}: {
  kind: ChangeKind;
  className?: string | undefined;
}) {
  return (
    <svg
      className={[`change-glyph change-glyph--${kind}`, className].filter(Boolean).join(" ")}
      viewBox="0 0 16 16"
      width="14"
      height="14"
      aria-hidden="true"
    >
      <circle className="change-glyph-disc" cx="8" cy="8" r="7.25" />
      <path className="change-glyph-mark" d={changeShapes[kind]} />
    </svg>
  );
}

/** The marks an element carries on the canvas: has validation warnings. */
export function ElementFlags({ warnings }: { warnings: number }) {
  if (warnings === 0) return null;
  return (
    <span className="element-flags">
      <WarningGlyph count={warnings} />
    </span>
  );
}

export type ExtraKind = "notes" | "snippets" | "links";

/** Shapes of the extras glyphs in a 16-unit box: a note page, code brackets, a chain link. */
const extraShapes: Record<ExtraKind, ReactNode> = {
  notes: (
    <>
      <path d="M3.5 2.5h9v11h-9z" />
      <path d="M6 6h4M6 8.5h4M6 11h2.5" />
    </>
  ),
  snippets: <path d="M5.5 4.5 2 8l3.5 3.5M10.5 4.5 14 8l-3.5 3.5" />,
  links: (
    <>
      <path d="M9 4.5l1.25-1.25a3.18 3.18 0 0 1 4.5 4.5L13.5 9" />
      <path d="M7 11.5l-1.25 1.25a3.18 3.18 0 0 1-4.5-4.5L2.5 7" />
      <path d="M6 10l4-4" />
    </>
  ),
};

/**
 * A mark for notes, code snippets and links: on the peek's corner pill for what the panel holds,
 * and before the panel's section headings. The peek is hidden from assistive technology and the
 * headings carry the text, so the marks are decorative.
 */
export function ExtraGlyph({
  kind,
  className,
}: {
  kind: ExtraKind;
  className?: string | undefined;
}) {
  return (
    <svg
      className={[`flag-glyph extra-glyph extra-glyph--${kind}`, className]
        .filter(Boolean)
        .join(" ")}
      viewBox="0 0 16 16"
      width="14"
      height="14"
      aria-hidden="true"
    >
      {extraShapes[kind]}
    </svg>
  );
}
