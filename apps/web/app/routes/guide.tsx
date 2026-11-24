import { documentStatuses, edgeTypes, nodeTypes } from "flowbraid";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { type MetaFunction, useLocation } from "react-router";
import { FlowLegend } from "../components/graph/flow-legend";
import { KindGlyph } from "../components/graph/kind-label";
import { exampleDocument, exampleFlow } from "../components/guide/example";
import { FlowExample } from "../components/guide/flow-example";
import { InformationLevels } from "../components/guide/information-levels";
import { Inline } from "../components/guide/inline";
import inlineStyles from "../components/guide/inline.module.css";
import { LinkButton } from "../components/ui/button";
import { CodeBlock } from "../components/ui/code-block";
import { FragmentLink } from "../components/ui/fragment-link";
import { specPath } from "../components/workspace/rules-copy";
import { guideContent } from "../i18n/guide";
import { alternateLinksFor, localeFromPathname, pathFor } from "../routing/manifest";
import column from "../styles/page-column.module.css";

import styles from "./guide.module.css";

/** Numbered sections, in page order. The ids are also the anchors of the contents list. */
const sections = [
  "nodes",
  "edges",
  "rules",
  "json",
  "planned",
  "validation",
  "canvas",
  "levels",
  "share",
  "ai",
] as const;
type SectionId = (typeof sections)[number];

/** The files the site serves for models, as section 10 lists them. */
const modelFiles = [
  { key: "spec", href: specPath },
  { key: "llms", href: "/llms.txt" },
] as const;

/** A share link in an iframe, its value cut short. */
const embedExample = `<iframe
  src="https://…/share#deflate=eJy9WltvG0eW…"
  title="Payment Settlement Flow"
  width="100%"
  height="600"
  style="border: 0"
></iframe>`;

/** A deflate link for a document file, with Python's standard library. */
const scriptExample = `import base64, json, zlib

with open("document.json", encoding="utf-8") as file:
    text = json.dumps(json.load(file), ensure_ascii=False)
packed = zlib.compress(text.encode("utf-8"))
print("#deflate=" + base64.urlsafe_b64encode(packed).decode())`;

export const meta: MetaFunction = ({ location }) => {
  const content = guideContent[localeFromPathname(location.pathname)];
  return [
    { title: `${content.pageTitle} — Flowbraid` },
    { name: "description", content: content.description },
  ];
};
export const links = () => alternateLinksFor("guide");

function sectionNumber(id: SectionId): string {
  return String(sections.indexOf(id) + 1).padStart(2, "0");
}

function Section({ id, title, children }: { id: SectionId; title: string; children: ReactNode }) {
  return (
    <section
      className={[styles["guide-section"], id === "nodes" && styles["guide-first-section"]]
        .filter(Boolean)
        .join(" ")}
      id={id}
      aria-labelledby={`${id}-title`}
      tabIndex={-1}
    >
      <p className={styles["guide-section-number"]} aria-hidden="true">
        {sectionNumber(id)}
      </p>
      <div>
        <h2 id={`${id}-title`}>{title}</h2>
        {children}
      </div>
    </section>
  );
}

