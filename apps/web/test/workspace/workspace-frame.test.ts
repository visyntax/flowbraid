import { createInstance } from "i18next";
import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { I18nextProvider } from "react-i18next";
import { describe, expect, it } from "vitest";
import {
  SMALL_SCREEN_CANVAS_HEIGHT,
  SMALL_SCREEN_CANVAS_WIDTH,
  WorkspaceFrame,
} from "../../app/components/workspace/workspace-frame";
import { resources } from "../../app/i18n/resources";

async function render(children: ReactNode, language: "en" | "ko" = "en") {
  const i18n = createInstance();
  await i18n.init({ resources, lng: language, interpolation: { escapeValue: false } });
  return renderToStaticMarkup(createElement(I18nextProvider, { i18n }, children));
}

/** The shell's classes and the size notice's sentence. */
function read(html: string) {
  return {
    shell: html.match(/^<div class="([^"]*)"/)?.[1]?.split(" ") ?? [],
    notice: html.match(/<section class="workspace-notice"[^>]*>.*?<p>(.*?)<\/p>/)?.[1],
  };
}

describe("WorkspaceFrame", () => {
  it("keeps the workspace's sizes and notice by default", async () => {
    // biome-ignore lint/correctness/noChildrenProp: the frame's props type requires children, so createElement cannot take them as its third argument.
    const element = createElement(WorkspaceFrame, { list: "List", children: "Canvas" });
    const frame = read(await render(element));
    expect(frame.shell).toEqual(["workspace-shell"]);
    expect(frame.notice).toBe(resources.en.translation.unsupportedSize);
  });

  it("names the small screens' sizes in their own notice, in both languages", async () => {
    for (const language of ["en", "ko"] as const) {
      // biome-ignore lint/correctness/noChildrenProp: the frame's props type requires children, so createElement cannot take them as its third argument.
      const element = createElement(WorkspaceFrame, { smallScreens: true, children: "Canvas" });
      const frame = read(await render(element, language));
      expect(frame.shell).toEqual(["workspace-shell", "single", "small-screens"]);
      expect(frame.notice).toContain(`${SMALL_SCREEN_CANVAS_WIDTH}px`);
      expect(frame.notice).toContain(`${SMALL_SCREEN_CANVAS_HEIGHT}px`);
      expect(frame.notice).not.toBe(resources[language].translation.unsupportedSize);
    }
  });
});
