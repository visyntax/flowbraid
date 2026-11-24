import type { FlowDocument } from "flowbraid";

/**
 * The flow the home draws as a small canvas: an application in a boundary writes to its data store,
 * publishes to a topic and sends requests to an external service, and two applications subscribe
 * to the topic. The names and ids are the same in every language.
 */
export const homeFlow: FlowDocument = {
  format: "flowbraid",
  version: 1,
  nodes: [
    { id: "order-service", type: "app", name: "Order Service", boundary: "ordering" },
    {
      id: "orders-db",
      type: "store",
      name: "orders",
      platform: "postgresql",
      boundary: "ordering",
    },
    { id: "orders-created", type: "topic", name: "orders.created.v1", platform: "kafka" },
    { id: "stripe", type: "app", name: "Stripe", external: true },
    { id: "billing-service", type: "app", name: "Billing Service" },
    { id: "notification-service", type: "app", name: "Notification Service" },
  ],
  edges: [
    { id: "write-orders", from: "order-service", to: "orders-db", type: "write" },
    {
      id: "publish-orders-created",
      from: "order-service",
      to: "orders-created",
      type: "publish",
      events: ["OrderCreated", "OrderPaid"],
    },
    { id: "request-stripe", from: "order-service", to: "stripe", type: "request" },
    {
      id: "subscribe-billing",
      from: "orders-created",
      to: "billing-service",
      type: "subscribe",
      events: ["OrderPaid"],
    },
    {
      id: "subscribe-notification",
      from: "orders-created",
      to: "notification-service",
      type: "subscribe",
      events: ["OrderCreated", "OrderPaid"],
    },
  ],
  boundaries: [{ id: "ordering", name: "Ordering", color: "teal" }],
};

/** Top left corners of the cards, in canvas pixels at the default font size. */
export type Arrangement = Readonly<Record<string, readonly [x: number, y: number]>>;

/**
 * The home figure's two arrangements of the flow. The wide one draws all of it; the narrow one,
 * for figures narrower than 40rem, keeps the publish and the two subscriptions.
 */
export const homeFlowArrangements = {
  wide: {
    "order-service": [0, 138],
    "orders-db": [12, 318],
    "orders-created": [352, 52],
    stripe: [340, 268],
    "billing-service": [680, 40],
    "notification-service": [680, 236],
  },
  narrow: {
    "order-service": [132, 0],
    "orders-created": [144, 170],
    "billing-service": [0, 330],
    "notification-service": [264, 330],
  },
} satisfies Record<"wide" | "narrow", Arrangement>;
