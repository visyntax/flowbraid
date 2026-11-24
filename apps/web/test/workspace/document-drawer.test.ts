import { createElement, createRef } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { DocumentDrawer } from "../../app/components/workspace/document-drawer";
import { resources } from "../../app/i18n/resources";

describe("document drawer's static accessibility contract", () => {
  for (const language of ["en", "ko"] as const) {
    for (const selected of [false, true]) {
      it.each([false, true])(
        `${language}: keeps ${selected ? "selection" : "document"} content readable with open=%s`,
        (open) => {
          const messages = resources[language].translation;
          const toggleLabel = selected
            ? messages.selectionPanelToggle
            : messages.documentPanelToggle;
          const label = selected ? messages.selectionPanel : messages.documentPanel;
          const html = renderToStaticMarkup(
            createElement(
              DocumentDrawer,
              {
                open,
                onOpenChange: () => {},
                toggleLabel,
                label,
                panelRef: createRef<HTMLElement>(),
              },
              createElement("p", null, "Readable document content"),
            ),
          );
          const button = html.match(/<button\b([^>]*)>([\s\S]*?)<\/button>/);
          expect(button?.[1]).toContain('type="button"');
          expect(button?.[1]).toContain(`aria-expanded="${open}"`);
          expect(button?.[1]).toContain('aria-controls="document-panel"');
          expect(button?.[2]).toContain(toggleLabel);
          expect(button?.[2]).toContain('aria-hidden="true"');
          const panel = html.match(/<aside\b([^>]*)>([\s\S]*?)<\/aside>/);
          expect(panel?.[1]).toContain('id="document-panel"');
          expect(panel?.[1]).toContain(`aria-label="${label}"`);
          expect(panel?.[1]).toContain('tabindex="-1"');
          expect(panel?.[1]).not.toMatch(/\b(?:inert|hidden|aria-hidden)\b/);
          expect(panel?.[2]).toContain("Readable document content");
          expect(html).not.toContain('role="dialog"');
          expect(html).not.toContain("aria-modal");
        },
      );
    }
  }
});
