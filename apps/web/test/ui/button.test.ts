import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router";
import { describe, expect, it } from "vitest";
import { Button, LinkButton } from "../../app/components/ui/button";

describe("action and navigation semantics", () => {
  it("defaults to a non-submitting button and preserves explicit native attributes", () => {
    const action = renderToStaticMarkup(createElement(Button, null, "Back"));
    expect(action).toMatch(/^<button\b[^>]*type="button"/);
    const submit = renderToStaticMarkup(
      createElement(
        Button,
        { type: "submit", disabled: true, name: "intent", value: "save" },
        "Save",
      ),
    );
    expect(submit).toMatch(/^<button\b[^>]*type="submit"/);
    expect(submit).toContain('disabled=""');
    expect(submit).toContain('name="intent"');
    expect(submit).toContain('value="save"');
  });

  it("keeps a router link's destination, language and accessible name", () => {
    const html = renderToStaticMarkup(
      createElement(
        MemoryRouter,
        null,
        createElement(
          LinkButton,
          { to: "/ko/guide", lang: "ko", "aria-label": "안내 열기" },
          "안내",
        ),
      ),
    );
    expect(html).toMatch(/^<a\b/);
    expect(html).toContain('href="/ko/guide"');
    expect(html).toContain('lang="ko"');
    expect(html).toContain('aria-label="안내 열기"');
    expect(html).not.toContain('role="button"');
  });
});

describe("appearance", () => {
  it("applies the size's class, md when none is given", () => {
    const link = (size?: "lg" | "md" | "sm") =>
      renderToStaticMarkup(
        createElement(MemoryRouter, null, createElement(LinkButton, { to: "/app", size }, "Open")),
      );
    expect(link()).toContain('class="button primary md"');
    expect(link("lg")).toContain('class="button primary lg"');
    expect(link("sm")).toContain('class="button primary sm"');
  });
});
