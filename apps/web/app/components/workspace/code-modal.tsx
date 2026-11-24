import { type FlowDocument, formatIssuePath, type JsonStop, type ValidationIssue } from "flowbraid";
import type { TFunction } from "i18next";
import { useEffect, useId, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { issueText } from "../graph/issues";
import { Button } from "../ui/button";
import { type CodeProblem, checkCode, documentCode } from "./code-form";
import styles from "./code-modal.module.css";
import { ClipboardGlyph } from "./copyable-code";
import { FormDialog, NoticeGlyph } from "./form-dialog";
import formStyles from "./form-dialog.module.css";
import { useRulesCopy } from "./rules-copy";

/** Where a problem is, as its path names it: a missing property's stops at the object that lacks it. */
function problemPath(issue: ValidationIssue): string {
  return formatIssuePath(issue.code === "missing-property" ? issue.path.slice(0, -1) : issue.path);
}

/** What a text that is not JSON needed where reading stopped, in words. */
function syntaxText(stop: JsonStop, t: TFunction): string {
  switch (stop.reason) {
    case "comma-or-close":
      return t("jsonCommaOrClose", { closer: stop.closer });
    case "key":
      return t("jsonKey");
    case "colon":
      return t("jsonColon");
    case "value":
      return t("jsonValue");
    case "string":
      return t("jsonString");
    case "escape":
      return t("jsonEscape");
    case "number":
      return t("jsonNumber");
    case "end":
      return t("jsonEnd");
  }
}

/** What the text box's lines depend on, besides the width inside its scroll bar. */
const lineLayout = [
  "fontFamily",
  "fontSize",
  "fontWeight",
  "letterSpacing",
  "lineHeight",
  "overflowWrap",
  "paddingTop",
  "paddingRight",
  "paddingBottom",
  "paddingLeft",
  "tabSize",
  "whiteSpace",
  "wordBreak",
] as const;

/**
 * How far below the top of the text box's content the line holding `offset` starts. Long lines
 * wrap, so it is measured on a hidden copy of the text before `offset`, laid out like the box.
 */
function lineTop(element: HTMLTextAreaElement, offset: number): number {
  const style = getComputedStyle(element);
  const copy = document.createElement("div");
  for (const property of lineLayout) copy.style[property] = style[property];
  Object.assign(copy.style, {
    position: "absolute",
    top: "0",
    left: "0",
    width: `${element.clientWidth}px`,
    boxSizing: "border-box",
    visibility: "hidden",
  });
  copy.textContent = element.value.slice(0, offset);
  const marker = document.createElement("span");
  marker.textContent = "\u200B";
  copy.append(marker);
  element.after(copy);
  const top = marker.offsetTop;
  copy.remove();
  return top;
}

/**
 * "Copy rules for AI" at the head's right, as the document modal's "Edit document code" is: the
 * format specification for a model, to give it with a request and paste the JSON it returns
 * here. For two seconds after a press, a check replaces the copy glyph, or, when the browser
 * refuses, the label says so; a status message announces either.
 */
function RulesCopyButton() {
  const { t } = useTranslation();
  const { result, copy } = useRulesCopy();
  return (
    <>
      <Button variant="quiet" size="sm" className={formStyles["head-action"]} onClick={copy}>
        <ClipboardGlyph copied={result === "copied"} />
        {result === "failed" ? t("copyFailed") : t("copyRulesForAi")}
      </Button>
      <span className="visually-hidden" role="status">
        {result === "copied" ? t("copied") : result === "failed" ? t("copyFailed") : ""}
      </span>
    </>
  );
}

/**
 * The code modal: the whole document as JSON text, in a box as large as the window allows. Typing
 * changes nothing until saving, which checks the text. Errors keep it from saving and take the
 * caret to the first of them; with only warnings, the button becomes "Save with warnings" and saves
 * when pressed again. From the first try on, the list under the text follows every change, and a
 * problem in it takes the caret to its place in the text. Text that is not JSON says what it
 * needed where reading stopped. At the head's right, "Copy rules for AI" copies the format
 * specification for a model that writes the document.
 */
export function CodeModal({
  doc,
  onSave,
  onClose,
}: {
  doc: FlowDocument;
  /** Applies the document the text holds, as one edit. */
  onSave: (document: FlowDocument) => void;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const [initial] = useState(() => documentCode(doc));
  const [text, setText] = useState(initial);
  const [tried, setTried] = useState(false);
  const check = tried ? checkCode(doc, text) : undefined;
  const problems = check?.kind === "errors" || check?.kind === "warnings" ? check.problems : [];
  const errors = problems.filter((problem) => problem.issue.severity === "error");
  const warnings = problems.filter((problem) => problem.issue.severity === "warning");
  const editor = useRef<HTMLTextAreaElement>(null);
  const problemsId = useId();

  // The text opens at its top, with the caret before it.
  useEffect(() => {
    const element = editor.current;
    if (!element) return;
    element.setSelectionRange(0, 0);
    element.scrollTop = 0;
  }, []);

  // A problem is shown by selecting its part of the text, with the caret at its start, and by
  // scrolling its first line to the middle: neither the selection nor focus scrolls the text.
  const show = (problem: CodeProblem) => {
    const element = editor.current;
    if (!element) return;
    element.focus({ preventScroll: true });
    element.setSelectionRange(problem.start, problem.end, "backward");
    const line = Number.parseFloat(getComputedStyle(element).lineHeight) || 0;
    element.scrollTop = lineTop(element, problem.start) - (element.clientHeight - line) / 2;
  };
  // The first error is shown once the list under the text is there, as the text is shorter then.
  const [firstError, setFirstError] = useState<CodeProblem | null>(null);
  useEffect(() => {
    if (!firstError) return;
    setFirstError(null);
    show(firstError);
  });

  return (
    <FormDialog
      wide
      title={t("editDocumentCode")}
      submitLabel={check?.kind === "warnings" ? t("saveWithWarnings") : t("save")}
      failure={
        check?.kind === "errors"
          ? t("codeErrorsFailure")
          : check?.kind === "warnings"
            ? t("codeWarningsNotice")
            : undefined
      }
      dirty={text !== initial}
      headAside={<RulesCopyButton />}
      onSubmit={(close) => {
        const result = checkCode(doc, text);
        if (result.kind === "unchanged") {
          close();
        } else if (result.kind === "clean" || (result.kind === "warnings" && tried)) {
          onSave(result.document);
          close();
        } else {
          setTried(true);
          if (result.kind === "errors" && result.problems[0]) setFirstError(result.problems[0]);
        }
      }}
      onClose={onClose}
    >
      {/* The problems describe the text, as a field's do in the other modals. */}
      <textarea
        ref={editor}
        className={`${formStyles.input} ${styles.code}`}
        aria-label={t("documentJson")}
        aria-invalid={check?.kind === "errors" || undefined}
        aria-describedby={problems.length > 0 ? problemsId : undefined}
        value={text}
        onChange={(event) => setText(event.currentTarget.value)}
        spellCheck={false}
        autoCapitalize="off"
        autoComplete="off"
        autoCorrect="off"
      />
      {problems.length > 0 ? (
        <div id={problemsId} className={styles.problems}>
          {errors.length > 0 ? (
            <ProblemList
              heading={t("codeErrorCount", { count: errors.length })}
              problems={errors}
              onShow={show}
            />
          ) : null}
          {warnings.length > 0 ? (
            <ProblemList
              heading={t("codeWarningCount", { count: warnings.length })}
              problems={warnings}
              onShow={show}
            />
          ) : null}
        </div>
      ) : null}
    </FormDialog>
  );
}

/**
 * Errors or warnings under a heading that counts them. Each is a button: its line, its path, except
 * for text that is not JSON, and what is wrong there.
 */
function ProblemList({
  heading,
  problems,
  onShow,
}: {
  heading: string;
  problems: readonly CodeProblem[];
  onShow: (problem: CodeProblem) => void;
}) {
  const { t } = useTranslation();
  const headingId = useId();
  return (
    <section aria-labelledby={headingId}>
      <h3 id={headingId} className={styles.heading}>
        {heading}
      </h3>
      <ul className={styles.list}>
        {problems.map((problem) => (
          <li key={`${problem.issue.code} ${formatIssuePath(problem.issue.path)} ${problem.start}`}>
            <button
              type="button"
              className={`${styles.problem} ${problem.issue.severity === "error" ? styles.error : ""}`}
              onClick={() => onShow(problem)}
            >
              <NoticeGlyph />
              <span className={styles.line}>{t("codeLine", { line: problem.line })}</span>
              {problem.issue.code === "invalid-json" ? null : (
                <code className={styles.path}>{problemPath(problem.issue)}</code>
              )}
              <span className={styles.text}>
                {problem.syntax ? syntaxText(problem.syntax, t) : issueText(problem.issue, t)}
              </span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
