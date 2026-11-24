import { readFileSync } from "node:fs";
import { isRecommendedId, validateDocument } from "flowbraid";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { CanvasFigure } from "../../app/components/home/canvas-figure";
import { homeFlow, homeFlowArrangements } from "../../app/components/home/example";
import { type FigureLayout, figureLayout } from "../../app/components/home/figure-layout";
import { LocaleProvider } from "../../app/i18n/provider";
import { resources } from "../../app/i18n/resources";

const wide = figureLayout(homeFlow, homeFlowArrangements.wide);
const narrow = figureLayout(homeFlow, homeFlowArrangements.narrow);
const STEPS = [1, 0.9, 0.8, 0.7, 0.62, 0.5, 0.4, 0.33];

type Point = { x: number; y: number };
type Box = { x: number; y: number; width: number; height: number };

function onBorder(point: Point, box: Box): boolean {
  const near = (a: number, b: number) => Math.abs(a - b) < 1e-9;
  const between = (value: number, low: number, high: number) =>
    value >= low - 1e-9 && value <= high + 1e-9;
  const inX = between(point.x, box.x, box.x + box.width);
  const inY = between(point.y, box.y, box.y + box.height);
  return (
    ((near(point.x, box.x) || near(point.x, box.x + box.width)) && inY) ||
    ((near(point.y, box.y) || near(point.y, box.y + box.height)) && inX)
  );
}

function card(layout: FigureLayout, id: string): Box {
  const found = layout.cards.find((each) => each.node.id === id);
  if (!found) throw new Error(`No card for ${id}`);
  return found;
}

describe("home canvas figure", () => {
  it("draws a valid document", () => {
    const result = validateDocument(homeFlow);
    expect(result.valid).toBe(true);
    expect(result.issues).toEqual([]);
    for (const element of [...homeFlow.nodes, ...homeFlow.edges]) {
      expect(isRecommendedId(element.id)).toBe(true);
    }
  });

  it("draws the whole flow wide, and narrow the publish with its two subscriptions", () => {
    expect(wide.cards.map(({ node }) => node.id)).toEqual(homeFlow.nodes.map(({ id }) => id));
    expect(wide.edges.map(({ edge }) => edge.id)).toEqual(homeFlow.edges.map(({ id }) => id));
    expect(wide.boundaries.map(({ group, color }) => `${group.id} ${color}`)).toEqual([
      "ordering teal",
    ]);
    expect(narrow.cards.map(({ node }) => node.id)).toEqual([
      "order-service",
      "orders-created",
      "billing-service",
      "notification-service",
    ]);
    expect(narrow.edges.map(({ edge }) => edge.type)).toEqual([
      "publish",
      "subscribe",
      "subscribe",
    ]);
    // Without its data store the region is not drawn; Order Service still wears the band.
    expect(narrow.boundaries).toEqual([]);
    expect(narrow.cards.map(({ band }) => band ?? "-")).toEqual(["teal", "-", "-", "-"]);
  });

  it("starts and ends every line on a card's border, with the chip at its middle", () => {
    for (const layout of [wide, narrow]) {
      for (const { edge, start, end, arrow, chip } of layout.edges) {
        expect(onBorder(start, card(layout, edge.from))).toBe(true);
        expect(onBorder(end, card(layout, edge.to))).toBe(true);
        expect(arrow[0]).toEqual(end);
        expect(chip).toEqual({ x: (start.x + end.x) / 2, y: (start.y + end.y) / 2 });
      }
    }
  });

  it("keeps the same margin around the drawing on every side", () => {
    for (const layout of [wide, narrow]) {
      const boxes: Box[] = [...layout.cards, ...layout.boundaries];
      expect(Math.min(...boxes.map(({ x }) => x))).toBe(28);
      expect(Math.min(...boxes.map(({ y }) => y))).toBe(28);
      expect(Math.max(...boxes.map(({ x, width }) => x + width))).toBe(layout.width - 28);
      expect(Math.max(...boxes.map(({ y, height }) => y + height))).toBe(layout.height - 28);
    }
  });

  it("switches arrangement and zoom where the stages fit, as its stylesheet says", () => {
    expect([wide.width, wide.height, narrow.width, narrow.height]).toEqual([988, 449, 544, 473]);
    const css = readFileSync(
      new URL("../../app/components/home/canvas-figure.module.css", import.meta.url),
      "utf8",
    );
    const rules = [
      ...css.matchAll(
        /@container \(width < ([\d.]+)rem\) \{\s*\.(wide|narrow) \{\s*(\w+): ([\w.]+);/g,
      ),
    ].map(([, below, stage, property, value]) => ({
      below: Number(below),
      stage,
      property,
      value,
    }));
    const expected = [
      ...STEPS.slice(1, 5).map((step, index) => ({
        below: (wide.width / 16) * (STEPS[index] ?? 1),
        stage: "wide",
        property: "zoom",
        value: String(step),
      })),
      { below: 40, stage: "wide", property: "display", value: "none" },
      ...STEPS.slice(1).map((step, index) => ({
        below: (narrow.width / 16) * (STEPS[index] ?? 1),
        stage: "narrow",
        property: "zoom",
        value: String(step),
      })),
    ];
    expect(rules.map(({ stage, property, value }) => `${stage} ${property} ${value}`)).toEqual(
      expected.map(({ stage, property, value }) => `${stage} ${property} ${value}`),
    );
    rules.forEach((rule, index) => {
      expect(rule.below).toBeCloseTo(expected[index]?.below ?? Number.NaN, 9);
    });
    // The wide stage fits at its last step wherever it shows, and the narrow one takes over at 40rem.
    expect((wide.width / 16) * 0.62).toBeLessThanOrEqual(40);
    expect(narrow.width / 16).toBeLessThanOrEqual(40);
  });

  it("is one image with a description, its drawing hidden and out of the Tab order", () => {
    for (const locale of ["en", "ko"] as const) {
      const html = renderToStaticMarkup(
        createElement(LocaleProvider, { locale }, createElement(CanvasFigure)),
      );
      expect(html).toMatch(/^<figure\b[^>]*role="img"/);
      expect(html).toContain(`aria-label="${resources[locale].translation.homeFigure}"`);
      const hiddenStages = html.match(/<div class="stage (wide|narrow)"[^>]*aria-hidden="true"/g);
      expect(hiddenStages).toHaveLength(2);
      expect(html).not.toMatch(/<(a|button|input)\b|tabindex/);
      expect(html).toContain(resources[locale].translation.publish);
    }
  });
});
