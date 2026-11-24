import { carriesEvents, type FlowEdge, type Link, type Metadata } from "flowbraid";
import { useTranslation } from "react-i18next";
import type { ElementRef } from "../graph/canvas-model";
import { ExtraGlyph } from "../graph/glyphs";
import { CodeBlock } from "../ui/code-block";
import styles from "./element-detail.module.css";
import type { FlowElement } from "./element-facts";
import { opensAsLink } from "./extras-form";
import panelStyles from "./panel.module.css";

/** Content identity plus occurrence: stable keys for lists whose values may repeat. */
export function keyed<T>(items: readonly T[]): { key: string; item: T }[] {
  const seen = new Map<string, number>();
  return items.map((item) => {
    const base = JSON.stringify(item);
    const occurrence = seen.get(base) ?? 0;
    seen.set(base, occurrence + 1);
    return { key: `${base}#${occurrence}`, item };
  });
}

/** Only web and mail links open; anything else is shown as text. */
function safeHref(url: string): string | undefined {
  return opensAsLink(url) ? url : undefined;
}

/**
 * A snippet's or a link's title as shown, or undefined for one without a visible character. Such
 * a title reads as none, as in the modals' folded rows: a snippet then shows its number and a link
 * its address.
 */
export function shownTitle(title: string | undefined): string | undefined {
  return title?.trim() ? title : undefined;
}

/** A metadata value: its text, or its list of texts; nothing for an empty one. */
export function MetadataValue({ value }: { value: Metadata[string] }) {
  if (typeof value === "string") return <>{value}</>;
  if (value.length === 0) return null;
  return (
    <ul>
      {keyed(value).map(({ key, item }) => (
        <li key={key}>{item}</li>
      ))}
    </ul>
  );
}

/** Additional recorded information, in reading order, without graph state or selection effects. */
export function ElementExtras({
  element,
  kind,
}: {
  element: FlowElement;
  kind: ElementRef["kind"];
}) {
  const { t } = useTranslation();
  const edge = kind === "edge" ? (element as FlowEdge) : undefined;

  return (
    <>
      {edge && carriesEvents(edge.type) ? (
        <section className={styles["element-section"]} aria-labelledby="element-events-title">
          <h3 id="element-events-title">{t("events")}</h3>
          {edge.events ? (
            <ul className={styles["element-events"]}>
              {[...new Set(edge.events)].map((event) => (
                <li key={event}>{event}</li>
              ))}
            </ul>
          ) : (
            <p className={panelStyles["panel-note"]}>{t("eventsUnspecified")}</p>
          )}
        </section>
      ) : null}

      <NotesSection notes={element.notes} />

      {element.snippets && element.snippets.length > 0 ? (
        <section className={styles["element-section"]} aria-labelledby="element-snippets-title">
          <h3 id="element-snippets-title">
            <ExtraGlyph kind="snippets" className={styles["section-glyph"]} />
            {t("snippetsTitle")}
          </h3>
          {keyed(element.snippets).map(({ key, item }, position) => (
            <figure className={styles.snippet} key={key}>
              <figcaption>
                <span>
                  {shownTitle(item.title) ?? t("untitledSnippet", { index: position + 1 })}
                </span>
                {item.language ? (
                  <span className={styles["snippet-language"]}>{item.language}</span>
                ) : null}
              </figcaption>
              <CodeBlock>{item.code}</CodeBlock>
            </figure>
          ))}
        </section>
      ) : null}

      <LinksSection links={element.links} />
      <TagsSection tags={element.tags} />
      <MetadataSection metadata={element.metadata} />
    </>
  );
}

/** The notes with their line breaks; nothing when there are none. The document has them too. */
export function NotesSection({ notes }: { notes: string | undefined }) {
  const { t } = useTranslation();
  if (!notes) return null;
  return (
    <section className={styles["element-section"]} aria-labelledby="element-notes-title">
      <h3 id="element-notes-title">
        <ExtraGlyph kind="notes" className={styles["section-glyph"]} />
        {t("notesTitle")}
      </h3>
      <p className={styles["element-notes"]}>{notes}</p>
    </section>
  );
}

/**
 * The links, each opening in a new tab with its address under a title, or named by its address
 * when it has no title; nothing when there are none. The document has them too.
 */
export function LinksSection({ links }: { links: readonly Link[] | undefined }) {
  const { t } = useTranslation();
  if (!links || links.length === 0) return null;
  return (
    <section className={styles["element-section"]} aria-labelledby="element-links-title">
      <h3 id="element-links-title">
        <ExtraGlyph kind="links" className={styles["section-glyph"]} />
        {t("linksTitle")}
      </h3>
      <ul className={styles["link-list"]}>
        {keyed(links).map(({ key, item }) => {
          const href = safeHref(item.url);
          const title = shownTitle(item.title);
          return (
            <li key={key}>
              {href ? (
                <a href={href} target="_blank" rel="noopener noreferrer">
                  {title ?? item.url}
                </a>
              ) : (
                <span>{title ?? item.url}</span>
              )}
              {title ? <span className={styles["link-url"]}>{item.url}</span> : null}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/** The tags, each once; nothing when there are none. */
export function TagsSection({ tags }: { tags: readonly string[] | undefined }) {
  const { t } = useTranslation();
  const unique = tags ? [...new Set(tags)] : [];
  if (unique.length === 0) return null;
  return (
    <section className={styles["element-section"]} aria-labelledby="element-tags-title">
      <h3 id="element-tags-title">{t("tagsTitle")}</h3>
      <p className={styles["tag-list"]}>
        {unique.map((tag) => (
          <span className="tag-chip" key={tag}>
            {tag}
          </span>
        ))}
      </p>
    </section>
  );
}

/** The metadata, each key as written beside its text or list; nothing when empty. */
export function MetadataSection({ metadata }: { metadata: Metadata | undefined }) {
  const { t } = useTranslation();
  const entries = metadata ? Object.entries(metadata) : [];
  if (entries.length === 0) return null;
  return (
    <section className={styles["element-section"]} aria-labelledby="element-metadata-title">
      <h3 id="element-metadata-title">{t("metadataTitle")}</h3>
      <dl className={styles["element-metadata"]}>
        {entries.map(([key, value]) => (
          <div key={key}>
            <dt>
              <code>{key}</code>
            </dt>
            <dd>
              <MetadataValue value={value} />
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
