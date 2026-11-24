import { runInNewContext } from "node:vm";
import { afterEach, describe, expect, it, vi } from "vitest";
import { rememberedLocaleScript, rememberLocale } from "../../app/routing/locale-memory";
import { localeFromPathname } from "../../app/routing/manifest";

type Address = { pathname: string; search?: string; hash?: string };

/**
 * Runs the script root.tsx puts in <head> in a context of its own, with only a stand-in `window`:
 * a function that used a module binding would fail there as in the browser.
 */
function openPage(
  { pathname, search = "", hash = "" }: Address,
  storage: { remembered?: string | null; blocked?: boolean } = {},
  refuseMove = false,
) {
  const moves: string[] = [];
  const window = {
    get localStorage() {
      if (storage.blocked) throw new Error("SecurityError");
      return {
        getItem: (key: string) =>
          key === "flowbraid-locale" ? (storage.remembered ?? null) : null,
      };
    },
    location: {
      pathname,
      search,
      hash,
      replace(url: string) {
        if (refuseMove) throw new Error("Navigation refused");
        moves.push(url);
      },
    },
  };
  runInNewContext(rememberedLocaleScript, { window });
  return moves;
}

describe("remembered language script", () => {
  it("moves an address without a language under /ko when Korean is remembered", () => {
    const korean = { remembered: "ko" };
    expect(openPage({ pathname: "/" }, korean)).toEqual(["/ko"]);
    expect(openPage({ pathname: "/app" }, korean)).toEqual(["/ko/app"]);
    expect(openPage({ pathname: "/guide/" }, korean)).toEqual(["/ko/guide/"]);
    expect(openPage({ pathname: "/guide", hash: "#edges" }, korean)).toEqual(["/ko/guide#edges"]);
    expect(openPage({ pathname: "/share", hash: "#deflate=eJyrVg" }, korean)).toEqual([
      "/ko/share#deflate=eJyrVg",
    ]);
    expect(
      openPage({ pathname: "/app/new", search: "?from=wiki", hash: "#json=%7B%7D" }, korean),
    ).toEqual(["/ko/app/new?from=wiki#json=%7B%7D"]);
    expect(openPage({ pathname: "/unknown" }, korean)).toEqual(["/ko/unknown"]);
    expect(openPage({ pathname: "/korea/x" }, korean)).toEqual(["/ko/korea/x"]);
  });

  it("leaves addresses under /ko and every address without Korean remembered", () => {
    for (const pathname of ["/ko", "/ko/", "/ko/app", "/ko/unknown"]) {
      expect(openPage({ pathname }, { remembered: "ko" })).toEqual([]);
    }
    for (const remembered of [null, "en", "", "KO", "ko-KR", "zh"]) {
      expect(openPage({ pathname: "/" }, { remembered })).toEqual([]);
      expect(openPage({ pathname: "/guide", hash: "#edges" }, { remembered })).toEqual([]);
    }
  });

  it("reads the language from the address as localeFromPathname does", () => {
    for (const pathname of [
      "/",
      "/ko",
      "/ko/",
      "/ko/share",
      "/korea",
      "/kor/app",
      "//ko",
      "/app/ko",
    ]) {
      const moved = openPage({ pathname }, { remembered: "ko" }).length > 0;
      expect(moved, pathname).toBe(localeFromPathname(pathname) === "en");
    }
  });

  it("keeps the address when storage or the move is refused", () => {
    expect(openPage({ pathname: "/" }, { blocked: true })).toEqual([]);
    expect(() => openPage({ pathname: "/" }, { remembered: "ko" }, true)).not.toThrow();
  });
});

describe("rememberLocale", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("stores the picked language under its key", () => {
    const stored = new Map<string, string>();
    vi.stubGlobal("window", {
      localStorage: { setItem: (key: string, value: string) => stored.set(key, value) },
    });
    rememberLocale("ko");
    expect(stored.get("flowbraid-locale")).toBe("ko");
    rememberLocale("en");
    expect(stored.get("flowbraid-locale")).toBe("en");
  });

  it("does not throw when storage is blocked or refuses the value", () => {
    vi.stubGlobal("window", {
      get localStorage() {
        throw new Error("SecurityError");
      },
    });
    expect(() => rememberLocale("ko")).not.toThrow();
    vi.stubGlobal("window", {
      localStorage: {
        setItem() {
          throw new Error("QuotaExceededError");
        },
      },
    });
    expect(() => rememberLocale("ko")).not.toThrow();
  });
});
