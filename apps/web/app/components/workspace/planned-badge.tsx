import type { FlowDocument } from "flowbraid";
import { useTranslation } from "react-i18next";
import styles from "./planned-badge.module.css";

/**
 * Marks a planned document, the plan for a system rather than the system as it is, wherever the
 * document is named: the list, its peek, the stacked layout's bar, the panel's head, the other
 * documents of the snapshots view, the share page's bar and the home's sample cards. A document
 * that draws the system as it is has no badge.
 */
export function PlannedBadge({ doc }: { doc: FlowDocument }) {
  const { t } = useTranslation();
  if (doc.status !== "planned") return null;
  return <span className={styles.badge}>{t("plannedBadge")}</span>;
}
