import { createInstance } from "i18next";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { I18nextProvider } from "react-i18next";
import { expect, it } from "vitest";
import { PEEK_TAG_LIMIT } from "../../app/components/graph/peek";
import { InformationLevels, PEEK_TAGS } from "../../app/components/guide/information-levels";
import { guideContent } from "../../app/i18n/guide";
import { resources } from "../../app/i18n/resources";

async function render(language: "en" | "ko") {
  const i18n = createInstance();
  await i18n.init({ resources, lng: language, interpolation: { escapeValue: false } });
  const html = renderToStaticMarkup(
    createElement(
      I18nextProvider,
      { i18n },
      createElement(InformationLevels, { content: guideContent[language].levels }),
    ),
  );
  return { html, i18n };
}

it("draws as many peek tags as the peek shows", () => {
  expect(PEEK_TAGS).toBe(PEEK_TAG_LIMIT);
});

it.each(["en", "ko"] as const)(
  "numbers every part once on the %s drawings and in the lists",
  async (language) => {
    const { html } = await render(language);
    const { node, edge, boundary, cluster } = guideContent[language].levels;
    const levels = [
      node.canvas,
      node.peek,
      node.detail,
      edge.canvas,
      edge.peek,
      edge.detail,
      boundary.canvas,
      boundary.peek,
      boundary.detail,
      cluster.canvas,
      cluster.peek,
      cluster.detail,
    ];
    const rows = html.split(/(?=<div class="level(?: level-wide)?">)/).slice(1);
    expect(rows).toHaveLength(levels.length);
    rows.forEach((row, index) => {
      const count = Object.keys(levels[index]?.parts ?? {}).length;
      const expected = Array.from({ length: count }, (_, i) => i + 1);
      const pins = [...row.matchAll(/class="pin pin-\w+">(\d+)</g)].map(([, n]) => Number(n));
      const numbers = [...row.matchAll(/class="part-number" aria-hidden="true">(\d+)</g)].map(
        ([, n]) => Number(n),
      );
      expect(pins.toSorted((a, b) => a - b)).toEqual(expected);
      expect(numbers).toEqual(expected);
    });
  },
);

it("draws the boundary's member with its band, in the boundary and in the relationship", async () => {
  const { html } = await render("en");
  expect(html).toContain('<div class="boundary palette--teal region">');
  expect(html).toContain('<span class="boundary-tab palette--teal tab">Ordering');
  // Order Service is drawn twice, in the relationship and inside the boundary; the gateway is no
  // member.
  expect(html.split("in-boundary palette--teal")).toHaveLength(3);
});

it("draws the cluster's line on its channel, in the cluster and in the relationship", async () => {
  const { html } = await render("ko");
  // The topic is drawn twice with its line, in the relationship and in the cluster's canvas level.
  expect(html.split('class="node-cluster palette--purple')).toHaveLength(3);
  expect(html).toContain('<span class="node-cluster-name">kafka-orders</span>');
  const levels = html.split(/(?=<div class="level(?: level-wide)?">)/);
  // The cluster's levels come last: the channel's peek ends with the cluster, and the panel is the
  // cluster's.
  expect(levels[11]).toContain(
    '<p class="peek-group mark"><span class="color-swatch palette--purple" aria-hidden="true"></span>클러스터 kafka-orders<span class="pin pin-right">1</span></p>',
  );
  expect(levels[12]).toContain('<p class="panel-eyebrow">클러스터</p>');
  expect(levels[12]).toContain("<code>purple</code><span>채널 1개</span>");
  expect(levels[12]).toContain('<p class="panel-heading">채널</p>');
});

it.each(["en", "ko"] as const)(
  "writes the %s panel's metadata keys as written, as the panel does",
  async (language) => {
    const { html } = await render(language);
    // The node's detail is its third level.
    const panel = html.split(/(?=<div class="level(?: level-wide)?">)/)[3] ?? "";
    expect(panel).toContain(
      "<div><dt><code>team</code></dt><dd>payments</dd></div><div><dt><code>contract</code></dt><dd>enterprise</dd></div>",
    );
  },
);

it("draws the relationship's label under the panel title, as the panel shows it", async () => {
  const { html } = await render("en");
  // The levels are the node's three, then the relationship's: its panel is the sixth.
  const panel = html.split(/(?=<div class="level(?: level-wide)?">)/)[6] ?? "";
  const positions = ['class="panel-title"', 'class="panel-label"', 'class="panel-facts"'].map(
    (part) => panel.indexOf(part),
  );
  expect(positions.every((position) => position >= 0)).toBe(true);
  expect(positions).toEqual([...positions].sort((a, b) => a - b));
});

it.each(["en", "ko"] as const)(
  "hides the %s drawings and shows what validation reports",
  async (language) => {
    const { html, i18n } = await render(language);
    for (const drawing of [
      "card-drawing",
      "peek-drawing",
      "panel-drawing",
      "edge-drawing",
      "boundary-drawing",
    ]) {
      expect(html).toContain(`class="${drawing}" aria-hidden="true"`);
    }
    expect(html).toContain(
      `<section class="edge-scroll" aria-label="${guideContent[language].levels.edge.drawingLabel}">`,
    );
    const warning = i18n.t("issueNonChannelCluster");
    // The peek's first warning and the panel's list both carry it.
    expect(html.split(warning)).toHaveLength(3);
    expect(html).toContain('<span class="tag-more">+1</span>');
    expect(html).toContain('class="edge-count mark">3<');
  },
);
