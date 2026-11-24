import {
  type FlowDocument,
  type FlowGroup,
  type FlowNode,
  type GroupKind,
  groupCollections,
  groupsOf,
  isPaletteColor,
  joinsGroup,
  type PaletteColor,
  type ValidationIssue,
} from "flowbraid";
import { useTranslation } from "react-i18next";
import type { ElementRef } from "../graph/canvas-model";
import { ColorSwatch } from "../graph/color-swatch";
import { groupText } from "../graph/group-text";
import { issuesFor } from "../graph/issues";
import { paletteColorOf } from "../graph/palette";
import { Button } from "../ui/button";
import { IssuesSection } from "./element-detail";
import styles from "./element-detail.module.css";
import { MetadataSection, TagsSection } from "./element-extras";
import { NodeFacts } from "./element-facts";
import panelStyles from "./panel.module.css";

/** A boundary or a cluster as the panel shows it. */
export type FoundGroup = { kind: GroupKind; group: FlowGroup; index: number; color: PaletteColor };

/**
 * The group of `kind` with `id`, with its index in the document's array of its kind and the color
 * the canvas draws it with.
 */
export function findGroup(doc: FlowDocument, kind: GroupKind, id: string): FoundGroup | undefined {
  const groups = groupsOf(doc, kind);
  const index = groups.findIndex((candidate) => candidate.id === id);
  const group = groups[index];
  return group ? { kind, group, index, color: paletteColorOf(group.color, index) } : undefined;
}

/**
 * The group a node belongs to: an application's or a data store's boundary, or a channel's cluster.
 * A node that names a group of a kind it cannot join, against the format, belongs to none.
 */
export function groupOfNode(doc: FlowDocument, node: FlowNode): FoundGroup | undefined {
  const kind: GroupKind = joinsGroup("boundary", node.type) ? "boundary" : "cluster";
  const id = node[kind];
  return id === undefined ? undefined : findGroup(doc, kind, id);
}

/**
 * The nodes that belong to the group of `kind` with `id`, in document order: applications and data
 * stores in a boundary, channels in a cluster.
 */
export function groupMembers(doc: FlowDocument, kind: GroupKind, id: string): FlowNode[] {
  return doc.nodes.filter((node) => joinsGroup(kind, node.type) && node[kind] === id);
}

/**
 * Edit mode's buttons for the shown boundary or cluster at the right of the panel's head, where
 * the document's "Edit" is: edit, then delete, glyphs only like the other heads' buttons and
 * named by their accessible names and tooltips. They reach a cluster, and a boundary without
 * members, which have no name tab on the canvas to put tools beside.
 */
export function GroupActions({
  kind,
  onEdit,
  onDelete,
}: {
  kind: GroupKind;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const { t } = useTranslation();
  return (
    <div className={panelStyles["head-actions"]}>
      <Button
        variant="quiet"
        size="sm"
        className={panelStyles["head-action"]}
        aria-label={t(groupText[kind].edit)}
        aria-haspopup="dialog"
        title={t(groupText[kind].edit)}
        onClick={onEdit}
      >
        <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
          <path d="M10.9 2.6a1.5 1.5 0 0 1 2.1 2.1L5.6 12.1l-3 .9.9-3z" />
          <path d="M9.6 3.9l2.1 2.1" />
        </svg>
      </Button>
      <Button
        variant="quiet"
        size="sm"
        className={panelStyles["head-action"]}
        aria-label={t(groupText[kind].delete)}
        title={t(groupText[kind].delete)}
        onClick={onDelete}
      >
        <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
          <path d="M2.5 4.5h11" />
          <path d="M6 4.5V3h4v1.5" />
          <path d="m4 4.5.7 9h6.6l.7-9" />
          <path d="M6.75 7v4M9.25 7v4" />
        </svg>
      </Button>
    </div>
  );
}

/**
 * Top of the panel's body while a boundary or a cluster is selected, laid out like a node's: the
 * name, the color with its palette name when the document names one, how many members it has, the
 * id and the description.
 */
export function GroupHeader({
  doc,
  kind,
  group,
  color,
}: {
  doc: FlowDocument;
  kind: GroupKind;
  group: FlowGroup;
  color: PaletteColor;
}) {
  const { t } = useTranslation();
  const text = groupText[kind];
  return (
    <header className={styles["element-header"]}>
      <p className={panelStyles.eyebrow}>{t(text.eyebrow)}</p>
      <h2 id="element-title" tabIndex={-1}>
        {group.name}
      </h2>
      <p className={styles["element-facts"]}>
        <ColorSwatch color={color} />
        {isPaletteColor(group.color) ? <code>{group.color}</code> : null}
        <span>{t(text.members, { count: groupMembers(doc, kind, group.id).length })}</span>
      </p>
      <p className={styles["element-id"]}>
        <span>{t("identifier")}</span>
        <code>{group.id}</code>
      </p>
      {group.description ? (
        <p className={styles["element-description"]}>{group.description}</p>
      ) : null}
    </header>
  );
}

/**
 * Everything the document records about the boundary or the cluster after its header: validation
 * warnings, its members (each selects that node), tags and metadata.
 */
export function GroupBody({
  doc,
  kind,
  group,
  index,
  issues,
  onSelect,
}: {
  doc: FlowDocument;
  kind: GroupKind;
  group: FlowGroup;
  index: number;
  issues: readonly ValidationIssue[];
  onSelect: (target: ElementRef) => void;
}) {
  const { t } = useTranslation();
  const text = groupText[kind];
  const members = groupMembers(doc, kind, group.id);
  return (
    <div className={styles["element-body"]}>
      <IssuesSection issues={issuesFor(issues, groupCollections[kind], index)} />
      <section className={styles["element-section"]} aria-labelledby="element-members-title">
        <h3 id="element-members-title">{t(text.membersTitle)}</h3>
        {members.length === 0 ? (
          <p className={panelStyles["panel-note"]}>{t(text.noMembers)}</p>
        ) : (
          <ul className={styles["relation-list"]}>
            {members.map((node) => (
              <li key={node.id}>
                <button
                  type="button"
                  className={styles["relation-item"]}
                  onClick={() => onSelect({ kind: "node", id: node.id })}
                >
                  <span className={styles["relation-main"]}>
                    <span className={styles["relation-kind"]}>{node.name}</span>
                    <NodeFacts node={node} />
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
      <TagsSection tags={group.tags} />
      <MetadataSection metadata={group.metadata} />
    </div>
  );
}
