import type { MouseEvent, ReactNode } from "react";
import { Link } from "react-router";

/**
 * In-page link to an element id. A router link keeps every history entry keyed for scroll
 * restoration, which a native fragment jump does not. The target, which must have tabIndex={-1},
 * is focused as a native jump would focus it, so the next Tab continues inside the target. With
 * `keepHash`, on the pages whose address after "#" is their state (`keepsHash` in
 * routing/manifest.ts), the link moves focus only: going to the target's fragment would put it in
 * place of that state.
 */
export function FragmentLink({
  target,
  keepHash = false,
  className,
  children,
}: {
  target: string;
  keepHash?: boolean;
  className?: string;
  children: ReactNode;
}) {
  const focusTarget = (event: MouseEvent<HTMLAnchorElement>) => {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) {
      return;
    }
    if (keepHash) {
      event.preventDefault();
      document.getElementById(target)?.focus();
      return;
    }
    document.getElementById(target)?.focus({ preventScroll: true });
  };
  return (
    <Link to={`#${target}`} className={className} onClick={focusTarget}>
      {children}
    </Link>
  );
}
