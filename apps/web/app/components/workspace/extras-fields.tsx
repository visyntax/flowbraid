import { type ReactNode, useState } from "react";
import { useTranslation } from "react-i18next";
import { ExtraGlyph, type ExtraKind } from "../graph/glyphs";
import { Button } from "../ui/button";
import styles from "./extras-fields.module.css";
import {
  type ExtrasDraft,
  type ExtrasErrors,
  type ExtrasFieldsDraft,
  extrasSummary,
  type LinkDraft,
  type MetadataError,
  newLinkDraft,
  newSnippetDraft,
  opensAsLink,
  type SnippetDraft,
} from "./extras-form";
import { FieldProblems } from "./form-dialog";
import fieldStyles from "./form-dialog.module.css";

/**
 * Notes, snippets, links and metadata in the node and edge modals, the same without snippets in
 * the document modal, and the metadata field the group modal shares. In those three modals each is
 * a section that folds: all folded when the modal opens, each row summing up what its section
 * holds, so the modal stays about as short as without them. The draft and the rules for saving are
 * in `extras-form.ts`.
 */

/** What each metadata error says. */
const metadataErrorText = {
  "not-json": "metadataNotJson",
  "not-object": "metadataNotObject",
  "not-text": "metadataNotText",
} as const satisfies Record<MetadataError, string>;

/** The ids of the fields, for labels and for moving focus. */
export function extrasIds(base: string) {
  return {
    notes: `${base}-notes`,
    addSnippet: `${base}-add-snippet`,
    addLink: `${base}-add-link`,
    metadata: `${base}-metadata`,
    snippet: (key: number, part: "title" | "language" | "code") => `${base}-snippet-${key}-${part}`,
    link: (key: number, part: "title" | "url") => `${base}-link-${key}-${part}`,
    fold: (section: ExtrasSection) => `${base}-fold-${section}`,
  };
}

/** The first field with an error, in the modal's order, for focus when saving is refused. */
export function firstExtrasError(
  errors: ExtrasErrors,
  ids: ReturnType<typeof extrasIds>,
): string | undefined {
  const code = errors.code?.[0];
  if (code !== undefined) return ids.snippet(code, "code");
  const url = errors.url?.[0];
  if (url !== undefined) return ids.link(url, "url");
  return errors.metadata ? ids.metadata : undefined;
}

/** The sections that fold. */
export type ExtrasSection = "notes" | "snippets" | "links" | "metadata";

/**
 * Which sections are open: none when the modal opens. The modal keeps them, so that refusing to
 * save can open the sections that hold errors.
 */
export function useFolds() {
  const [open, setOpen] = useState<ReadonlySet<ExtrasSection>>(() => new Set());
  return {
    open,
    toggle: (section: ExtrasSection) =>
      setOpen((current) => {
        const next = new Set(current);
        if (next.has(section)) next.delete(section);
        else next.add(section);
        return next;
      }),
    show: (sections: readonly ExtrasSection[]) =>
      setOpen((current) => new Set([...current, ...sections])),
  };
}
export type Folds = ReturnType<typeof useFolds>;

/** The sections that hold an error, opened when saving is refused so the error can take focus. */
export function sectionsWithErrors(errors: ExtrasErrors): ExtrasSection[] {
  const sections: ExtrasSection[] = [];
  if (errors.code?.length) sections.push("snippets");
  if (errors.url?.length) sections.push("links");
  if (errors.metadata) sections.push("metadata");
  return sections;
}

/**
 * A section that folds: a row with the section's name, which opens the section below it. Folded,
 * the row sums up what the section holds. The name is the toggle's accessible name and the summary
 * its description, so the fields inside can be labelled by the name.
 */
