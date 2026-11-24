import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router";
import { describe, expect, it } from "vitest";
import { LanguageSwitch } from "../../app/components/ui/language-switch";
import { LocaleProvider } from "../../app/i18n/provider";

function render(entry: string, keepHash: boolean) {
  return renderToStaticMarkup(
    createElement(
      MemoryRouter,
      { initialEntries: [entry] },
      createElement(LocaleProvider, { locale: "en" }, createElement(LanguageSwitch, { keepHash })),
    ),
  );
}

const hrefs = (html: string) => [...html.matchAll(/href="([^"]*)"/g)].map(([, href]) => href);

describe("language switch", () => {
  it("renders the links hydration meets without the address's part from #", () => {
    // The prerendered share page cannot know the document after "#"; a first render that added it
    // would leave the built href in place after hydration.
    expect(hrefs(render("/share#json=%7B%7D", true))).toEqual(["/share", "/ko/share"]);
    expect(hrefs(render("/app/new#deflate=eJyrVg", true))).toEqual(["/app/new", "/ko/app/new"]);
  });

  it("links other pages to the same page in each language, or home from unknown paths", () => {
    expect(hrefs(render("/guide#edges", false))).toEqual(["/guide", "/ko/guide"]);
    expect(hrefs(render("/unknown", false))).toEqual(["/", "/ko"]);
  });
});
