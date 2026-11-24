import { describe, expect, it } from "vitest";
import { createScrollPositions, scrollEntryKey } from "../../app/components/ui/scroll-positions";

function memoryStorage(initial: string | null = null) {
  let value = initial;
  return {
    getItem: () => value,
    setItem: (_key: string, next: string) => {
      value = next;
    },
  };
}

describe("content scroll history", () => {
  it("preserves other history state and reuses an entry across document loads", () => {
    const history = {
      state: { usr: { filter: "active" }, key: "router-key", idx: 2 },
      replaceState(state: History["state"]) {
        this.state = state;
      },
    };
    const entry = scrollEntryKey(history, "fallback");
    expect(scrollEntryKey(history, "other-fallback")).toBe(entry);
    expect(history.state).toMatchObject({ usr: { filter: "active" }, key: "router-key", idx: 2 });
    const next = { state: null, replaceState: () => {} };
    expect(scrollEntryKey(next, "fallback")).not.toBe(entry);
  });

  it("falls back without breaking navigation when history cannot be updated", () => {
    expect(
      scrollEntryKey(
        {
          state: null,
          replaceState() {
            throw new Error("History unavailable");
          },
        },
        "entry-fallback",
      ),
    ).toBe("entry-fallback");
  });

  it("restores independent entries, including zero, after a document reload", () => {
    const storage = memoryStorage();
    const first = createScrollPositions(() => storage);
    first.set("first-visit", 720);
    first.set("second-visit", 0);
    first.save();
    const reloaded = createScrollPositions(() => storage);
    expect(reloaded.get("first-visit")).toBe(720);
    expect(reloaded.get("second-visit")).toBe(0);
    expect(reloaded.get("new-visit")).toBeUndefined();
  });

  it("ignores corrupt values without losing valid positions", () => {
    const storage = memoryStorage('[["valid",40],["negative",-2],["text","20"],null,{}]');
    const positions = createScrollPositions(() => storage);
    expect(positions.get("valid")).toBe(40);
    expect(positions.get("negative")).toBeUndefined();
    expect(positions.get("text")).toBeUndefined();
    expect(() => createScrollPositions(() => memoryStorage("{"))).not.toThrow();
  });

  it("keeps in-app positions when session storage is blocked or full", () => {
    for (const storage of [
      () => {
        throw new Error("Blocked");
      },
      () => ({
        getItem: () => null,
        setItem: () => {
          throw new Error("Quota exceeded");
        },
      }),
    ]) {
      const positions = createScrollPositions(storage);
      positions.set("visit", 640);
      expect(() => positions.save()).not.toThrow();
      expect(positions.get("visit")).toBe(640);
    }
  });

  it("merges updates from documents restored from the browser cache", () => {
    const storage = memoryStorage();
    const earlier = createScrollPositions(() => storage);
    earlier.set("guide", 300);
    earlier.save();
    const later = createScrollPositions(() => storage);
    later.set("home", 0);
    later.save();
    earlier.set("guide", 700);
    earlier.save();
    later.set("other-guide", 900);
    later.save();
    const reloaded = createScrollPositions(() => storage);
    expect(reloaded.get("guide")).toBe(700);
    expect(reloaded.get("home")).toBe(0);
    expect(reloaded.get("other-guide")).toBe(900);
  });
});
