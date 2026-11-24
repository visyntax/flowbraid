/**
 * Color checks from docs/design-guide.md:
 *   1. Every hex token in the design guide's token table matches apps/web/app/app.css by name and value.
 *   2. Text colors reach WCAG 4.5:1 on the page and card surfaces, and the tokens external cards
 *      draw on the canvas surface reach it there too.
 *   3. Line and border colors that carry meaning reach 3:1 on the canvas surface.
 *   4. The palette of boundaries and clusters: the white name on a boundary's tab reaches 4.5:1 on
 *      every color, and every color reaches 3:1 on the canvas surface, where it draws a boundary
 *      member's band and a cluster's square on an external card.
 *
 *   node scripts/check-colors.mjs
 */
import { readFile } from "node:fs/promises";

const css = await readFile(new URL("../apps/web/app/app.css", import.meta.url), "utf8");
const guide = await readFile(new URL("../docs/design-guide.md", import.meta.url), "utf8");

const tokens = new Map(
  [...css.matchAll(/(--[\w-]+):\s*(#[0-9a-f]{6})\s*;/gi)].map(([, name, hex]) => [
    name,
    hex.toLowerCase(),
  ]),
);
const documented = new Map(
  [...guide.matchAll(/\|\s*`(--[\w-]+)`\s*\|\s*`(#[0-9a-f]{6})`/gi)].map(([, name, hex]) => [
    name,
    hex.toLowerCase(),
  ]),
);

let failed = false;
function report(ok, message) {
  if (!ok) failed = true;
  console.log(`${ok ? "PASS" : "FAIL"} ${message}`);
}

// 1. Documentation and CSS agree on every token.
for (const name of new Set([...tokens.keys(), ...documented.keys()])) {
  const inCss = tokens.get(name);
  const inGuide = documented.get(name);
  report(
    inCss !== undefined && inCss === inGuide,
    `token ${name}: css ${inCss ?? "missing"} / design-guide ${inGuide ?? "missing"}`,
  );
}

function luminance(hex) {
  const channel = (offset) => {
    const value = Number.parseInt(hex.slice(offset, offset + 2), 16) / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(1) + 0.7152 * channel(3) + 0.0722 * channel(5);
}

function contrast(a, b) {
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (light + 0.05) / (dark + 0.05);
}

function check(foreground, background, minimum, role) {
  const fg = tokens.get(foreground);
  const bg = tokens.get(background);
  if (!fg || !bg) {
    report(false, `${role}: missing token ${fg ? background : foreground}`);
    return;
  }
  const ratio = contrast(fg, bg);
  report(
    ratio >= minimum,
    `${role} ${foreground} on ${background}: ${ratio.toFixed(2)}:1 (>= ${minimum})`,
  );
}

// 2. Text on page and card surfaces.
const textTokens = [
  "--ink",
  "--ink-secondary",
  "--ink-muted",
  "--change-added",
  "--change-removed",
];
for (const token of textTokens) {
  check(token, "--surface-page", 4.5, "text");
  check(token, "--surface-raised", 4.5, "text");
}

// External cards draw text on the canvas surface. No text on a card is --ink-muted.
for (const token of ["--ink", "--ink-secondary", "--change-added", "--change-removed"]) {
  check(token, "--surface-canvas", 4.5, "text on an external card");
}

// 3. Lines that carry meaning on the canvas. --stroke-muted draws none: it is the dock's disabled glyph.
const lineTokens = ["--ink-muted", "--change-added", "--change-removed"];
for (const token of lineTokens) {
  check(token, "--surface-canvas", 3, "line");
}

// 4. The palette. A boundary's tab writes the name in white on the color.
const paletteTokens = [
  "--palette-teal",
  "--palette-purple",
  "--palette-olive",
  "--palette-pink",
  "--palette-green",
  "--palette-slate",
];
for (const token of paletteTokens) {
  check("--surface-raised", token, 4.5, "boundary tab text");
  check(token, "--surface-canvas", 3, "boundary band and cluster square");
}

if (failed) {
  console.error("Color check failed. Adjust the tokens or update docs/design-guide.md.");
  process.exit(1);
}
console.log("Color check passed.");