function Fold({
  id,
  open,
  onToggle,
  glyph,
  label,
  summary,
  children,
}: {
  id: string;
  open: boolean;
  onToggle: () => void;
  glyph?: ExtraKind;
  label: string;
  summary: string;
  children: ReactNode;
}) {
  return (
    <div className={styles.fold}>
      <button
        type="button"
        className={styles.toggle}
        aria-expanded={open}
        aria-controls={`${id}-panel`}
        aria-labelledby={`${id}-label`}
        aria-describedby={open ? undefined : `${id}-summary`}
        onClick={onToggle}
      >
        <svg
          viewBox="0 0 16 16"
          width="14"
          height="14"
          aria-hidden="true"
          className={styles.chevron}
        >
          <path d="m6 3.5 4.5 4.5L6 12.5" />
        </svg>
        {/* The same slot with or without a glyph, so the names line up. */}
        <span className={styles.glyph}>{glyph ? <ExtraGlyph kind={glyph} /> : null}</span>
        <span id={`${id}-label`} className={styles.label}>
          {label}
        </span>
        {open ? null : (
          <span id={`${id}-summary`} className={styles.summary}>
            {summary}
          </span>
        )}
      </button>
      <div id={`${id}-panel`} className={styles.panel} hidden={!open}>
        {children}
      </div>
    </div>
  );
}

function RemoveButton({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      className={styles.remove}
      aria-label={label}
      title={label}
      onClick={onClick}
    >
      <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
        <path d="M2.5 4.5h11" />
        <path d="M6 4.5V3h4v1.5" />
        <path d="m4 4.5.7 9h6.6l.7-9" />
        <path d="M6.75 7v4M9.25 7v4" />
      </svg>
    </button>
  );
}

function AddButton({ id, label, onClick }: { id: string; label: string; onClick: () => void }) {
  return (
    <Button id={id} variant="quiet" size="sm" className={styles.add} onClick={onClick}>
      <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true" className={styles.plus}>
        <path d="M8 3v10M3 8h10" />
      </svg>
      {label}
    </Button>
  );
}

/**
 * The JSON field for metadata, with what its values may be under it. With `labelledBy` the field is
 * named by that element, a folding section's row, and shows no label of its own.
 */
export function MetadataField({
  id,
  value,
  onChange,
  error,
  labelledBy,
}: {
  id: string;
  value: string;
  onChange: (value: string) => void;
  /** Shown once saving was tried. */
  error: MetadataError | undefined;
  labelledBy?: string;
}) {
  const { t } = useTranslation();
  const message = error ? t(metadataErrorText[error]) : undefined;
  return (
    <div className={fieldStyles.field}>
      {labelledBy ? null : (
        <label htmlFor={id} className={fieldStyles.label}>
          {t("metadataTitle")}
        </label>
      )}
      <textarea
        id={id}
        className={[fieldStyles.input, fieldStyles.mono, styles.textarea, styles.json].join(" ")}
        rows={6}
        spellCheck={false}
        aria-labelledby={labelledBy}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        aria-invalid={message ? true : undefined}
        aria-describedby={[`${id}-hint`, message && `${id}-problems`].filter(Boolean).join(" ")}
      />
      <p id={`${id}-hint`} className={fieldStyles.hint}>
        {t("metadataHint")}
      </p>
      <FieldProblems id={`${id}-problems`} error={message} />
    </div>
  );
}

/**
 * Notes, snippets, links and metadata, each a section that folds; a draft without snippets, the
 * document's, has no snippets section. Snippets and links are lists: an item is added at the end
 * and removed with its own button, and focus moves to the new item's title, or after a removal to
 * the next item's title or else the add button. Errors show once saving was tried; the modal then
 * opens the sections that hold them.
 */
