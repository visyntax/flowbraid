import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

// Every prerendered page: lang, <title>, <h1>, header and language links, the describedby link to
// llms.txt and text that must be readable without JavaScript. The home pages must draw the canvas
// figure's nodes and a card for every public sample, linked to that sample on the samples page,
// and no development-only document. The workspace pages hold no documents, which live in the
// browser, and say that the workspace needs JavaScript; the samples pages must list every sample,
// summarize the default one and leave out the development-only documents; the guide pages must
// carry the example flow, the legend, the information levels, the sharing section and the AI
// section with its link to the format specification. The share pages and the pages that copy a
// shared document have no hreflang links, are not indexed and say that the shared document needs
// JavaScript; the share pages have no site header either, and their size notice is the small
// screens' one. In every page and in the fallback for unknown paths, the script that opens the
// remembered language is the first script in <head> and comes before the stylesheets. The build
// also holds the files for models, which the build copies from apps/web/public.
const repositoryHref = "https://github.com/visyntax/flowbraid";
const headerHrefs = {
  en: ["/app", "/samples", "/guide", repositoryHref],
  ko: ["/ko/app", "/ko/samples", "/ko/guide", repositoryHref],
};
const developmentOnly = ["Peek check 1", "Peek check 2"];
const modelFiles = ["llms.txt", "flowbraid-format.md"];
const sampleNames = ["Payment Settlement Flow", "Commerce Event Flow"];
const publicSampleIds = ["settlement", "tracking", "commerce", "commerce-v2", "inventory"];
// The figure's application cards (the topic's name breaks after its dots) and the cards' names.
const homeTexts = [
  "Order Service",
  "Stripe",
  "Billing Service",
  "Notification Service",
  "Payment Settlement Flow",
  "Shipment Tracking Flow",
  "Commerce Event Flow v2",
  "Inventory Sync",
];
const pages = [
  {
    path: "index.html",
    locale: "en",
    title: "Flowbraid",
    heading: "Event flow, recorded as a graph",
    hrefs: ["/ko", ...publicSampleIds.map((id) => `/samples#${id}`), "/guide#ai"],
    texts: homeTexts,
    absent: developmentOnly,
  },
  {
    path: "ko/index.html",
    locale: "ko",
    title: "Flowbraid",
    heading: "그래프로 기록하는 이벤트 흐름",
    hrefs: ["/", ...publicSampleIds.map((id) => `/ko/samples#${id}`), "/ko/guide#ai"],
    texts: homeTexts,
    absent: developmentOnly,
  },
  {
    path: "app/index.html",
    locale: "en",
    title: "Workspace — Flowbraid",
    heading: "Workspace",
    hrefs: ["/ko/app"],
    texts: ["The workspace needs JavaScript"],
    absent: sampleNames,
  },
  {
    path: "ko/app/index.html",
    locale: "ko",
    title: "작업 공간 — Flowbraid",
    heading: "작업 공간",
    hrefs: ["/app"],
    texts: ["작업 공간은 JavaScript가 필요합니다"],
    absent: sampleNames,
  },
  {
    path: "samples/index.html",
    locale: "en",
    title: "Samples — Flowbraid",
    heading: "Payment Settlement Flow",
    hrefs: ["/ko/samples"],
    texts: [
      "Shipment Tracking Flow",
      "Commerce Event Flow",
      "Inventory Sync",
      "Checkout Service",
      "Publish",
    ],
    absent: developmentOnly,
  },
  {
    path: "ko/samples/index.html",
    locale: "ko",
    title: "샘플 — Flowbraid",
    heading: "Payment Settlement Flow",
    hrefs: ["/samples"],
    texts: [
      "Shipment Tracking Flow",
      "Commerce Event Flow",
      "Inventory Sync",
      "Checkout Service",
      "발행",
    ],
    absent: developmentOnly,
  },
  {
    path: "guide/index.html",
    locale: "en",
    title: "Guide — Flowbraid",
    heading: "Flowbraid guide",
    hrefs: ["/ko/guide", "/flowbraid-format.md"],
    texts: [
      "Notification Service",
      "orders.created.v1",
      "Legend",
      "Where information appears",
      "Payment Gateway",
      "Sharing and embedding",
      "Writing documents with an AI",
    ],
  },
  {
    path: "ko/guide/index.html",
    locale: "ko",
    title: "안내 — Flowbraid",
    heading: "Flowbraid 안내서",
    hrefs: ["/guide", "/flowbraid-format.md"],
    texts: [
      "Notification Service",
      "orders.created.v1",
      "범례",
      "정보가 보이는 세 곳",
      "Payment Gateway",
      "공유와 삽입",
      "AI로 문서 쓰기",
    ],
  },
  {
    path: "share/index.html",
    locale: "en",
    title: "Shared document — Flowbraid",
    heading: "Shared document",
    header: false,
    indexed: false,
    hrefs: ["/", "/ko/share"],
    texts: [
      "The shared document needs JavaScript",
      "This page needs a graph area at least 360px wide and 240px tall.",
    ],
  },
  {
    path: "ko/share/index.html",
    locale: "ko",
    title: "공유 문서 — Flowbraid",
    heading: "공유 문서",
    header: false,
    indexed: false,
    hrefs: ["/ko", "/share"],
    texts: [
      "공유 문서는 JavaScript가 필요합니다",
      "이 페이지는 그래프 영역 너비 360px, 높이 240px 이상에서 볼 수 있습니다.",
    ],
  },
  {
    path: "app/new/index.html",
    locale: "en",
    title: "Copy a shared document — Flowbraid",
    heading: "Copy a shared document",
    indexed: false,
    hrefs: ["/ko/app/new"],
    texts: ["The shared document needs JavaScript"],
  },
  {
    path: "ko/app/new/index.html",
    locale: "ko",
    title: "공유 문서 가져오기 — Flowbraid",
    heading: "공유 문서 가져오기",
    indexed: false,
    hrefs: ["/app/new"],
    texts: ["공유 문서는 JavaScript가 필요합니다"],
  },
];

