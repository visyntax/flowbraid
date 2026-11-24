import type { FlowDocument } from "flowbraid";

/** Small, positioned documents for checking grouped-label and keyboard peek placement. */
export const peekLabelGroupsExample: FlowDocument = {
  format: "flowbraid",
  version: 1,
  name: "Peek check 1 · Label groups",
  description: "Hover 1A and 1B, then 1C and 1D, to check that the peek avoids the label group.",
  notes:
    "The top pair is a two-way request relationship; the bottom pair is two subscriptions in the same direction. The peek first avoids the chips and direction headings of the same group. When there is not enough room, it avoids only the hovered chip.\n\nA made-up document for reviewing placement. Selecting another document and coming back restores the initial positions and the full view.",
  metadata: {
    steps: [
      "Close the document info panel and hover the top 1A and 1B chips in turn.",
      "Hover the bottom 1D chip and check that the peek does not cover the 1C chip above it either.",
      "Drag a node or zoom so the peek moves above, below or beside the chip, and compare.",
    ],
  },
  nodes: [
    { id: "checkout", type: "app", name: "Checkout Service", position: { x: 0, y: 0 } },
    { id: "fraud", type: "app", name: "Fraud Service", position: { x: 600, y: 0 } },
    {
      id: "payments",
      type: "topic",
      name: "payments.authorized.v1",
      platform: "kafka",
      position: { x: 0, y: 520 },
    },
    { id: "ledger", type: "app", name: "Ledger Service", position: { x: 600, y: 520 } },
  ],
  edges: [
    {
      id: "review-risk-query",
      from: "checkout",
      to: "fraud",
      type: "request",
      label: "1A · Risk score lookup",
      description:
        "Checkout Service checks the Fraud Service risk score before authorizing a payment. The heading and chip of the opposite relationship sit in the same group.",
      tags: ["top-group", "two-way"],
    },
    {
      id: "review-order-query",
      from: "fraud",
      to: "checkout",
      type: "request",
      label: "1B · Order history lookup",
      description:
        "Fraud Service looks at the Checkout Service order history when computing risk scores. Compare where the peek appears for this chip and for the 1A chip above.",
      tags: ["top-group", "two-way"],
    },
    {
      id: "review-ledger-main",
      from: "payments",
      to: "ledger",
      type: "subscribe",
      label: "1C · Main ledger write",
      events: ["PaymentAuthorized", "PaymentCaptured"],
      description:
        "The current ledger records payment authorizations and captures. It joins the same pair of nodes as 1D below.",
    },
    {
      id: "review-ledger-shadow",
      from: "payments",
      to: "ledger",
      type: "subscribe",
      label: "1D · Ledger v2 parallel write",
      events: [
        "PaymentAuthorized",
        "PaymentCaptured",
        "PaymentRefunded",
        "PaymentDeclined",
        "ChargebackOpened",
      ],
      description:
        "The new ledger processes events alongside the current one. Check that a peek with many events also avoids the upper chip of the same group when there is room.",
      tags: ["bottom-group", "parallel-run"],
    },
  ],
};

export const peekKeyboardFocusExample: FlowDocument = {
  format: "flowbraid",
  version: 1,
  name: "Peek check 2 · Keyboard focus",
  description:
    "Compare where the peek appears when hovering the 2A chip and when the same edge has Tab focus.",
  notes:
    "Three request relationships in the same direction. Check that hovering a chip and focusing its edge with the keyboard place the peek against the same chip.\n\nA made-up document for reviewing placement, comparing the peek positions for the keyboard and the mouse.",
  metadata: {
    steps: [
      "Close the document info panel, hover the topmost 2A chip and note where the peek appears.",
      "Move the mouse to an empty spot, then press Tab until an edge shows a focus ring.",
      "The label in the peek tells which relationship has focus. Check that the peek for 2A sits where the hover put it, then compare 2B and 2C with Tab and Shift+Tab.",
      "Escape closes the peek. If you moved nodes, select another document and come back to restore the initial layout.",
    ],
  },
  nodes: [
    { id: "order", type: "app", name: "Order Service", position: { x: 0, y: 0 } },
    { id: "policy", type: "app", name: "Policy Service", position: { x: 600, y: 0 } },
  ],
  edges: [
    {
      id: "review-price-policy",
      from: "order",
      to: "policy",
      type: "request",
      label: "2A · Price policy lookup",
      description:
        "Order Service consults the Policy Service price policy. Compare the hover position of this chip with the keyboard focus position of the same relationship.",
    },
    {
      id: "review-shipping-policy",
      from: "order",
      to: "policy",
      type: "request",
      label: "2B · Shipping policy lookup",
      description: "Order Service consults the shipping policy to decide delivery areas and fees.",
    },
    {
      id: "review-benefit-policy",
      from: "order",
      to: "policy",
      type: "request",
      label: "2C · Benefit policy lookup",
      description:
        "Order Service consults the benefit policy to decide discounts and reward points.",
    },
  ],
};
