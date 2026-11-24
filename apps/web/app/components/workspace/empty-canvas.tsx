import { useTranslation } from "react-i18next";
import styles from "./empty-canvas.module.css";

/**
 * One line in the middle of an empty document's canvas saying how to add the first node: with the
 * dock's node tools while editing, or by switching to editing while reading. It stays centered on
 * the part of the canvas the drawer leaves uncovered, and takes no pointer, so the canvas under it
 * still pans and zooms.
 */
export function EmptyCanvasHint({
  editing,
  drawerOpen,
}: {
  editing: boolean;
  drawerOpen: boolean;
}) {
  const { t } = useTranslation();
  return (
    <p className={[styles.hint, drawerOpen ? styles["is-shifted"] : ""].filter(Boolean).join(" ")}>
      {t(editing ? "emptyCanvasEdit" : "emptyCanvasRead")}
    </p>
  );
}
