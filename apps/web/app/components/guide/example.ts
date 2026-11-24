import type { FlowDocument, FlowEdge, FlowGroup, FlowNode } from "flowbraid";
import type { GuideContent } from "../../i18n/guide";

/**
 * The flow drawn at the top of the guide: a chain of nodes in array order, each edge joining a node
 * to the next one. The names and ids are the same in every language.
 */
export const exampleFlow: FlowDocument = {
  format: "flowbraid",
  version: 1,
  nodes: [
    { id: "order-service", type: "app", name: "Order Service" },
    { id: "order-events", type: "topic", name: "order-events", platform: "sns" },
    { id: "email-send", type: "queue", name: "email.send", platform: "sqs" },
    { id: "notification-service", type: "app", name: "Notification Service" },
  ],
  edges: [
    { id: "publish-order-events", from: "order-service", to: "order-events", type: "publish" },
    { id: "route-email-send", from: "order-events", to: "email-send", type: "route" },
    {
      id: "subscribe-notification",
      from: "email-send",
      to: "notification-service",
      type: "subscribe",
    },
  ],
};

/** The complete document shown as JSON in the guide; only its name is translated. */
export function exampleDocument(name: string): FlowDocument {
  return {
    format: "flowbraid",
    version: 1,
    name,
    nodes: [
      { id: "order-service", type: "app", name: "Order Service" },
      { id: "orders-created", type: "topic", name: "orders.created.v1", platform: "kafka" },
      { id: "billing-service", type: "app", name: "Billing Service" },
    ],
    edges: [
      {
        id: "publish-order-created",
        from: "order-service",
        to: "orders-created",
        type: "publish",
        events: ["OrderCreated"],
      },
      {
        id: "subscribe-billing",
        from: "orders-created",
        to: "billing-service",
        type: "subscribe",
        events: ["OrderCreated"],
      },
    ],
  };
}

/**
 * The elements the information levels section draws, and the document that holds them: an
 * external payment gateway with every optional property, a publish relationship, the boundary the
 * publishing application belongs to, and the cluster of the topic it publishes to. Names, ids and
 * values are the same in every language; `text` supplies the rest.
 */
export function levelsExample(text: GuideContent["levels"]["example"]) {
  const gateway = {
    id: "payment-gateway",
    type: "app",
    name: "Payment Gateway",
    platform: "stripe",
    external: true,
    // Deliberately names the cluster, which only channels join, so that the drawings show a
    // validation warning.
    cluster: "kafka-orders",
    description: text.gatewayDescription,
    notes: text.gatewayNote,
    links: [{ title: "Stripe API reference", url: "https://docs.stripe.com/api" }],
    tags: ["payments", "vendor", "tier-1", "pci"],
    metadata: { team: "payments", contract: "enterprise" },
  } satisfies FlowNode;
  const boundary = {
    id: "ordering",
    name: "Ordering",
    description: text.boundaryDescription,
    tags: ["team-orders"],
    metadata: { team: "orders" },
    color: "teal",
  } satisfies FlowGroup;
  const orderService = {
    id: "order-service",
    type: "app",
    name: "Order Service",
    boundary: boundary.id,
  } satisfies FlowNode;
  const cluster = {
    id: "kafka-orders",
    name: "kafka-orders",
    description: text.clusterDescription,
    metadata: { region: "ap-northeast-2" },
    color: "purple",
  } satisfies FlowGroup;
  const topic = {
    id: "orders-created",
    type: "topic",
    name: "orders.created.v1",
    platform: "kafka",
    cluster: cluster.id,
  } satisfies FlowNode;
  const request = {
    id: "orders-request-gateway",
    from: orderService.id,
    to: gateway.id,
    type: "request",
    label: text.requestLabel,
  } satisfies FlowEdge;
  const publish = {
    id: "publish-order-events",
    from: orderService.id,
    to: topic.id,
    type: "publish",
    events: ["OrderCreated", "OrderPaid", "OrderCancelled"],
    label: text.publishLabel,
    description: text.publishDescription,
    snippets: [
      {
        title: text.snippetTitle,
        language: "json",
        code: '{\n  "type": "OrderCreated",\n  "orderId": "ord_42…"\n}',
      },
    ],
    tags: ["team-orders"],
    metadata: { schema: "OrderEventV2" },
  } satisfies FlowEdge;
  const doc: FlowDocument = {
    format: "flowbraid",
    version: 1,
    nodes: [gateway, orderService, topic],
    edges: [request, publish],
    boundaries: [boundary],
    clusters: [cluster],
  };
  return { doc, gateway, orderService, topic, request, publish, boundary, cluster };
}
