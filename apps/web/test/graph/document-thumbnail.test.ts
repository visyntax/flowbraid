import type { FlowDocument } from "flowbraid";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import {
  buildCanvas,
  CANVAS_DIRECTION,
  placedPositions,
} from "../../app/components/graph/canvas-model";
import { DocumentThumbnail, thumbnailLayout } from "../../app/components/graph/document-thumbnail";
import { publicSamples } from "../../app/components/workspace/samples";

describe("document thumbnail", () => {
  it("frames every node and boundary of each sample in 16:10", () => {
    for (const { document } of publicSamples) {
      const { viewBox, nodes, regions } = thumbnailLayout(document);
      expect(viewBox.width / viewBox.height).toBeCloseTo(1.6, 9);
      expect(nodes).toHaveLength(document.nodes.length);
      for (const box of [...nodes, ...regions]) {
        expect(box.x).toBeGreaterThanOrEqual(viewBox.x);
        expect(box.y).toBeGreaterThanOrEqual(viewBox.y);
        expect(box.x + box.width).toBeLessThanOrEqual(viewBox.x + viewBox.width);
        expect(box.y + box.height).toBeLessThanOrEqual(viewBox.y + viewBox.height);
      }
    }
  });

  it("places the nodes and colors the boundaries as the canvas does", () => {
    for (const { document } of publicSamples) {
      const layout = thumbnailLayout(document);
      const positions = placedPositions(document, CANVAS_DIRECTION);
      for (const { node, x, y } of layout.nodes) {
        expect({ x, y }).toEqual(positions.get(node.id));
      }
      const canvas = buildCanvas(document, CANVAS_DIRECTION);
      expect(layout.regions.map(({ id, color }) => `${id} ${color}`)).toEqual(
        canvas.boundaries
          .filter((boundary) => boundary.members.length > 0)
          .map(({ id, color }) => `${id} ${color}`),
      );
    }
    // Settlement names blue, which is not in the palette, so the canvas draws its place's color.
    const settlement = thumbnailLayout(publicSamples[0].document);
    expect(settlement.regions.map(({ color }) => color)).toEqual(["teal", "purple"]);
  });

  it("leaves out self-loops and edges to missing nodes", () => {
    const doc: FlowDocument = {
      format: "flowbraid",
      version: 1,
      nodes: [
        { id: "order", type: "app", name: "Order" },
        { id: "orders", type: "topic", name: "orders" },
      ],
      edges: [
        { id: "publish", from: "order", to: "orders", type: "publish" },
        { id: "loop", from: "order", to: "order", type: "request" },
        { id: "missing", from: "order", to: "gone", type: "request" },
      ],
    };
    expect(thumbnailLayout(doc).edges.map(({ id }) => id)).toEqual(["publish"]);
  });

  it("is hidden from assistive technology and has no text", () => {
    const html = renderToStaticMarkup(
      createElement(DocumentThumbnail, { doc: publicSamples[0].document }),
    );
    expect(html).toMatch(/^<svg\b[^>]*aria-hidden="true"/);
    expect(html).not.toMatch(/<text\b|>[^<]+</);
  });
});
