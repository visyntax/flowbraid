import type { FlowDocument } from "../../src";

/**
 * Representative example: the order-to-notification flow. The environment, the point in time and
 * the notes on the scope, the basis and the open questions are assumptions made for the example.
 * `commercePlanExample` is the plan for it.
 */
export const commerceExample: FlowDocument = {
  format: "flowbraid",
  version: 1,
  name: "Commerce Event Flow",
  description: "주문 생성부터 알림 발송까지의 흐름",
  environment: "production",
  asOf: "2026-09-05",
  notes:
    "주문 발행, 청구·분석 구독, 알림 전달을 다룬다. 결제 승인 내부 흐름은 생략한다.\n\n운영 환경의 발행·구독·라우팅 설정을 확인했다.\n\n남은 질문\n- DLQ 메시지의 재처리 절차",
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
      description: "주문 생성/취소 이벤트",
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
      label: "메일 발송 API",
      description: "Notification Service가 SendGrid의 메일 발송 API를 호출한다",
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
  description: "주문 이벤트에 Kafka 토픽 v2를 더하고 Billing Service의 구독을 옮긴 흐름",
  environment: "production",
  asOf: "2026-11",
  status: "planned",
  notes:
    '주문 이벤트를 Kafka 토픽 v2로 옮기는 첫 단계다. Order Service가 v1과 v2를 함께 발행하고, Billing Service가 v2로 구독을 옮긴다. Analytics Service는 v1에 남는다.\n\nv2 계획은 팀 논의를 따른다. 지금의 흐름은 Commerce Event Flow 샘플이다. 두 샘플을 함께 가져오면 스냅샷 화면의 "다른 문서와 비교"에서 차이를 볼 수 있다.\n\n남은 질문\n- v1과 v2를 함께 발행하는 방식과 기간\n- Analytics Service의 v2 전환 시점',
  nodes: [
    ...commerceExample.nodes,
    {
      id: "orders-created-v2",
      type: "topic",
      platform: "kafka",
      name: "orders.created.v2",
      notes:
        "주문 금액과 통화 필드를 추가하기 위해 도입한다. Billing Service부터 구독을 옮기고, 모든 구독자가 옮긴 뒤 v1 토픽을 닫는다.",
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
      notes: "구독자가 모두 옮길 때까지 v1과 함께 발행한다. 함께 발행하는 방식은 정하지 않았다.",
    },
    {
      id: "orders-created-v2-subscribe-billing",
      from: "orders-created-v2",
      to: "billing-service",
      type: "subscribe",
      events: ["OrderCreated"],
      notes: "새 스키마 처리를 준비한 뒤 v1 구독을 끝내고 이 구독으로 옮긴다.",
    },
  ],
};
