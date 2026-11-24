import { describe, expect, it } from "vitest";
import {
  alternateLinksFor,
  keepsHash,
  localeFromPathname,
  pageIdFromPathname,
  pages,
  pathFor,
  prerenderPaths,
} from "../../app/routing/manifest";

describe("keepsHash", () => {
  it("holds for the pages whose address after # is their state", () => {
    expect(pages.filter(({ id }) => keepsHash(id)).map(({ id }) => id)).toEqual([
      "samples",
      "share",
      "import",
    ]);
    expect(keepsHash(undefined)).toBe(false);
  });
});

describe("pathFor", () => {
  it("prefixes only non-default locales", () => {
    expect(pathFor("home", "en")).toBe("/");
    expect(pathFor("home", "ko")).toBe("/ko");
    expect(pathFor("workspace", "en")).toBe("/app");
    expect(pathFor("workspace", "ko")).toBe("/ko/app");
    expect(pathFor("samples", "en")).toBe("/samples");
    expect(pathFor("samples", "ko")).toBe("/ko/samples");
    expect(pathFor("guide", "en")).toBe("/guide");
    expect(pathFor("guide", "ko")).toBe("/ko/guide");
    expect(pathFor("share", "en")).toBe("/share");
    expect(pathFor("share", "ko")).toBe("/ko/share");
    expect(pathFor("import", "en")).toBe("/app/new");
    expect(pathFor("import", "ko")).toBe("/ko/app/new");
  });
});

describe("localeFromPathname", () => {
  it("reads the locale from the first segment", () => {
    expect(localeFromPathname("/")).toBe("en");
    expect(localeFromPathname("/app")).toBe("en");
    expect(localeFromPathname("/ko")).toBe("ko");
    expect(localeFromPathname("/ko/app")).toBe("ko");
    expect(localeFromPathname("/korea/app")).toBe("en");
  });
});

describe("pageIdFromPathname", () => {
  it("finds the page behind either locale prefix", () => {
    expect(pageIdFromPathname("/")).toBe("home");
    expect(pageIdFromPathname("/ko")).toBe("home");
    expect(pageIdFromPathname("/ko/")).toBe("home");
    expect(pageIdFromPathname("/app")).toBe("workspace");
    expect(pageIdFromPathname("/ko/app")).toBe("workspace");
    expect(pageIdFromPathname("/ko/app/")).toBe("workspace");
    expect(pageIdFromPathname("/samples")).toBe("samples");
    expect(pageIdFromPathname("/ko/samples")).toBe("samples");
    expect(pageIdFromPathname("/guide")).toBe("guide");
    expect(pageIdFromPathname("/ko/guide")).toBe("guide");
    expect(pageIdFromPathname("/share")).toBe("share");
    expect(pageIdFromPathname("/ko/share/")).toBe("share");
    expect(pageIdFromPathname("/app/new")).toBe("import");
    expect(pageIdFromPathname("/ko/app/new/")).toBe("import");
  });

  it("is undefined for unknown paths", () => {
    expect(pageIdFromPathname("/unknown")).toBeUndefined();
    expect(pageIdFromPathname("/ko/unknown")).toBeUndefined();
    expect(pageIdFromPathname("/app/deep")).toBeUndefined();
    expect(pageIdFromPathname("/app/new/deep")).toBeUndefined();
    expect(pageIdFromPathname("/korea")).toBeUndefined();
  });
});

describe("static generation", () => {
  it("prerenders every page in every locale", () => {
    expect(prerenderPaths).toEqual([
      "/",
      "/ko",
      "/app",
      "/ko/app",
      "/samples",
      "/ko/samples",
      "/guide",
      "/ko/guide",
      "/share",
      "/ko/share",
      "/app/new",
      "/ko/app/new",
    ]);
  });

  it("links each page to its translations and a default", () => {
    expect(alternateLinksFor("workspace").map(({ hrefLang, href }) => [hrefLang, href])).toEqual([
      ["en", "/app"],
      ["ko", "/ko/app"],
      ["x-default", "/app"],
    ]);
  });
});
