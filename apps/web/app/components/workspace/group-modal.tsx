import {
  type FlowDocument,
  groupsOf,
  isPaletteColor,
  paletteColors,
  type ValidationIssue,
  validateDocument,
} from "flowbraid";
import type { TFunction } from "i18next";
import { useEffect, useId, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import type { GroupRef } from "../graph/canvas-model";
import { ColorSwatch } from "../graph/color-swatch";
import { groupText } from "../graph/group-text";
import { issueText } from "../graph/issues";
import { paletteColorOf } from "../graph/palette";
import { Button } from "../ui/button";
import { ChipField } from "./chip-field";
import { MetadataField } from "./extras-fields";
import { FieldProblems, FormDialog, useFocusRequest } from "./form-dialog";
import styles from "./form-dialog.module.css";
import {
  editedGroupDocument,
  type GroupDraft,
  groupDraft,
  groupDraftErrors,
  groupFieldWarnings,
} from "./group-form";
import { savedId } from "./node-form";

function warningLines(issues: readonly ValidationIssue[] | undefined, t: TFunction): string[] {
  return (issues ?? []).map((issue) => issueText(issue, t));
}

/**
 * The group modal: a boundary's or a cluster's name, color, id, description, tags and metadata, as
 * a draft like the node modal. Typing never changes the document; saving applies the whole draft
 * through `onSave` as one edit and closes. The color is one of the palette's; a group without one
 * shows the color the canvas draws it with, which saving leaves unwritten unless another is
 * chosen, and a color outside the palette stays a choice until another is chosen. A new id is
 * followed by the nodes that name the group. The fields are few, so the metadata does not fold.
 */
export function GroupModal({
  doc,
  target,
  onSave,
  onClose,
}: {
  doc: FlowDocument;
  target: GroupRef;
  /** Records the save as one edit of the current document; `id` is the group's id after it. */
  onSave: (edit: (current: FlowDocument) => FlowDocument, id: string) => void;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const base = useId();
  const ids = {
    name: `${base}-name`,
    color: `${base}-color`,
    id: `${base}-id`,
    idLabel: `${base}-id-label`,
    description: `${base}-description`,
    tags: `${base}-tags`,
    metadata: `${base}-metadata`,
  };
  const { kind } = target;
  const text = groupText[kind];
  const groups = groupsOf(doc, kind);
  const index = groups.findIndex((each) => each.id === target.id);
  const group = groups[index];
  const [draft, setDraft] = useState<GroupDraft | undefined>(() =>
    group ? groupDraft(group) : undefined,
  );
  // The draft as the form first showed it: once they differ, Escape and "Cancel" ask first.
  const [initial] = useState(() => JSON.stringify(draft));
  const dirty = JSON.stringify(draft) !== initial;
  // The id shows as text until "Change" turns it into an input, which then stays.
  const [idOpen, setIdOpen] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  // The field to focus once it is rendered: the id's input or the first field with an error.
  const focus = useFocusRequest();

  // A group that is gone cannot be edited; the dialog closes without showing.
  const missing = !group || !draft;
  useEffect(() => {
    if (missing) onClose();
  }, [missing, onClose]);

  const errors = group && draft ? groupDraftErrors(doc, kind, draft, group.id) : {};
  // Warnings come from the document as the draft would leave it. Validation reports no warnings
  // while there are structure errors, so a field with an error keeps its saved value there.
  const warnings = useMemo(() => {
    if (!group || !draft) return {};
    const saved = groupDraft(group);
    const checked = {
      ...draft,
      name: errors.name ? saved.name : draft.name,
      id: errors.id ? saved.id : draft.id,
      metadata: errors.metadata ? saved.metadata : draft.metadata,
    };
    return groupFieldWarnings(
      validateDocument(editedGroupDocument(doc, kind, group, checked)).issues,
      kind,
      index,
    );
  }, [doc, kind, group, draft, errors.name, errors.id, errors.metadata, index]);

  if (!group || !draft) return null;

  const update = (changes: Partial<GroupDraft>) =>
    setDraft((current) => (current ? { ...current, ...changes } : current));
  // The color the canvas draws the group with: the draft's palette color, or else the color for
  // its place. A color outside the palette is its own choice, before the palette's.
  const unknownColor =
    group.color !== undefined && !isPaletteColor(group.color) ? group.color : undefined;
  const checkedColor =
    draft.color === unknownColor ? unknownColor : paletteColorOf(draft.color, index);
  const colorLines = warningLines(warnings.color, t);
  const nameError = submitted && errors.name ? t("nameRequired") : undefined;
  const idError =
    submitted && errors.id ? t(errors.id === "empty" ? "idRequired" : text.idTaken) : undefined;
  const nodeCount = doc.nodes.filter((node) => node[kind] === group.id).length;
  const describedBy = (...parts: (string | false | undefined)[]) =>
    parts.filter(Boolean).join(" ") || undefined;

  return (
    <FormDialog
      title={t(text.edit)}
      submitLabel={t("save")}
      onClose={onClose}
      dirty={dirty}
      onSubmit={(close) => {
        setSubmitted(true);
        if (errors.name || errors.id || errors.metadata) {
          if (errors.id) setIdOpen(true);
          focus(errors.name ? ids.name : errors.id ? ids.id : ids.metadata, true);
          return;
        }
        onSave(
          (current) => {
            const now = groupsOf(current, kind).find((each) => each.id === group.id);
            return now ? editedGroupDocument(current, kind, now, draft) : current;
          },
          savedId(draft, group.id),
        );
        close();
      }}
    >
      <div className={styles.field}>
        <label htmlFor={ids.name} className={styles.label}>
          {t("fieldName")}
        </label>
        <input
          id={ids.name}
          className={styles.input}
          value={draft.name}
          onChange={(event) => update({ name: event.target.value })}
          aria-invalid={nameError ? true : undefined}
          aria-describedby={describedBy(nameError && `${ids.name}-problems`)}
        />
        <FieldProblems id={`${ids.name}-problems`} error={nameError} />
      </div>
      <fieldset className={styles.field}>
        <legend className={[styles.label, styles.legend].join(" ")}>{t("fieldColor")}</legend>
        <div className={[styles.segmented, styles.colors].join(" ")}>
          {unknownColor !== undefined ? (
            <label className={styles.segment}>
              <input
                type="radio"
                name={ids.color}
                value={unknownColor}
                checked={checkedColor === unknownColor}
                onChange={() => update({ color: unknownColor })}
                aria-describedby={describedBy(colorLines.length > 0 && `${ids.color}-problems`)}
              />
              <span className={styles["swatch-unknown"]} aria-hidden="true" />
              {t("unknownColorOption", { color: unknownColor })}
            </label>
          ) : null}
          {paletteColors.map((color) => (
            <label key={color} className={styles.segment}>
              <input
                type="radio"
                name={ids.color}
                value={color}
                checked={checkedColor === color}
                onChange={() => update({ color })}
                aria-describedby={describedBy(colorLines.length > 0 && `${ids.color}-problems`)}
              />
              <ColorSwatch color={color} />
              {color}
            </label>
          ))}
        </div>
        <FieldProblems id={`${ids.color}-problems`} warnings={colorLines} />
      </fieldset>
      {idOpen ? (
        <div className={styles.field}>
          <label htmlFor={ids.id} className={styles.label}>
            {t("identifier")}
          </label>
          <input
            id={ids.id}
            className={[styles.input, styles.mono].join(" ")}
            value={draft.id}
            onChange={(event) => update({ id: event.target.value })}
            aria-invalid={idError ? true : undefined}
            aria-describedby={describedBy(`${ids.id}-hint`, idError && `${ids.id}-problems`)}
          />
          <p id={`${ids.id}-hint`} className={styles.hint}>
            {t("idHint")}
            {nodeCount > 0 ? ` ${t(text.idNodesNote, { count: nodeCount })}` : ""}
          </p>
          <FieldProblems id={`${ids.id}-problems`} error={idError} />
        </div>
      ) : (
        <div className={styles.field}>
          <span id={ids.idLabel} className={styles.label}>
            {t("identifier")}
          </span>
          <div className={styles["value-row"]}>
            <code className={styles.value}>{draft.id}</code>
            <Button
              variant="quiet"
              size="sm"
              aria-describedby={ids.idLabel}
              onClick={() => {
                setIdOpen(true);
                focus(ids.id);
              }}
            >
              {t("changeId")}
            </Button>
          </div>
        </div>
      )}
      <div className={styles.field}>
        <label htmlFor={ids.description} className={styles.label}>
          {t("fieldDescription")}
        </label>
        <input
          id={ids.description}
          className={styles.input}
          value={draft.description}
          onChange={(event) => update({ description: event.target.value })}
        />
      </div>
      <ChipField
        legend={t("fieldTags")}
        items={draft.tags}
        onChange={(tags) => update({ tags })}
        addLabel={t("addTag")}
        removeLabel={(tag) => t("removeTag", { tag })}
        hint={t("tagsChipHint")}
        hintId={`${ids.tags}-hint`}
      />
      <MetadataField
        id={ids.metadata}
        value={draft.metadata}
        onChange={(metadata) => update({ metadata })}
        error={submitted ? errors.metadata : undefined}
      />
    </FormDialog>
  );
}
