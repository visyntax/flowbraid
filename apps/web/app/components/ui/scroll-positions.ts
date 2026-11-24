const storageKey = "flowbraid-content-scroll-positions";
const entryKey = "flowbraidContentScrollKey";
type ScrollStorage = () => Pick<Storage, "getItem" | "setItem">;

/** Each document load and router entry gets its own identity, including repeated URLs. */
export function scrollEntryKey(history: Pick<History, "state" | "replaceState">, fallback: string) {
  try {
    const state = history.state;
    if (typeof state?.[entryKey] === "string") return state[entryKey] as string;
    const key = crypto.randomUUID();
    history.replaceState({ ...state, [entryKey]: key }, "");
    return key;
  } catch {
    return fallback;
  }
}

// Also serialized into the inline script; see contentScrollRestorationScript.
function readPositions(storage: ScrollStorage, key: string) {
  const positions = new Map<string, number>();
  try {
    const saved: unknown = JSON.parse(storage().getItem(key) ?? "[]");
    if (Array.isArray(saved)) {
      for (const entry of saved) {
        if (
          Array.isArray(entry) &&
          typeof entry[0] === "string" &&
          typeof entry[1] === "number" &&
          Number.isFinite(entry[1]) &&
          entry[1] >= 0
        ) {
          positions.set(entry[0], entry[1]);
        }
      }
    }
  } catch {
    // A blocked or invalid session store must not prevent reading the page.
  }
  return positions;
}

/** Runs immediately after the prerendered scroller, before the application bundle loads. */
function restoreInitialPosition(read: typeof readPositions, storage: string, entry: string) {
  const element = document.currentScript?.previousElementSibling;
  if (!(element instanceof HTMLElement)) return;
  try {
    const saved = read(() => window.sessionStorage, storage).get(window.history.state?.[entry]);
    if (saved !== undefined) element.scrollTo({ top: saved, behavior: "instant" });
  } catch {
    // Early restoration is best-effort; hydration does not retry it.
  }
}

// Serialize the same reader and keys used by the hook; no stored or user text enters the script.
// Both serialized functions must be self-contained:
// use parameters, local values and browser globals, not module bindings.
export const contentScrollRestorationScript = `(${restoreInitialPosition.toString()})(${readPositions.toString()},${JSON.stringify(storageKey)},${JSON.stringify(entryKey)});`;

/** Storage can be unavailable; navigation within the mounted app still uses memory. */
export function createScrollPositions(storage: ScrollStorage) {
  const positions = readPositions(storage, storageKey);
  const changed = new Map<string, number>();
  return {
    get: (key: string) => positions.get(key),
    set(key: string, top: number) {
      positions.set(key, top);
      changed.set(key, top);
    },
    save() {
      if (changed.size === 0) return;
      try {
        // A document restored from bfcache must not overwrite newer positions from other documents.
        const current = readPositions(storage, storageKey);
        for (const [key, top] of changed) current.set(key, top);
        storage().setItem(storageKey, JSON.stringify([...current]));
        changed.clear();
      } catch {
        // Memory remains usable when storage is blocked or full.
      }
    },
  };
}
