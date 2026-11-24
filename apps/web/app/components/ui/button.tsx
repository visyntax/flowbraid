import type { ComponentPropsWithRef } from "react";
import { Link } from "react-router";
import styles from "./button.module.css";

type Appearance = {
  variant?: "primary" | "secondary" | "quiet" | undefined;
  size?: "lg" | "md" | "sm" | undefined;
  className?: string | undefined;
};

const variants = { primary: styles.primary, secondary: styles.secondary, quiet: styles.quiet };
const sizes = { lg: styles.lg, md: styles.md, sm: styles.sm };

function buttonClassName({ variant = "primary", size = "md", className }: Appearance) {
  return [styles.button, variants[variant], sizes[size], className].filter(Boolean).join(" ");
}

/** Native action button; React 19 passes ref with the other native props. */
export function Button({
  variant,
  size,
  className,
  type = "button",
  ...props
}: ComponentPropsWithRef<"button"> & Appearance) {
  return (
    <button type={type} className={buttonClassName({ variant, size, className })} {...props} />
  );
}

/** Router navigation with the same presentation as Button. */
export function LinkButton({
  variant,
  size,
  className,
  ...props
}: ComponentPropsWithRef<typeof Link> & Appearance) {
  return <Link className={buttonClassName({ variant, size, className })} {...props} />;
}
