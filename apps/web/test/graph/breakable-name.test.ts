import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { BreakableName } from "../../app/components/graph/breakable-name";

const render = (name: string) => renderToStaticMarkup(createElement(BreakableName, { name }));

describe("BreakableName", () => {
  it("adds a break opportunity after every dot, keeping the text intact", () => {
    expect(render("settlement.requests.fifo")).toBe("settlement.<wbr/>requests.<wbr/>fifo");
  });

  it("leaves names without dots, and a trailing dot, alone", () => {
    expect(render("Checkout Service")).toBe("Checkout Service");
    expect(render("orders.")).toBe("orders.");
    expect(render("a..b")).toBe("a.<wbr/>.<wbr/>b");
  });
});
