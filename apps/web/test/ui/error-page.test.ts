import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ErrorPage } from "../../app/components/ui/error-page";
import { resources } from "../../app/i18n/resources";

describe("error pages without router or translation providers", () => {
  for (const locale of ["en", "ko"] as const) {
    for (const kind of ["not-found", "error"] as const) {
      it(`renders ${kind} in ${locale} with a native home link and one focusable main`, () => {
        const html = renderToStaticMarkup(createElement(ErrorPage, { locale, kind }));
        const messages = resources[locale].translation;
        expect(html.match(/<main\b/g)).toHaveLength(1);
        expect(html).toMatch(/^<main\b[^>]*id="main"[^>]*tabindex="-1"/);
        expect(html).toContain(
          `<h1>${kind === "not-found" ? messages.notFoundTitle : messages.errorTitle}</h1>`,
        );
        expect(html).toContain(
          renderToStaticMarkup(
            createElement(
              "p",
              null,
              kind === "not-found" ? messages.notFoundDescription : messages.errorDescription,
            ),
          ),
        );
        expect(html).toContain(`<a href="${locale === "ko" ? "/ko" : "/"}">${messages.home}</a>`);
        if (kind === "error") {
          expect(html).toContain("flowbraid");
          expect(html).toMatch(/<span\b[^>]*aria-hidden="true">\.<\/span>/);
        } else {
          expect(html).not.toContain("flowbraid");
        }
      });
    }
  }
});
