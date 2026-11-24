import type { FlowDocument } from "flowbraid";
import { makeDocumentLink } from "flowbraid";
import { useCallback, useEffect, useState } from "react";
import { localeFromPathname, pathFor } from "../../routing/manifest";

/** A longer share address is still copied, with a warning that messengers may cut it off. */
export const SHARE_WARN_CHARS = 16 * 1024;
/** A longer share address is not made. */
export const SHARE_MAX_CHARS = 128 * 1024;

/** A share page's address for a document, or why there is none. */
export type ShareAddress =
  | { kind: "made"; address: string; long: boolean }
  | { kind: "too-large" }
  | { kind: "unsupported-browser" };

/**
 * The address of the share page `page` (an absolute URL ending in its path) with `doc` in the
 * link: the compressed form, as the file export has it, edits in. Too large is either limit of the
 * link module or an address over `SHARE_MAX_CHARS`; `long` is one over `SHARE_WARN_CHARS`.
 */
export async function makeShareAddress(doc: FlowDocument, page: string): Promise<ShareAddress> {
  const made = await makeDocumentLink(doc);
  if (made.kind === "too-large") return { kind: "too-large" };
  if (made.kind === "unsupported-browser") return made;
  const address = `${page}${made.hash}`;
  if (address.length > SHARE_MAX_CHARS) return { kind: "too-large" };
  return { kind: "made", address, long: address.length > SHARE_WARN_CHARS };
}

/** What the last press of "Copy share link" did. */
export type ShareNotice = "copied" | "long" | "too-large" | "unsupported" | "failed";

/**
 * "Copy share link" for the shown document: `copy` puts the share page's address, in the language
 * of the page it is pressed on, on the clipboard. `notice` is the result for a while: two seconds
 * after a plain copy, eight after a long link, a refused one or a refused copy, whose sentences
 * take longer to read. Pressing again starts the time over.
 */
export function useShareLink(doc: FlowDocument): {
  notice: ShareNotice | null;
  copy: () => Promise<void>;
} {
  const [shown, setShown] = useState<{ notice: ShareNotice; ticket: number } | null>(null);
  useEffect(() => {
    if (!shown) return;
    const timer = setTimeout(() => setShown(null), shown.notice === "copied" ? 2000 : 8000);
    return () => clearTimeout(timer);
  }, [shown]);
  const copy = useCallback(async () => {
    const { origin, pathname } = window.location;
    const page = `${origin}${pathFor("share", localeFromPathname(pathname))}`;
    const made = await makeShareAddress(doc, page);
    let notice: ShareNotice;
    if (made.kind === "too-large") notice = "too-large";
    else if (made.kind === "unsupported-browser") notice = "unsupported";
    else {
      try {
        await navigator.clipboard.writeText(made.address);
        notice = made.long ? "long" : "copied";
      } catch {
        notice = "failed";
      }
    }
    setShown((current) => ({ notice, ticket: (current?.ticket ?? 0) + 1 }));
  }, [doc]);
  return { notice: shown?.notice ?? null, copy };
}
