import {
  carriesEvents,
  type EdgeType,
  edgeTypes,
  edgeTypesBetween,
  type FlowDocument,
  type ValidationIssue,
  validateDocument,
} from "flowbraid";
import type { TFunction } from "i18next";
import { useEffect, useId, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { issueText } from "../graph/issues";
import { KindGlyph } from "../graph/kind-label";
import { Button } from "../ui/button";
import { ChipField } from "./chip-field";
import {
  type EdgeDraft,
  edgeDraft,
  edgeDraftErrors,
  edgeFieldWarnings,
  editedEdgeDocument,
  removedEvents,
} from "./edge-form";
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
import { savedId } from "./node-form";
import { RelationGlyph } from "./relation-glyph";

function warningLines(issues: readonly ValidationIssue[] | undefined, t: TFunction): string[] {
  return (issues ?? []).map((issue) => issueText(issue, t));
}

/**
 * The edge modal: the edge's ends, then its label, kind, id, description, events, tags,
 * and notes, snippets, links and metadata in sections that fold, as a draft like the node modal.
 * Typing never changes the document; saving applies the whole draft through `onSave` as one edit
 * and closes. The kinds offered are those the ends allow, and the edge's own when it already breaks
 * the pattern. Only message relationships carry events, so the events field hides for the other
 * kinds, and saving a message relationship as one of them removes its events.
 */
export function EdgeModal({
  doc,
  edgeId,
  onSave,
  onClose,
}: {
  doc: FlowDocument;
  edgeId: string;
  /** Records the save as one edit of the current document; `id` is the edge's id after it. */
  onSave: (edit: (current: FlowDocument) => FlowDocument, id: string) => void;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const base = useId();
  const ids = {
    label: `${base}-label`,
    kind: `${base}-kind`,
    id: `${base}-id`,
    idLabel: `${base}-id-label`,
    description: `${base}-description`,
    events: `${base}-events`,
    tags: `${base}-tags`,
  };
  const index = doc.edges.findIndex((each) => each.id === edgeId);
  const edge = doc.edges[index];
  const [draft, setDraft] = useState<EdgeDraft | undefined>(() =>
    edge ? edgeDraft(edge) : undefined,
  );
  // Notes, snippets, links and metadata fold; which of them are open stays with the modal.
  const folds = useFolds();
  // The draft as the form first showed it: once they differ, Escape and "Cancel" ask first.
  const [initial] = useState(() => JSON.stringify(draft));
  const dirty = JSON.stringify(draft) !== initial;
  // The id shows as text until "Change" turns it into an input, which then stays.
  const [idOpen, setIdOpen] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  // The field to focus once it is rendered: the id's input, the first field with an error, or a
  // list item that was just added or follows a removed one.
  const focus = useFocusRequest();

  // An edge that is gone cannot be edited; the dialog closes without showing.
  const missing = !edge || !draft;
  useEffect(() => {
    if (missing) onClose();
  }, [missing, onClose]);

  const idError = edge && draft ? edgeDraftErrors(doc, draft, edge.id).id : undefined;
  // Warnings come from the document as the draft would leave it. Validation reports no warnings
  // while there are structure errors, so an id with an error keeps its saved value there. Notes,
  // snippets, links and metadata have no warnings but errors of their own, so they keep theirs too.
  const warnings = useMemo(() => {
    if (!edge || !draft) return {};
    const checked = { ...draft, ...extrasDraft(edge), id: idError ? edge.id : draft.id };
    return edgeFieldWarnings(
      validateDocument(editedEdgeDocument(doc, edge, checked)).issues,
      index,
    );
  }, [doc, edge, draft, idError, index]);

  if (!edge || !draft) return null;

  const update = (changes: Partial<EdgeDraft>) =>
    setDraft((current) => (current ? { ...current, ...changes } : current));
  const from = doc.nodes.find((node) => node.id === edge.from);
  const to = doc.nodes.find((node) => node.id === edge.to);
  const allowed: readonly EdgeType[] = from && to ? edgeTypesBetween(from, to) : ["influence"];
  const kinds = edgeTypes.filter((kind) => allowed.includes(kind) || kind === edge.type);
  const removed = removedEvents(edge, draft);
  const kindLines = [
    ...warningLines(warnings.type, t),
    ...(removed > 0 ? [t("eventsRemoved", { count: removed })] : []),
  ];
  const shownIdError =
    submitted && idError ? t(idError === "empty" ? "idRequired" : "edgeIdTaken") : undefined;
  const describedBy = (...parts: (string | false | undefined)[]) =>
    parts.filter(Boolean).join(" ") || undefined;
  const extraIds = extrasIds(base);
  const extraErrors = extrasErrors(draft);

  return (
    <FormDialog
      title={t("editEdge")}
      submitLabel={t("save")}
      onClose={onClose}
      dirty={dirty}
      onSubmit={(close) => {
        setSubmitted(true);
        if (idError) {
          setIdOpen(true);
          focus(ids.id, true);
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
          (current) => {
            const now = current.edges.find((each) => each.id === edge.id);
            return now ? editedEdgeDocument(current, now, draft) : current;
          },
          savedId(draft, edge.id),
        );
        close();
      }}
    >
      <p className={styles.ends}>
        <span className={styles.end}>
          {from ? <KindGlyph kind={from.type} /> : null}
          {from?.name ?? edge.from}
        </span>
        {" → "}
        <span className={styles.end}>
          {to ? <KindGlyph kind={to.type} /> : null}
          {to?.name ?? edge.to}
        </span>
      </p>
      <div className={styles.field}>
        <label htmlFor={ids.label} className={styles.label}>
          {t("fieldLabel")}
        </label>
        <input
          id={ids.label}
          className={styles.input}
          value={draft.label}
          onChange={(event) => update({ label: event.target.value })}
        />
      </div>
      <div className={styles.field}>
        {kinds.length > 1 ? (
          <fieldset className={styles.field}>
            <legend className={[styles.label, styles.legend].join(" ")}>{t("fieldKind")}</legend>
            <div className={styles.segmented}>
              {kinds.map((kind) => (
                <label key={kind} className={styles.segment}>
                  <input
                    type="radio"
                    name={ids.kind}
                    value={kind}
                    checked={draft.type === kind}
                    onChange={() => update({ type: kind })}
                    aria-describedby={describedBy(kindLines.length > 0 && `${ids.kind}-problems`)}
                  />
                  <RelationGlyph kind={kind} />
                  {t(kind)}
                </label>
              ))}
            </div>
          </fieldset>
        ) : (
          <div className={styles.field}>
            <span className={styles.label}>{t("fieldKind")}</span>
            <span className={styles.static}>
              <RelationGlyph kind={draft.type} />
              {t(draft.type)}
            </span>
          </div>
        )}
        <FieldProblems id={`${ids.kind}-problems`} warnings={kindLines} />
      </div>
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
            aria-invalid={shownIdError ? true : undefined}
            aria-describedby={describedBy(`${ids.id}-hint`, shownIdError && `${ids.id}-problems`)}
          />
          <p id={`${ids.id}-hint`} className={styles.hint}>
            {t("idHint")}
          </p>
          <FieldProblems id={`${ids.id}-problems`} error={shownIdError} />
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
      {carriesEvents(draft.type) ? (
        <ChipField
          legend={t("events")}
          items={draft.events}
          onChange={(events) => update({ events })}
          addLabel={t("addEvent")}
          removeLabel={(event) => t("removeEvent", { event })}
          hint={t("eventsChipHint")}
          hintId={`${ids.events}-hint`}
          mono
          unique
        />
      ) : null}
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