export function ExtrasFields({
  base,
  draft,
  onChange,
  errors,
  focus,
  folds,
}: {
  base: string;
  draft: ExtrasFieldsDraft;
  onChange: (changes: Partial<ExtrasDraft>) => void;
  /** The errors to show, once saving was tried. */
  errors: ExtrasErrors | undefined;
  /** Moves focus to the element with this id once it is rendered. */
  focus: (id: string) => void;
  folds: Folds;
}) {
  const { t } = useTranslation();
  const ids = extrasIds(base);
  const snippets = draft.snippets;
  const setSnippet = (
    items: readonly SnippetDraft[],
    key: number,
    changes: Partial<SnippetDraft>,
  ) =>
    onChange({
      snippets: items.map((item) => (item.key === key ? { ...item, ...changes } : item)),
    });
  const setLink = (key: number, changes: Partial<LinkDraft>) =>
    onChange({
      links: draft.links.map((item) => (item.key === key ? { ...item, ...changes } : item)),
    });

  // What the folded rows say.
  const summary = extrasSummary(draft);
  const none = t("extrasNone");
  const snippetsSummary =
    summary.snippets.length === 0
      ? none
      : `${t("snippetCount", { count: summary.snippets.length })} · ${summary.snippets
          .map((title, index) => title ?? t("untitledSnippet", { index: index + 1 }))
          .join(", ")}`;
  const linkNames = summary.links.filter((name) => name !== undefined);
  const linksSummary =
    summary.links.length === 0
      ? none
      : [t("linkCount", { count: summary.links.length }), linkNames.join(", ")]
          .filter(Boolean)
          .join(" · ");
  let metadataSummary = none;
  if (summary.metadata && "error" in summary.metadata) {
    metadataSummary = t(metadataErrorText[summary.metadata.error]);
  } else if (summary.metadata) {
    metadataSummary = summary.metadata.keys.join(", ") || t("metadataNoKeys");
  }

  return (
    <div className={styles.folds}>
      <Fold
        id={ids.fold("notes")}
        open={folds.open.has("notes")}
        onToggle={() => folds.toggle("notes")}
        glyph="notes"
        label={t("notesTitle")}
        summary={summary.notes ?? none}
      >
        <textarea
          id={ids.notes}
          className={[fieldStyles.input, styles.textarea].join(" ")}
          rows={4}
          aria-labelledby={`${ids.fold("notes")}-label`}
          value={draft.notes}
          onChange={(event) => onChange({ notes: event.target.value })}
        />
      </Fold>

      {snippets ? (
        <Fold
          id={ids.fold("snippets")}
          open={folds.open.has("snippets")}
          onToggle={() => folds.toggle("snippets")}
          glyph="snippets"
          label={t("snippetsTitle")}
          summary={snippetsSummary}
        >
          {snippets.length > 0 ? (
            <div className={styles.items}>
              {snippets.map((item, index) => {
                const codeId = ids.snippet(item.key, "code");
                const codeError = errors?.code?.includes(item.key) ? t("codeRequired") : undefined;
                return (
                  <fieldset key={item.key} className={styles.item}>
                    <legend className="visually-hidden">
                      {t("untitledSnippet", { index: index + 1 })}
                    </legend>
                    <div className={styles["snippet-row"]}>
                      <input
                        id={ids.snippet(item.key, "title")}
                        className={fieldStyles.input}
                        aria-label={t("fieldTitle")}
                        placeholder={t("fieldTitle")}
                        value={item.title}
                        onChange={(event) =>
                          setSnippet(snippets, item.key, { title: event.target.value })
                        }
                      />
                      <input
                        id={ids.snippet(item.key, "language")}
                        className={[fieldStyles.input, fieldStyles.mono].join(" ")}
                        aria-label={t("fieldLanguage")}
                        placeholder={t("fieldLanguage")}
                        spellCheck={false}
                        value={item.language}
                        onChange={(event) =>
                          setSnippet(snippets, item.key, { language: event.target.value })
                        }
                      />
                      <RemoveButton
                        label={t("removeSnippet", { index: index + 1 })}
                        onClick={() => {
                          const next = snippets[index + 1];
                          onChange({
                            snippets: snippets.filter((each) => each.key !== item.key),
                          });
                          focus(next ? ids.snippet(next.key, "title") : ids.addSnippet);
                        }}
                      />
                    </div>
                    <textarea
                      id={codeId}
                      className={[
                        fieldStyles.input,
                        fieldStyles.mono,
                        styles.textarea,
                        styles.code,
                      ].join(" ")}
                      aria-label={t("fieldCode")}
                      placeholder={t("fieldCode")}
                      rows={6}
                      spellCheck={false}
                      value={item.code}
                      onChange={(event) =>
                        setSnippet(snippets, item.key, { code: event.target.value })
                      }
                      aria-invalid={codeError ? true : undefined}
                      aria-describedby={codeError ? `${codeId}-problems` : undefined}
                    />
                    <FieldProblems id={`${codeId}-problems`} error={codeError} />
                  </fieldset>
                );
              })}
            </div>
          ) : null}
          <AddButton
            id={ids.addSnippet}
            label={t("addSnippet")}
            onClick={() => {
              const item = newSnippetDraft(snippets);
              onChange({ snippets: [...snippets, item] });
              focus(ids.snippet(item.key, "title"));
            }}
          />
        </Fold>
      ) : null}

      <Fold
        id={ids.fold("links")}
        open={folds.open.has("links")}
        onToggle={() => folds.toggle("links")}
        glyph="links"
        label={t("linksTitle")}
        summary={linksSummary}
      >
        {draft.links.length > 0 ? (
          <div className={styles.items}>
            {draft.links.map((item, index) => {
              const urlId = ids.link(item.key, "url");
              const urlError = errors?.url?.includes(item.key) ? t("urlRequired") : undefined;
              const wontOpen = !urlError && item.url.trim() !== "" && !opensAsLink(item.url);
              return (
                <fieldset key={item.key} className={styles.item}>
                  <legend className="visually-hidden">{t("linkItem", { index: index + 1 })}</legend>
                  {/* The address under the title, as wide as the code: most addresses show whole. */}
                  <div className={styles["link-row"]}>
                    <input
                      id={ids.link(item.key, "title")}
                      className={[fieldStyles.input, styles["link-title"]].join(" ")}
                      aria-label={t("fieldTitle")}
                      placeholder={t("fieldTitle")}
                      value={item.title}
                      onChange={(event) => setLink(item.key, { title: event.target.value })}
                    />
                    <span className={styles["link-remove"]}>
                      <RemoveButton
                        label={t("removeLink", { index: index + 1 })}
                        onClick={() => {
                          const next = draft.links[index + 1];
                          onChange({ links: draft.links.filter((each) => each.key !== item.key) });
                          focus(next ? ids.link(next.key, "title") : ids.addLink);
                        }}
                      />
                    </span>
                    <input
                      id={urlId}
                      className={[fieldStyles.input, fieldStyles.mono, styles["link-url"]].join(
                        " ",
                      )}
                      aria-label={t("fieldUrl")}
                      placeholder={t("fieldUrl")}
                      spellCheck={false}
                      value={item.url}
                      onChange={(event) => setLink(item.key, { url: event.target.value })}
                      aria-invalid={urlError ? true : undefined}
                      aria-describedby={
                        urlError ? `${urlId}-problems` : wontOpen ? `${urlId}-hint` : undefined
                      }
                    />
                  </div>
                  {wontOpen ? (
                    <p id={`${urlId}-hint`} className={fieldStyles.hint}>
                      {t("linkWontOpen")}
                    </p>
                  ) : null}
                  <FieldProblems id={`${urlId}-problems`} error={urlError} />
                </fieldset>
              );
            })}
          </div>
        ) : null}
        <AddButton
          id={ids.addLink}
          label={t("addLink")}
          onClick={() => {
            const item = newLinkDraft(draft.links);
            onChange({ links: [...draft.links, item] });
            focus(ids.link(item.key, "title"));
          }}
        />
      </Fold>

      <Fold
        id={ids.fold("metadata")}
        open={folds.open.has("metadata")}
        onToggle={() => folds.toggle("metadata")}
        label={t("metadataTitle")}
        summary={metadataSummary}
      >
        <MetadataField
          id={ids.metadata}
          value={draft.metadata}
          onChange={(metadata) => onChange({ metadata })}
          error={errors?.metadata}
          labelledBy={`${ids.fold("metadata")}-label`}
        />
      </Fold>
    </div>
  );
}