/** The remembered-language script must be the first script in <head>, before the stylesheets. */
export function checkHeadScript(html, pagePath) {
  const head = html.match(/<head>([\s\S]*?)<\/head>/i)?.[1];
  assert.ok(head !== undefined, `${pagePath}: <head> is missing`);
  const first = head.match(/<script\b[^>]*>([\s\S]*?)<\/script>/i);
  assert.ok(
    first?.[1].includes('"flowbraid-locale"') && first[1].includes("location.replace("),
    `${pagePath}: the first script in <head> must be the remembered-language script`,
  );
  // React writes the head's title, meta and link elements, module preloads among them, first.
  // Preloading runs no code; the stylesheets must not apply before the script moves the page.
  const stylesheet = head.search(/<link\b[^>]*\brel="stylesheet"/i);
  assert.ok(
    stylesheet === -1 || first.index < stylesheet,
    `${pagePath}: the remembered-language script must come before the first stylesheet link`,
  );
}

/** Asset-presence checks for our generated HTML/CSS, not a cascade or layout validator. */
export async function checkPageStyles(markup, pagePath, readStylesheet) {
  const links = [...markup.matchAll(/<link\b[^>]*>/gi)]
    .map(([tag]) => tag)
    .filter((tag) => /\brel="stylesheet"/i.test(tag));
  assert.ok(links.length > 0, `${pagePath}: stylesheet links are missing`);
  const stylesheets = await Promise.all(
    links.map(async (tag) => {
      const href = tag.match(/\bhref="([^"]+)"/i)?.[1];
      assert.ok(href, `${pagePath}: stylesheet href is missing`);
      return (await readStylesheet(href)).replace(/\/\*[\s\S]*?\*\//g, "");
    }),
  );
  // React Router emits the root stylesheet before route stylesheets.
  const rootDeclarations = [...stylesheets[0].matchAll(/:root(?:\s*,\s*:host)?\s*\{([^{}]*)\}/g)]
    .map((match) => match[1])
    .join(";");
  for (const [token, family] of [
    ["sans", /\bPretendard\b/],
    ["mono", /\bJetBrains Mono\b/],
  ]) {
    const values = [
      ...rootDeclarations.matchAll(
        new RegExp(String.raw`(?:^|;)\s*--font-${token}\s*:\s*([^;{}]+)`, "g"),
      ),
    ];
    assert.ok(
      values.some((match) => family.test(match[1])),
      `${pagePath}: root stylesheet :root --font-${token} must include ${family.source}`,
    );
  }
  if (/(^|\/)guide\/index\.html$/.test(pagePath)) {
    assert.ok(
      stylesheets.some((css) => /\.flow-node\s*(?:,[^{}]*)?\{/.test(css)),
      `${pagePath}: linked stylesheets must include the .flow-node rule`,
    );
  }
}

async function main() {
  const clientRoot = new URL("../apps/web/build/client/", import.meta.url);
  const stylesheetCache = new Map();
  const readStylesheet = (href) => {
    assert.match(href, /^\/assets\/[\w.-]+\.css$/, "expected a built local stylesheet");
    if (!stylesheetCache.has(href)) {
      stylesheetCache.set(href, readFile(new URL(href.slice(1), clientRoot), "utf8"));
    }
    return stylesheetCache.get(href);
  };
  for (const page of pages) {
    const html = await readFile(new URL(page.path, clientRoot), "utf8");
    checkHeadScript(html, page.path);
    const markup = html.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, "");
    assert.match(markup, new RegExp(`<html[^>]+lang="${page.locale}"`), `${page.path}: lang`);
    assert.match(markup, new RegExp(`<title>${page.title}</title>`), `${page.path}: title`);
    assert.match(markup, new RegExp(`<h1[^>]*>${page.heading}</h1>`), `${page.path}: heading`);
    assert.match(
      markup,
      /<link\b[^>]*\brel="describedby"[^>]*\bhref="\/llms\.txt"/i,
      `${page.path}: describedby link to llms.txt`,
    );
    if (page.indexed === false) {
      // The language switch's own links carry hreflang; the page has no alternate links.
      assert.doesNotMatch(markup, /<link\b[^>]*\brel="alternate"/i, `${page.path}: no hreflang`);
      assert.match(markup, /<meta name="robots" content="noindex"/, `${page.path}: noindex`);
    } else {
      assert.match(markup, /hreflang="en"/i, `${page.path}: hreflang en`);
      assert.match(markup, /hreflang="ko"/i, `${page.path}: hreflang ko`);
    }
    if (page.header === false) {
      for (const href of headerHrefs[page.locale]) {
        assert.ok(!markup.includes(`href="${href}"`), `${page.path}: no header link to ${href}`);
      }
    }
    for (const href of [
      ...(page.header === false ? [] : headerHrefs[page.locale]),
      ...page.hrefs,
    ]) {
      assert.ok(markup.includes(`href="${href}"`), `${page.path}: link to ${href}`);
    }
    for (const text of page.texts) {
      assert.ok(
        markup.includes(text),
        `${page.path}: "${text}" must be readable without JavaScript`,
      );
    }
    for (const text of page.absent ?? []) {
      assert.ok(!markup.includes(text), `${page.path}: "${text}" must not be in the build`);
    }
    await checkPageStyles(markup, page.path, readStylesheet);
    console.log(
      `SSG OK: ${page.path} (${page.locale}, head script, title, heading, links, text, stylesheets)`,
    );
  }
  const fallback = "__spa-fallback.html";
  checkHeadScript(await readFile(new URL(fallback, clientRoot), "utf8"), fallback);
  console.log(`SSG OK: ${fallback} (head script)`);
  for (const file of modelFiles) {
    const text = await readFile(new URL(file, clientRoot), "utf8").catch(() => "");
    assert.ok(text.length > 0, `${file}: missing from the build`);
    console.log(`SSG OK: ${file} (in the build)`);
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
}
