import {
  type FlowDocument,
  type GroupKind,
  groupsOf,
  isChannelType,
  joinsGroup,
  type NodeType,
  recommendedChannelPlatforms,
  recommendedStorePlatforms,
  suggestNodeId,
  type ValidationIssue,
  validateDocument,
} from "flowbraid";
import type { TFunction } from "i18next";
import { useEffect, useId, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { groupText } from "../graph/group-text";
import { issueText } from "../graph/issues";
import { KindGlyph, KindLabel } from "../graph/kind-label";
import { Button } from "../ui/button";
import { ChipField } from "./chip-field";
import {
  ExtrasFields,
  extrasIds,
  firstExtrasError,
  sectionsWithErrors,
  useFolds,
} from "./extras-fields";
import { extrasDraft, extrasErrors } from "./extras-form";
import { FieldProblems, FormDialog, useFocusRequest } from "./form-dialog";
import styles from "./form-dialog.module.css";
import {
  createdDocument,
  draftErrors,
  editedDocument,
  fieldWarnings,
  type GroupChoice,
  type NodeDraft,
  type NodeField,
  newNodeDraft,
  nodeDraft,
  savedId,
} from "./node-form";

/** The node to edit, or the kind and canvas position of a node to add. */
export type NodeModalTarget =
  | { kind: "edit"; id: string }
  | { kind: "create"; type: NodeType; position: { x: number; y: number } };

const addKeys = {
  app: "addApp",
  topic: "addTopic",
  queue: "addQueue",
  store: "addStore",
} as const satisfies Record<NodeType, string>;

/** A group choice as the select's value: "none", "new", or "id:" before the group's id. */
function choiceValue(choice: GroupChoice): string {
  return choice.kind === "id" ? `id:${choice.id}` : choice.kind;
}

function choiceOf(value: string): GroupChoice {
  if (value === "none") return { kind: "none" };
  if (value === "new") return { kind: "new", name: "" };
  return { kind: "id", id: value.slice("id:".length) };
}

function warningLines(issues: readonly ValidationIssue[] | undefined, t: TFunction): string[] {
  return (issues ?? []).map((issue) => issueText(issue, t));
}

/**
 * The node modal: the fields of a node, or of a node to add, as a draft: the core ones, then notes,
 * snippets, links and metadata in sections that fold. Typing never changes the document; saving
 * applies the whole draft through `onSave` as one edit and closes. Errors that would make the
 * document invalid keep it from saving and show once saving was tried; warnings follow the draft
 * as it changes and never block. A new node's id follows its name until the id is edited. An
 * application or a data store chooses its boundary among the document's, or names a new one that
 * saving creates, and a channel its cluster the same way. A node does not belong to a group of a
 * kind it cannot join, so only one that names such a group shows that choice, to leave it.
 */
export function NodeModal({
  doc,
  target,
  onSave,
  onClose,
}: {
  doc: FlowDocument;
  target: NodeModalTarget;
  /** Records the save as one edit of the current document; `id` is the node's id after it. */
  onSave: (edit: (current: FlowDocument) => FlowDocument, id: string) => void;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const base = useId();
  const ids = {
    name: `${base}-name`,
    platform: `${base}-platform`,
    platforms: `${base}-platforms`,
    boundary: `${base}-boundary`,
    newBoundary: `${base}-new-boundary`,
    cluster: `${base}-cluster`,
    newCluster: `${base}-new-cluster`,
    id: `${base}-id`,
    idLabel: `${base}-id-label`,
    description: `${base}-description`,
    tags: `${base}-tags`,
  };
  const node = target.kind === "edit" ? doc.nodes.find((each) => each.id === target.id) : undefined;
  const type: NodeType = node?.type ?? (target.kind === "create" ? target.type : "app");
  const [draft, setDraft] = useState<NodeDraft>(() =>
    node ? nodeDraft(node) : newNodeDraft(type, suggestNodeId(doc, "", type)),
  );
  // Notes, snippets, links and metadata fold; which of them are open stays with the modal.
  const folds = useFolds();
  // The draft as the form first showed it: once they differ, Escape and "Cancel" ask first.
  const [initial] = useState(() => JSON.stringify(draft));
  const dirty = JSON.stringify(draft) !== initial;
  const [idFollowsName, setIdFollowsName] = useState(!node);
  // The id shows as text until "Change" turns it into an input, which then stays.
  const [idOpen, setIdOpen] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  // The field to focus once it is rendered: the first one with an error, the id's new input, or
  // a list item that was just added or follows a removed one.
  const focus = useFocusRequest();

  // A node that is gone cannot be edited; the dialog closes without showing.
  const missing = target.kind === "edit" && !node;
  useEffect(() => {
    if (missing) onClose();
  }, [missing, onClose]);

  const errors = draftErrors(doc, draft, node?.id);
  // Warnings come from the document as the draft would leave it. Validation reports no warnings
  // while there are structure errors, so a field with an error keeps its saved value there. Notes,
  // snippets, links and metadata have no warnings but errors of their own, so they keep theirs too.
  const warnings = useMemo(() => {
    if (!node) return {};
    const checked = {
      ...draft,
      ...extrasDraft(node),
      name: errors.name ? node.name : draft.name,
      id: errors.id ? node.id : draft.id,
      boundary: errors.boundary ? nodeDraft(node).boundary : draft.boundary,
      cluster: errors.cluster ? nodeDraft(node).cluster : draft.cluster,
    };
    return fieldWarnings(
      validateDocument(editedDocument(doc, node, checked)).issues,
      doc.nodes.indexOf(node),
    );
  }, [doc, node, draft, errors.name, errors.id, errors.boundary, errors.cluster]);
  const lines = (field: NodeField) => warningLines(warnings[field], t);

  if (missing) return null;

  const update = (changes: Partial<NodeDraft>) =>
    setDraft((current) => ({ ...current, ...changes }));
  const setName = (name: string) =>
    setDraft((current) => ({
      ...current,
      name,
      ...(idFollowsName ? { id: suggestNodeId(doc, name, current.type) } : {}),
    }));

  const nameError = submitted && errors.name ? t("nameRequired") : undefined;
  const idError =
    submitted && errors.id ? t(errors.id === "empty" ? "idRequired" : "idTaken") : undefined;
  const edgeCount = node
    ? doc.edges.filter((edge) => edge.from === node.id || edge.to === node.id).length
    : 0;
  const channel = isChannelType(type);
  // The format recommends platforms for channels and data stores; applications name theirs freely.
  const platforms = channel
    ? recommendedChannelPlatforms
    : type === "store"
      ? recommendedStorePlatforms
      : undefined;
  const groupField = (kind: GroupKind, fieldIds: { select: string; name: string }) => (
    <GroupField
      kind={kind}
      doc={doc}
      joins={joinsGroup(kind, type)}
      named={node?.[kind]}
      choice={draft[kind]}
      onChange={(choice) => update({ [kind]: choice })}
      ids={fieldIds}
      nameError={submitted && errors[kind] ? t(groupText[kind].nameRequired) : undefined}
      warnings={lines(kind)}
    />
  );
  const describedBy = (...parts: (string | false | undefined)[]) =>
    parts.filter(Boolean).join(" ") || undefined;

  const extraIds = extrasIds(base);
  const extraErrors = extrasErrors(draft);

  return (
    <FormDialog
      title={node ? t("editNode") : t(addKeys[type])}
      submitLabel={node ? t("save") : t("add")}
      onClose={onClose}
      dirty={dirty}
      onSubmit={(close) => {
        setSubmitted(true);
        if (errors.name || errors.boundary || errors.cluster || errors.id) {
          if (errors.id) setIdOpen(true);
          focus(
            errors.name
              ? ids.name
              : errors.boundary
                ? ids.newBoundary
                : errors.cluster
                  ? ids.newCluster
                  : ids.id,
            true,
          );
          return;
        }
        // An error in a folded section opens it, so that the error can take focus.
        const extraError = firstExtrasError(extraErrors, extraIds);
        if (extraError) {
          folds.show(sectionsWithErrors(extraErrors));
          focus(extraError, true);
          return;
        }
        onSave(
          node
            ? (current) => {
                const now = current.nodes.find((each) => each.id === node.id);
                return now ? editedDocument(current, now, draft) : current;
              }
            : (current) =>
                createdDocument(
                  current,
                  draft,
                  target.kind === "create" ? target.position : { x: 0, y: 0 },
                ),
          savedId(draft, node?.id),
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
          onChange={(event) => setName(event.target.value)}
          aria-invalid={nameError ? true : undefined}
          aria-describedby={describedBy(nameError && `${ids.name}-problems`)}
        />
        <FieldProblems id={`${ids.name}-problems`} error={nameError} />
      </div>
      <div className={styles.row}>
        {channel ? (
          <fieldset className={styles.field}>
            <legend className={[styles.label, styles.legend].join(" ")}>{t("fieldKind")}</legend>
            <div className={styles.segmented}>
              {(["topic", "queue"] as const).map((kind) => (
                <label key={kind} className={styles.segment}>
                  <input
                    type="radio"
                    name={`${base}-kind`}
                    value={kind}
                    checked={draft.type === kind}
                    onChange={() => update({ type: kind })}
                  />
                  <KindGlyph kind={kind} />
                  {t(kind)}
                </label>
              ))}
            </div>
          </fieldset>
        ) : (
          <div className={styles.field}>
            <span className={styles.label}>{t("fieldKind")}</span>
            <span className={styles.static}>
              <KindLabel kind={type} />
            </span>
          </div>
        )}
        <div className={styles.field}>
          <label htmlFor={ids.platform} className={styles.label}>
            {t("fieldPlatform")}
          </label>
          <input
            id={ids.platform}
            className={[styles.input, styles.mono].join(" ")}
            value={draft.platform}
            list={platforms ? ids.platforms : undefined}
            onChange={(event) => update({ platform: event.target.value })}
          />
          {platforms ? (
            <datalist id={ids.platforms}>
              {platforms.map((platform) => (
                <option key={platform} value={platform} />
              ))}
            </datalist>
          ) : null}
        </div>
      </div>
      <label className={styles.check}>
        <input
          type="checkbox"
          checked={draft.external}
          onChange={(event) => update({ external: event.target.checked })}
        />
        <span className={styles["check-text"]}>
          <span>{t("external")}</span>
          <span className={styles.hint}>{t("externalHint")}</span>
        </span>
      </label>
      {groupField("boundary", { select: ids.boundary, name: ids.newBoundary })}
      {groupField("cluster", { select: ids.cluster, name: ids.newCluster })}
      {idOpen ? (
        <div className={styles.field}>
          <label htmlFor={ids.id} className={styles.label}>
            {t("identifier")}
          </label>
          <input
            id={ids.id}
            className={[styles.input, styles.mono].join(" ")}
            value={draft.id}
            onChange={(event) => {
              setIdFollowsName(false);
              update({ id: event.target.value });
            }}
            aria-invalid={idError ? true : undefined}
            aria-describedby={describedBy(`${ids.id}-hint`, idError && `${ids.id}-problems`)}
          />
          <p id={`${ids.id}-hint`} className={styles.hint}>
            {t("idHint")}
            {edgeCount > 0 ? ` ${t("idEdgesNote", { count: edgeCount })}` : ""}
          </p>
          <FieldProblems id={`${ids.id}-problems`} error={idError} warnings={lines("id")} />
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
      <ExtrasFields
        base={base}
        draft={draft}
        onChange={update}
        errors={submitted ? extraErrors : undefined}
        focus={focus}
        folds={folds}
      />
    </FormDialog>
  );
}

/**
 * The group of `kind` a node belongs to: a select of none, the document's groups of the kind in
 * their order and a new one, whose name field follows the select once chosen. A node that does not
 * join groups of the kind sees the field only while the document has it name one, and can only
 * keep that group or leave it.
 */
function GroupField({
  kind,
  doc,
  joins,
  named,
  choice,
  onChange,
  ids,
  nameError,
  warnings,
}: {
  kind: GroupKind;
  doc: FlowDocument;
  /** Whether the node's type belongs to groups of the kind. */
  joins: boolean;
  /** The group of the kind the document has the node name, if any. */
  named: string | undefined;
  choice: GroupChoice;
  onChange: (choice: GroupChoice) => void;
  ids: { select: string; name: string };
  nameError: string | undefined;
  warnings: readonly string[];
}) {
  const { t } = useTranslation();
  if (!joins && named === undefined) return null;
  const text = groupText[kind];
  const groups = groupsOf(doc, kind).filter((group) => joins || group.id === named);
  const describedBy = (...parts: (string | false | undefined)[]) =>
    parts.filter(Boolean).join(" ") || undefined;
  return (
    <>
      <div className={styles.field}>
        <label htmlFor={ids.select} className={styles.label}>
          {t(text.label)}
        </label>
        <select
          id={ids.select}
          className={styles.select}
          value={choiceValue(choice)}
          onChange={(event) => onChange(choiceOf(event.target.value))}
          aria-describedby={describedBy(warnings.length > 0 && `${ids.select}-problems`)}
        >
          <option value="none">{t(text.none)}</option>
          {groups.map((group) => (
            <option key={group.id} value={`id:${group.id}`}>
              {group.name}
            </option>
          ))}
          {joins ? <option value="new">{t(text.newOption)}</option> : null}
        </select>
        <FieldProblems id={`${ids.select}-problems`} warnings={warnings} />
      </div>
      {choice.kind === "new" ? (
        <div className={styles.field}>
          <label htmlFor={ids.name} className={styles.label}>
            {t(text.newName)}
          </label>
          <input
            id={ids.name}
            className={styles.input}
            value={choice.name}
            onChange={(event) => onChange({ kind: "new", name: event.target.value })}
            aria-invalid={nameError ? true : undefined}
            aria-describedby={describedBy(`${ids.name}-hint`, nameError && `${ids.name}-problems`)}
          />
          <p id={`${ids.name}-hint`} className={styles.hint}>
            {t(text.newHint)}
          </p>
          <FieldProblems id={`${ids.name}-problems`} error={nameError} />
        </div>
      ) : null}
    </>
  );
}
