import type { DocumentComparison } from "flowbraid";
import { useTranslation } from "react-i18next";
import { changeKeys } from "../graph/change-text";
import { ChangeGlyph } from "../graph/glyphs";
import { Button } from "../ui/button";
import styles from "./compare-bar.module.css";
import type { ComparisonSides } from "./comparison-sides";
import { comparisonTitle, countChanges, useTimeFormat } from "./snapshot-views";

/**
 * While the canvas compares the document with a snapshot or another document, a bar right above
 * the dock says so, whether the drawer is open or not: what is compared, how many elements were
 * added, removed and changed, each count after the glyph the canvas marks them with, and "End
 * comparison". The document's own fields count as one change, as in the panel's list. The region
 * is always rendered, so screen readers announce the comparison when it starts.
 */
export function CompareBar({
  comparison,
  onEnd,
}: {
  comparison: { sides: ComparisonSides; result: DocumentComparison } | null;
  onEnd: () => void;
}) {
  const { t } = useTranslation();
  const formatTime = useTimeFormat();
  const counts = comparison ? countChanges(comparison.result) : null;
  return (
    <div className={styles.region} role="status">
      {comparison && counts ? (
        <div className={styles.bar}>
          <p className={styles.title}>{comparisonTitle(comparison.sides, formatTime, t)}</p>
          {counts.added + counts.removed + counts.changed === 0 ? (
            <p className={styles.counts}>{t("noDifferences")}</p>
          ) : (
            <p className={styles.counts}>
              {(["added", "removed", "changed"] as const).map((kind) => (
                <span key={kind} className={styles.count}>
                  <ChangeGlyph kind={kind} />
                  {t(changeKeys[kind])} {counts[kind]}
                </span>
              ))}
            </p>
          )}
          <Button variant="quiet" size="sm" className={styles.end} onClick={onEnd}>
            {t("endComparison")}
          </Button>
        </div>
      ) : null}
    </div>
  );
}
