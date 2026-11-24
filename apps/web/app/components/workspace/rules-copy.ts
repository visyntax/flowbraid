import { useEffect, useState } from "react";
import { localeFromPathname, pathFor } from "../../routing/manifest";

/** Where the site serves the format specification models read (apps/web/public). */
export const specPath = "/flowbraid-format.md";

/**
 * What "Copy rules for AI" copies: a line with the site's address and its share page, in the
 * language of the page it is pressed on, then the specification as it is. A model the text is
 * pasted to has no page to read the address from, and needs it to make a share link.
 */
export function rulesText(spec: string, location: { origin: string; pathname: string }): string {
  const sharePage = `${location.origin}${pathFor("share", localeFromPathname(location.pathname))}`;
  return `> Copied from Flowbraid at ${location.origin}. Its share page is ${sharePage}.\n\n${spec}`;
}

async function fetchSpec(): Promise<string> {
  const response = await fetch(specPath);
  if (!response.ok) throw new Error(`${specPath}: ${response.status}`);
  return response.text();
}

export type RulesCopyResult = "copied" | "failed";

/**
 * "Copy rules for AI" in the code modal. The specification is fetched when the modal opens, so that
 * a press writes the clipboard without waiting: Safari refuses a write that comes after a wait. A
 * press before it has arrived fetches it then.
 * `result` is the last press's for two seconds, as the code view's "Copy the JSON" shows it;
 * pressing again starts the time over.
 */
export function useRulesCopy(): { result: RulesCopyResult | null; copy: () => Promise<void> } {
  const [spec, setSpec] = useState<string | null>(null);
  useEffect(() => {
    let live = true;
    fetchSpec()
      .then((text) => {
        if (live) setSpec(text);
      })
      // A press fetches it again.
      .catch(() => {});
    return () => {
      live = false;
    };
  }, []);
  const [shown, setShown] = useState<{ result: RulesCopyResult; ticket: number } | null>(null);
  useEffect(() => {
    if (!shown) return;
    const timer = setTimeout(() => setShown(null), 2000);
    return () => clearTimeout(timer);
  }, [shown]);
  const copy = async () => {
    let result: RulesCopyResult;
    try {
      // With the specification here, nothing is awaited before the write.
      const text = spec ?? (await fetchSpec());
      await navigator.clipboard.writeText(rulesText(text, window.location));
      result = "copied";
    } catch {
      result = "failed";
    }
    setShown((current) => ({ result, ticket: (current?.ticket ?? 0) + 1 }));
  };
  return { result: shown?.result ?? null, copy };
}
