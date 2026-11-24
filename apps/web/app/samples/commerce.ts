import type { FlowDocument } from "flowbraid";

/**
 * Representative example: the order-to-notification flow. The environment, the point in time and
 * the notes on the scope, the basis and the open questions are assumptions made for the example.
 * `commercePlanExample` is the plan for it.
 */
export const commerceExample: FlowDocument = {
  format: "flowbraid",
  version: 1,
  name: "Commerce Event Flow",
  description: "From order creation to sending notifications",
  environment: "production",
  asOf: "2026-09-05",
  notes:
    "Covers order publishing, the billing and analytics subscriptions, and notification delivery. The internals of payment authorization are left out.\n\nThe publish, subscribe and routing settings were checked in production.\n\nOpen questions\n- How to reprocess DLQ messages",
  nodes: [
    {
      id: "order-service",
      type: "app",
      name: "Order Service",
      tags: ["team-commerce"],
      links: [{ title: "Repository", url: "https://github.com/acme/order-service" }],
      position: { x: 0, y: 200 },
    },
    {
      id: "orders-created",
      type: "topic",
      platform: "kafka",
      name: "orders.created.v1",
      description: "Order created and cancelled events",
      metadata: { partitions: "12", retention: "7d", partitionKey: "orderId" },
      position: { x: 420, y: 200 },
    },
    {
      id: "billing-service",
      type: "app",
      name: "Billing Service",
      metadata: { consumerGroup: "billing-service-v1" },
      position: { x: 840, y: 100 },
    },
    {
      id: "analytics-service",
      type: "app",
      name: "Analytics Service",
      position: { x: 840, y: 300 },
    },
    {
      id: "order-events",
      type: "topic",
      platform: "sns",
      name: "order-events",
      position: { x: 420, y: 450 },
    },
    {
      id: "email-send",
      type: "queue",
      platform: "sqs",
      name: "email.send",
      position: { x: 840, y: 450 },
    },
    {
      id: "email-send-dlq",
      type: "queue",
      platform: "sqs",
      name: "email.send.dlq",
      position: { x: 840, y: 660 },
    },
    {
      id: "notification-service",
      type: "app",
      name: "Notification Service",
      position: { x: 1260, y: 450 },
    },
    {
      id: "sendgrid",
      type: "app",
      name: "SendGrid",
      external: true,
      position: { x: 1680, y: 450 },
    },
  ],
  edges: [
    {
      id: "order-service-publish-orders-created",
      from: "order-service",
      to: "orders-created",
      type: "publish",
      events: ["OrderCreated", "OrderCancelled"],
      snippets: [
        {
          language: "kotlin",
          code: 'kafkaTemplate.send("orders.created.v1", order.id, OrderCreated(order))',
        },
      ],
    },
    {
      id: "orders-created-subscribe-billing",
      from: "orders-created",
      to: "billing-service",
      type: "subscribe",
      events: ["OrderCreated"],
    },
    {
      id: "orders-created-subscribe-analytics",
      from: "orders-created",
      to: "analytics-service",
      type: "subscribe",
      events: ["OrderCreated", "OrderCancelled"],
    },
    {
      id: "order-service-publish-order-events",
      from: "order-service",
      to: "order-events",
      type: "publish",
      events: ["OrderCreated"],
    },
    {
      id: "order-events-route-email-send",
      from: "order-events",
      to: "email-send",
      type: "route",
      events: ["OrderCreated"],
      label: "SNS subscription",
    },
    {
      id: "email-send-route-dlq",
      from: "email-send",
      to: "email-send-dlq",
      type: "route",
      label: "maxReceiveCount=3",
    },
    {
      id: "email-send-subscribe-notification",
      from: "email-send",
      to: "notification-service",
      type: "subscribe",
    },
    {
      id: "notification-request-sendgrid",
      from: "notification-service",
      to: "sendgrid",
      type: "request",
      label: "Mail send API",
      description: "Notification Service calls the SendGrid mail send API",
      metadata: { protocol: "http" },
    },
  ],
};

/**
 * The plan for the representative example, a planned document: the flow once a v2 Kafka topic
 * carries the order events and Billing Service has moved its subscription to it, while Analytics
 * Service stays on v1. Every other element is the representative example's own, so comparing the
 * two shows the v2 topic, its publish and Billing Service's new subscription as added and the old
 * subscription as removed. The point in time and the notes are assumptions made for the example.
 */
export const commercePlanExample: FlowDocument = {
  format: "flowbraid",
  version: 1,
  name: "Commerce Event Flow v2",
  description:
    "The flow with a v2 Kafka topic for order events, with the Billing Service subscription moved to it",
  environment: "production",
  asOf: "2026-11",
  status: "planned",
  notes:
    'The first step in moving order events to a v2 Kafka topic. Order Service publishes to both v1 and v2, and Billing Service moves its subscription to v2. Analytics Service stays on v1.\n\nThe v2 plan follows the team discussion. The current flow is the Commerce Event Flow sample. Import both samples and use "Compare with another document" on the snapshot screen to see the differences.\n\nOpen questions\n- How and for how long to publish to both v1 and v2\n- When Analytics Service moves to v2',
  nodes: [
    ...commerceExample.nodes,
    {
      id: "orders-created-v2",
      type: "topic",
      platform: "kafka",
      name: "orders.created.v2",
      notes:
        "Introduced to add order amount and currency fields. Billing Service moves its subscription first, and the v1 topic closes once every subscriber has moved.",
      position: { x: 420, y: 0 },
    },
  ],
  edges: [
    ...commerceExample.edges.filter((edge) => edge.id !== "orders-created-subscribe-billing"),
    {
      id: "order-service-publish-orders-created-v2",
      from: "order-service",
      to: "orders-created-v2",
      type: "publish",
      events: ["OrderCreated", "OrderCancelled"],
      notes:
        "Published alongside v1 until every subscriber has moved. How to publish to both is not decided.",
    },
    {
      id: "orders-created-v2-subscribe-billing",
      from: "orders-created-v2",
      to: "billing-service",
      type: "subscribe",
      events: ["OrderCreated"],
      notes: "Once the new schema is handled, the v1 subscription ends and this one takes over.",
    },
  ],
};
