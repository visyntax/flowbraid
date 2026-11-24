import assert from "node:assert/strict";
import { test } from "node:test";
import { checkHeadScript, checkPageStyles } from "./check-ssg.mjs";

const fonts =
  ':root{--font-sans:"Pretendard Variable",sans-serif;--font-mono:"JetBrains Mono Variable",monospace}';
const links =
  '<link rel="stylesheet" href="/assets/root.css"><link href="/assets/guide.css" rel="stylesheet">';
const read =
  (root, guide = ".flow-node{width:224px}") =>
  async (href) =>
    href === "/assets/root.css" ? root : guide;

test("reads the linked root and route stylesheets for both guide languages", async () => {
  for (const page of ["guide/index.html", "ko/guide/index.html"]) {
    await checkPageStyles(links, page, read(fonts));
    await checkPageStyles(
      links,
      page,
      read(`:root, :host { --font-sans: system-ui; }
:root {
  --font-sans : "Pretendard Variable", sans-serif;
  --font-mono : "JetBrains Mono Variable", monospace;
}`),
    );
    await checkPageStyles(
      links,
      page,
      read(`${fonts}.flow-node{width:224px}`, ".guide{display:grid}"),
    );
  }
});

test("requires each bundled font in a root declaration, not in comments or other rules", async () => {
  const missingSans = ':root{--font-sans:system-ui;--font-mono:"JetBrains Mono"}';
  const missingMono = ":root{--font-sans:Pretendard;--font-mono:monospace}";
  await assert.rejects(checkPageStyles(links, "index.html", read(missingSans)), /--font-sans/);
  await assert.rejects(checkPageStyles(links, "index.html", read(missingMono)), /--font-mono/);
  await assert.rejects(
    checkPageStyles(links, "index.html", read(`/* ${fonts} */ .card${fonts.slice(5)}`)),
    /--font-sans/,
  );
  await assert.rejects(
    checkPageStyles(
      links,
      "index.html",
      read('@font-face{font-family:Pretendard}@font-face{font-family:"JetBrains Mono"}'),
    ),
    /--font-sans/,
  );
});

test("does not accept font tokens found only in a later route stylesheet", async () => {
  await assert.rejects(
    checkPageStyles(links, "guide/index.html", read(".root{margin:0}", `${fonts}.flow-node{}`)),
    /root stylesheet.*--font-sans/,
  );
});

test("requires an actual guide node rule rather than a comment or a similarly named class", async () => {
  for (const guide of [
    "/* .flow-node{width:224px} */",
    ".flow-node--topic{width:200px}",
    '.guide::before{content:".flow-node"}',
  ]) {
    await assert.rejects(
      checkPageStyles(links, "guide/index.html", read(fonts, guide)),
      /\.flow-node rule/,
    );
  }
  await checkPageStyles(links, "app/index.html", read(fonts, ".workspace{display:grid}"));
});

test("rejects missing stylesheet links and missing hrefs", async () => {
  await assert.rejects(
    checkPageStyles('<link rel="preload" href="/assets/root.css">', "index.html", read(fonts)),
    /stylesheet links are missing/,
  );
  await assert.rejects(
    checkPageStyles('<link rel="stylesheet">', "index.html", read(fonts)),
    /stylesheet href is missing/,
  );
});

test("surfaces a missing linked asset instead of accepting another available stylesheet", async () => {
  await assert.rejects(
    checkPageStyles(links, "guide/index.html", async (href) => {
      if (href === "/assets/root.css") return `${fonts}.flow-node{width:224px}`;
      throw new Error("missing /assets/guide.css");
    }),
    /missing \/assets\/guide\.css/,
  );
});

const headScript =
  '<script>((key)=>{try{if(window.localStorage.getItem(key)!=="ko")return;window.location.replace("/ko")}catch{}})("flowbraid-locale");</script>';
const stylesheet = '<link rel="stylesheet" href="/assets/root.css"/>';
const preload = '<link rel="modulepreload" href="/assets/entry.client.js"/>';
const page = (head) => `<!DOCTYPE html><html lang="en"><head>${head}</head><body></body></html>`;

test("accepts the remembered-language script as the first script, before the stylesheets", () => {
  checkHeadScript(
    page(`<meta charSet="utf-8"/>${headScript}<title>x</title>${preload}${stylesheet}`),
    "index.html",
  );
  // React writes title, meta and link elements, module preloads among them, before the script.
  checkHeadScript(
    page(`<meta charSet="utf-8"/><title>x</title>${preload}${headScript}${stylesheet}`),
    "index.html",
  );
  checkHeadScript(
    page(`<meta charSet="utf-8"/>${headScript}<title>x</title>`),
    "__spa-fallback.html",
  );
});

test("rejects a missing, later or different first script in <head>", () => {
  assert.throws(
    () => checkHeadScript(page(`${stylesheet}${preload}`), "index.html"),
    /first script/,
  );
  assert.throws(
    () => checkHeadScript(page(`${stylesheet}${headScript}`), "index.html"),
    /first stylesheet/,
  );
  assert.throws(
    () =>
      checkHeadScript(
        page(`<script type="module" src="/a.js"></script>${headScript}`),
        "index.html",
      ),
    /first script/,
  );
  assert.throws(
    () => checkHeadScript(`<html><head></head><body>${headScript}</body></html>`, "index.html"),
    /first script/,
  );
});
