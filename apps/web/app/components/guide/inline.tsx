import { createElement, Fragment, type ReactNode } from "react";
import styles from "./inline.module.css";

/** A piece of guide text: plain text, an inline code span, or a strong run that may contain code. */
export type InlineNode = string | { code: string } | { strong: InlineNode[] };

const strongPattern = /\*\*(.+?)\*\*/g;
const codePattern = /`([^`]+)`/g;

function parseCode(text: string): InlineNode[] {
  const nodes: InlineNode[] = [];
  let last = 0;
  for (const match of text.matchAll(codePattern)) {
    if (match.index > last) nodes.push(text.slice(last, match.index));
    nodes.push({ code: match[1] ?? "" });
    last = match.index + match[0].length;
  }
  if (last < text.length) nodes.push(text.slice(last));
  return nodes;
}

/** Splits guide text on `code` and **strong** markup. Strong runs may contain code, not the reverse. */
export function parseInline(text: string): InlineNode[] {
  const nodes: InlineNode[] = [];
  let last = 0;
  for (const match of text.matchAll(strongPattern)) {
    if (match.index > last) nodes.push(...parseCode(text.slice(last, match.index)));
    nodes.push({ strong: parseCode(match[1] ?? "") });
    last = match.index + match[0].length;
  }
  if (last < text.length) nodes.push(...parseCode(text.slice(last)));
  return nodes;
}

function render(node: InlineNode): ReactNode {
  if (typeof node === "string") return node;
  if ("code" in node)
    return createElement(
      "code",
      { className: [styles.code, styles["inline-code"]].join(" ") },
      node.code,
    );
  return createElement("strong", { className: styles.strong }, ...node.strong.map(render));
}

/** Renders guide text with its inline markup. */
export function Inline({ text }: { text: string }) {
  return createElement(Fragment, null, ...parseInline(text).map(render));
}
