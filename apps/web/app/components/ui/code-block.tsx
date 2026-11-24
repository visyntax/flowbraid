import styles from "./code-block.module.css";

/** Read-only code; language labels and surrounding headings belong to the caller. */
export function CodeBlock({
  children,
  className,
}: {
  children: string;
  className?: string | undefined;
}) {
  return (
    <pre className={[styles["code-block"], className].filter(Boolean).join(" ")}>
      <code>{children}</code>
    </pre>
  );
}