/** Guide: the core syntax of a document and how to read and use the canvas. */
export default function Guide() {
  const { t } = useTranslation();
  const { pathname } = useLocation();
  const locale = localeFromPathname(pathname);
  const content = guideContent[locale];
  const { nodes, edges, rules, json, planned, validation, canvas, levels, share, ai } = content;

  return (
    <main id="main" className={[column.column, styles.guide].join(" ")} tabIndex={-1}>
      <header className={styles["guide-hero"]}>
        <h1>{content.heading}</h1>
        <p className={styles["guide-lead"]}>
          <Inline text={content.lead} />
        </p>
        <p className={styles["guide-intro"]}>
          <Inline text={content.intro} />
        </p>
      </header>

      <nav className={styles["guide-contents"]} aria-label={content.contents}>
        <ol>
          {sections.map((id) => (
            <li key={id}>
              <FragmentLink target={id}>
                <span className={styles["guide-number"]} aria-hidden="true">
                  {sectionNumber(id)}
                </span>
                {content[id].title}
              </FragmentLink>
            </li>
          ))}
        </ol>
      </nav>

      <FlowExample
        doc={exampleFlow}
        title={content.example.title}
        label={content.example.label}
        caption={content.example.caption}
      />

      <Section id="nodes" title={nodes.title}>
        <p className={styles["guide-section-intro"]}>
          <Inline text={nodes.intro} />
        </p>
        <div className={styles["guide-kinds"]}>
          {nodeTypes.map((type) => (
            <div key={type} className={styles["guide-kind"]}>
              <div className={`flow-node flow-node--${type}`}>
                <span className="node-kind">
                  <span className="kind-label">
                    <KindGlyph kind={type} />
                    {nodes.kinds[type].label}
                  </span>
                </span>
                <strong className="node-name">
                  <code className={[inlineStyles.code, styles["guide-kind-code"]].join(" ")}>
                    {type}
                  </code>
                </strong>
              </div>
              <p>
                <Inline text={nodes.kinds[type].text} />
              </p>
            </div>
          ))}
        </div>
        {nodes.notes.map((note) => (
          <p key={note} className={styles["guide-note"]}>
            <Inline text={note} />
          </p>
        ))}
      </Section>

      <Section id="edges" title={edges.title}>
        <p className={styles["guide-section-intro"]}>
          <Inline text={edges.intro} />
        </p>
        <section className={styles["table-wrap"]} aria-label={edges.tableLabel}>
          <table className={styles["guide-table"]}>
            <caption>{edges.caption}</caption>
            <thead>
              <tr>
                <th scope="col">{edges.columns.type}</th>
                <th scope="col">{edges.columns.direction}</th>
                <th scope="col">{edges.columns.meaning}</th>
                <th scope="col">{edges.columns.example}</th>
              </tr>
            </thead>
            <tbody>
              {edgeTypes.map((type) => (
                <tr key={type}>
                  <th scope="row">
                    <span className={styles["guide-edge"]}>
                      <span
                        className={
                          type === "influence"
                            ? "legend-line legend-line--influence"
                            : "legend-line"
                        }
                        aria-hidden="true"
                      />
                      <code className={inlineStyles.code}>{type}</code>
                    </span>
                  </th>
                  <td>{edges.rows[type].direction}</td>
                  <td>{edges.rows[type].meaning}</td>
                  <td>{edges.rows[type].example}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
        <aside className={styles["guide-callout"]} aria-labelledby="influence-title">
          <h3 className={styles["guide-subheading"]} id="influence-title">
            {edges.influence.title}
          </h3>
          <p>{edges.influence.body}</p>
          <p
            className={styles["guide-influence"]}
            role="img"
            aria-label={edges.influence.figureLabel}
          >
            <span>{edges.influence.from}</span>
            <span className={styles["guide-influence-arrow"]}>··· influence →</span>
            <span>{edges.influence.to}</span>
          </p>
          <p>
            <Inline text={edges.influence.rule} />
          </p>
        </aside>
      </Section>

      <Section id="rules" title={rules.title}>
        <p className={styles["guide-section-intro"]}>
          <Inline text={rules.intro} />
        </p>
        <div className={styles["guide-rules"]}>
          {rules.items.map((rule) => (
            <article key={rule.title} className={styles["guide-rule"]}>
              <h3 className={styles["guide-subheading"]}>{rule.title}</h3>
              <p>
                <Inline text={rule.text} />
              </p>
            </article>
          ))}
        </div>
      </Section>

      <Section id="json" title={json.title}>
        <p className={styles["guide-section-intro"]}>
          <Inline text={json.intro} />
        </p>
        <div className={styles["guide-code-heading"]} aria-hidden="true">
          <span>{json.label}</span>
          <span>JSON · v1</span>
        </div>
        <CodeBlock className={styles["guide-code"]}>
          {JSON.stringify(exampleDocument(json.documentName), null, 2)}
        </CodeBlock>
        <dl className={styles["guide-fields"]}>
          {json.fields.map((field) => (
            <div key={field.term}>
              <dt>{field.term}</dt>
              <dd>
                <Inline text={field.text} />
              </dd>
            </div>
          ))}
        </dl>
      </Section>

      <Section id="planned" title={planned.title}>
        <p className={styles["guide-section-intro"]}>
          <Inline text={planned.intro} />
        </p>
        <dl className={styles["guide-fields"]}>
          {documentStatuses.map((status) => (
            <div key={status}>
              <dt>{status}</dt>
              <dd>
                <Inline text={planned.statuses[status]} />
              </dd>
            </div>
          ))}
        </dl>
        <ol className={`${styles["guide-steps"]} ${styles["guide-steps-after-fields"]}`}>
          {planned.steps.map((step) => (
            <li key={step.title}>
              <strong>{step.title}</strong>
              <span>
                <Inline text={step.text} />
              </span>
            </li>
          ))}
        </ol>
        <p className={styles["guide-note"]}>
          <Inline text={planned.note} />
        </p>
      </Section>

      <Section id="validation" title={validation.title}>
        <p className={styles["guide-section-intro"]}>
          <Inline text={validation.intro} />
        </p>
        <ol className={styles["guide-steps"]}>
          {validation.steps.map((step) => (
            <li key={step.title}>
              <strong>{step.title}</strong>
              <span>
                <Inline text={step.text} />
              </span>
            </li>
          ))}
        </ol>
        <div className={styles["guide-closing"]}>
          {validation.closing.map((paragraph) => (
            <p key={paragraph}>
              <Inline text={paragraph} />
            </p>
          ))}
        </div>
      </Section>

      <Section id="canvas" title={canvas.title}>
        <p className={styles["guide-section-intro"]}>
          <Inline text={canvas.intro} />
        </p>
        <h3 className={styles["guide-subheading"]}>{canvas.controlsTitle}</h3>
        <ul className={styles["guide-list"]}>
          <li>{t("graphHelp")}</li>
          <li>{t("graphKeyboardHelp")}</li>
          <li>{canvas.documents}</li>
          <li>
            <Inline text={canvas.modes} />
          </li>
          <li>
            <Inline text={canvas.editing} />
          </li>
          <li>{canvas.relationships}</li>
          <li>{canvas.boundaries}</li>
          <li>{canvas.clusters}</li>
          <li>{canvas.documentPanel}</li>
          <li>{canvas.comparison}</li>
          <li>{canvas.size}</li>
        </ul>
        <FlowLegend />
      </Section>

      <Section id="levels" title={levels.title}>
        <p className={styles["guide-section-intro"]}>
          <Inline text={levels.intro} />
        </p>
        <InformationLevels content={levels} />
      </Section>

      <Section id="share" title={share.title}>
        <p className={styles["guide-section-intro"]}>
          <Inline text={share.intro} />
        </p>
        <ol className={styles["guide-steps"]}>
          {share.steps.map((step) => (
            <li key={step.title}>
              <strong>{step.title}</strong>
              <span>
                <Inline text={step.text} />
              </span>
            </li>
          ))}
        </ol>
        <div
          className={`${styles["guide-code-heading"]} ${styles["guide-code-example"]}`}
          aria-hidden="true"
        >
          <span>{share.embedLabel}</span>
          <span>HTML</span>
        </div>
        <CodeBlock className={styles["guide-code"]}>{embedExample}</CodeBlock>
        <div
          className={`${styles["guide-code-heading"]} ${styles["guide-code-example"]}`}
          aria-hidden="true"
        >
          <span>{share.scriptLabel}</span>
          <span>Python</span>
        </div>
        <CodeBlock className={styles["guide-code"]}>{scriptExample}</CodeBlock>
        <p className={styles["guide-note"]}>
          <Inline text={share.note} />
        </p>
      </Section>

      <Section id="ai" title={ai.title}>
        <p className={styles["guide-section-intro"]}>
          <Inline text={ai.intro} />
        </p>
        {/* Static files, not app pages: plain links load them as they are. */}
        <dl className={`${styles["guide-fields"]} ${styles["guide-files"]}`}>
          {modelFiles.map(({ key, href }) => (
            <div key={key}>
              <dt>
                <a href={href}>{href.slice(1)}</a>
              </dt>
              <dd>{ai.files[key]}</dd>
            </div>
          ))}
        </dl>
        <ol className={`${styles["guide-steps"]} ${styles["guide-steps-after-fields"]}`}>
          {ai.steps.map((step) => (
            <li key={step.title}>
              <strong>{step.title}</strong>
              <span>
                <Inline text={step.text} />
              </span>
            </li>
          ))}
        </ol>
        <p className={styles["guide-note"]}>
          <Inline text={ai.note} />
        </p>
        <div className={styles["guide-end"]}>
          <LinkButton to={pathFor("workspace", locale)}>{t("openWorkspace")}</LinkButton>
        </div>
      </Section>
    </main>
  );
}
