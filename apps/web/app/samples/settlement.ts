import type { FlowDocument } from "flowbraid";

/**
 * Example for reading a document at three levels of detail: the payment-to-settlement flow while a
 * settlement service takes over from a daily batch. Every optional property but the document's
 * status, which the commerce plan has, appears somewhere: the document's environment, point in
 * time, notes, links and metadata, and the elements' descriptions, notes, snippets, links, tags
 * and metadata, a list among the metadata values, an external system, parallel and bidirectional
 * requests, an influence self-loop, a publish edge with five events, two subscribe edges from the
 * same topic to the same application (two consumer groups), the ledger table the ledger service
 * writes and the dashboard reads directly, two boundaries for the payment and settlement systems
 * with the external system and the dashboard outside them, and the Kafka cluster the authorized
 * payments topic belongs to.
 *
 * Three problems are left in on purpose, the kind a real document accumulates: the dead-letter
 * queue names the settlement boundary, which channels do not join; the shadow ledger subscription
 * is written as a publish edge; and the settlement boundary names a color outside the palette.
 * Validation reports them as warnings, which the canvas, the peek and the panel show.
 * The environment, dates, notes and checklist are assumptions made for the example.
 */
export const settlementExample: FlowDocument = {
  format: "flowbraid",
  version: 1,
  name: "Payment Settlement Flow",
  description:
    "Payment authorization through settlement, and the switch from the settlement batch to real-time settlement",
  environment: "production",
  asOf: "2026-09-10",
  notes:
    "Covers publishing the payment authorization events, the ledger, risk and settlement subscriptions, and the reconciliation period between the settlement batch and the real-time settlement service. The refund approval procedure and sending settlement results to accounting are left out.\n\nThe topic and queue settings and the consumer groups were checked in production, and the settlement service was checked against the finance domain team's design document.\n\nOpen questions\n- How to reprocess messages in the settlement request DLQ\n- Whether to replace the Ops Dashboard's direct reads of the ledger table with API calls",
  links: [
    {
      title: "Settlement service design document",
      url: "https://wiki.acme.example/finance/settlement-service",
    },
    { title: "Runbook: settlement delays", url: "https://runbooks.acme.example/settlement/delay" },
  ],
  metadata: {
    checklist: [
      "Compare topic and queue settings",
      "Compare consumer groups",
      "Review the settlement service design document",
    ],
  },
  nodes: [
    {
      id: "stripe",
      type: "app",
      name: "Stripe",
      external: true,
      description: "Payment processor. Handles card authorization and capture",
      links: [{ title: "Stripe API reference", url: "https://docs.stripe.com/api" }],
      metadata: { vendor: "Stripe", contract: "enterprise" },
      position: { x: 0, y: 240 },
    },
    {
      id: "checkout-service",
      type: "app",
      name: "Checkout Service",
      boundary: "payments",
      description: "Creates payment requests and publishes the authorization results as events",
      notes:
        "Authorization results are published through the outbox table after the transaction commits. If Stripe takes longer than 3 seconds to respond, the payment waits in a pending state and the result arrives by webhook.\n\nRetry rules\n- Retries of the same payment keep the same paymentId.\n- Events are delivered at least once; subscribers drop duplicates by paymentId and eventId.\n\nWhat was checked\n- On 2026-09-10, the outbox relay settings and topic ACLs were checked in production.",
      snippets: [
        {
          title: "Publish the authorization result",
          language: "kotlin",
          code: 'outbox.enqueue(\n  topic = "payments.authorized.v1",\n  key = payment.id,\n  event = PaymentAuthorized(payment, authorizedAt = clock.now()),\n)',
        },
      ],
      links: [
        { title: "Repository", url: "https://github.com/acme/checkout-service" },
        {
          title: "Runbook: authorization delays",
          url: "https://runbooks.acme.example/checkout/auth-delay",
        },
      ],
      tags: ["team-payments", "tier-1"],
      metadata: { team: "payments", environment: "production" },
      position: { x: 420, y: 240 },
    },
    {
      id: "payments-authorized",
      type: "topic",
      platform: "kafka",
      name: "payments.authorized.v1",
      cluster: "kafka-prod-1",
      description: "Payment authorization, capture, decline, refund and chargeback events",
      notes:
        "The partition key is paymentId, so events for the same payment stay in order. The 14-day retention matches what ledger reprocessing needs.",
      snippets: [
        {
          title: "Topic settings",
          language: "yaml",
          code: "name: payments.authorized.v1\npartitions: 24\nreplication: 3\nconfig:\n  retention.ms: 1209600000\n  cleanup.policy: delete\n  min.insync.replicas: 2",
        },
      ],
      tags: ["team-payments", "shared-channel"],
      metadata: {
        partitions: "24",
        retention: "14d",
        partitionKey: "paymentId",
      },
      position: { x: 840, y: 240 },
    },
    {
      id: "fraud-service",
      type: "app",
      name: "Fraud Service",
      boundary: "payments",
      description: "Scores payment risk and learns chargeback patterns",
      links: [
        {
          title: "Runbook: risk score API latency",
          url: "https://runbooks.acme.example/fraud/latency",
        },
      ],
      tags: ["team-risk"],
      metadata: { team: "risk", consumerGroup: "fraud-service" },
      position: { x: 840, y: 0 },
    },
    {
      id: "ledger-service",
      type: "app",
      name: "Ledger Service",
      boundary: "settlement",
      description: "Records the payment ledger and totals the amounts to settle",
      notes:
        "Ledger writes are idempotent by eventId. A recalculation batch at 02:00 every day re-totals the previous day's ledger, and the query API slows down while it runs.",
      tags: ["team-finance", "tier-1"],
      metadata: { team: "finance", consumerGroup: "ledger-service-v3" },
      position: { x: 1260, y: 120 },
    },
    {
      id: "ledger-entries",
      type: "store",
      platform: "postgresql",
      name: "ledger_entries",
      boundary: "settlement",
      description: "Payment ledger table, owned by Ledger Service",
      metadata: { team: "finance" },
      position: { x: 1680, y: 120 },
    },
    {
      id: "ops-dashboard",
      type: "app",
      name: "Ops Dashboard",
      description: "Operations metrics dashboard. Reads the settlement ledger directly",
      metadata: { team: "platform" },
      position: { x: 1680, y: -120 },
    },
    {
      id: "settlement-batch",
      type: "app",
      name: "Settlement Batch",
      boundary: "settlement",
      description: "Daily settlement batch, being replaced by the real-time settlement service",
      notes:
        "Now that Settlement Service settles in real time, the batch only reconciles the settlement results. It shuts down once the two results have matched for a month; no date is set yet.\n\nOpen questions\n- How to re-settle after the batch shuts down\n\nWhat was checked\n- On 2026-08-28, the batch schedule and the reconciliation settings were checked.",
      tags: ["team-finance"],
      metadata: { team: "finance" },
      position: { x: 1260, y: 400 },
    },
    {
      id: "settlement-requests",
      type: "queue",
      platform: "sqs",
      name: "settlement.requests.fifo",
      description: "FIFO queue that carries captured payments to the settlement service",
      metadata: { fifo: "true", visibilityTimeout: "60s" },
      position: { x: 1260, y: 640 },
    },
    {
      id: "settlement-service",
      type: "app",
      name: "Settlement Service",
      boundary: "settlement",
      description: "Settles captured payments in real time",
      notes:
        "In phase 1 it only takes settlement requests from the queue, records them in the settlement ledger and reconciles them with the results of Settlement Batch. In phase 2 it takes over settlement payouts.",
      tags: ["team-finance"],
      metadata: { team: "finance" },
      position: { x: 1680, y: 640 },
    },
    {
      id: "settlement-requests-dlq",
      type: "queue",
      platform: "sqs",
      name: "settlement.requests.dlq",
      // Deliberate mistake: only applications and data stores belong to a boundary.
      boundary: "settlement",
      description: "Messages whose settlement request failed five times",
      position: { x: 1680, y: 860 },
    },
  ],
  edges: [
    {
      id: "checkout-publish-authorized",
      from: "checkout-service",
      to: "payments-authorized",
      type: "publish",
      events: [
        "PaymentAuthorized",
        "PaymentCaptured",
        "PaymentDeclined",
        "PaymentRefunded",
        "ChargebackOpened",
      ],
      description:
        "Publishes authorization, capture, decline and refund results and chargeback notices",
      snippets: [
        {
          title: "Event schema (excerpt)",
          language: "json",
          code: '{\n  "eventId": "evt_01J8…",\n  "type": "PaymentCaptured",\n  "paymentId": "pay_7f3…",\n  "amount": { "value": 42000, "currency": "KRW" },\n  "occurredAt": "2026-09-10T02:14:05Z"\n}',
        },
      ],
      tags: ["critical-path"],
      metadata: { schema: "PaymentEventV1" },
    },
    {
      id: "checkout-request-stripe",
      from: "checkout-service",
      to: "stripe",
      type: "request",
      label: "Payment authorization API",
      description: "Checkout Service calls the Stripe payment authorization API",
      notes:
        "When Stripe is down, authorization requests stay pending and recover through webhook redelivery. The 40-minute outage in 2026-06 delayed authorizations but lost no data.",
      links: [{ title: "Stripe status", url: "https://status.stripe.com" }],
      metadata: { protocol: "http" },
    },
    {
      id: "authorized-subscribe-ledger",
      from: "payments-authorized",
      to: "ledger-service",
      type: "subscribe",
      events: ["PaymentAuthorized", "PaymentCaptured", "PaymentRefunded"],
      description: "Handles only the authorizations, captures and refunds the ledger needs",
    },
    {
      id: "authorized-subscribe-ledger-shadow",
      from: "payments-authorized",
      to: "ledger-service",
      // Deliberate mistake: a subscription written as a publish edge, which runs the other way.
      type: "publish",
      events: [
        "PaymentAuthorized",
        "PaymentCaptured",
        "PaymentDeclined",
        "PaymentRefunded",
        "ChargebackOpened",
      ],
      label: "Ledger v2 parallel write",
      description:
        "Receives every payment event in a second consumer group and writes it in parallel to validate the new ledger schema",
      notes:
        "The validation runs for a month. If the two ledgers match, this subscription replaces the v3 one; if not, the parallel write stops.",
      metadata: { consumerGroup: "ledger-service-v4-shadow" },
    },
    {
      id: "authorized-subscribe-fraud",
      from: "payments-authorized",
      to: "fraud-service",
      type: "subscribe",
      events: ["PaymentAuthorized", "PaymentCaptured"],
      label: "Real-time risk score",
      description:
        "Updates the risk score right after a payment from authorization and capture events",
      notes:
        "The fraud-service consumer group receives these. An alert fires when processing lags more than 1 second. Refunds are not handled.",
    },
    {
      id: "authorized-subscribe-fraud-training",
      from: "payments-authorized",
      to: "fraud-service",
      type: "subscribe",
      events: ["PaymentDeclined", "ChargebackOpened"],
      label: "Risk model training",
      description:
        "The training pipeline receives decline and chargeback events in a separate consumer group",
      notes:
        "Its lag profile differs from real-time scoring, so it has its own consumer group, fraud-service-training. The training batch catches up on offsets once a day, so it has no lag alert.\n\nTwo subscriptions go from the same topic to the same app, so they are separate edges told apart by id.",
      metadata: { consumerGroup: "fraud-service-training" },
    },
    {
      id: "authorized-subscribe-batch",
      from: "payments-authorized",
      to: "settlement-batch",
      type: "subscribe",
      events: ["PaymentCaptured"],
      notes:
        "Ends together with the batch when the reconciliation period of Settlement Service is over.",
    },
    {
      id: "authorized-route-requests",
      from: "payments-authorized",
      to: "settlement-requests",
      type: "route",
      events: ["PaymentCaptured"],
      label: "Kafka Connect SQS sink",
      notes:
        "The Kafka Connect SQS sink connector sends only capture events to the queue. The connector is drawn as a route between channels rather than as an app of its own.",
      snippets: [
        {
          title: "Filter policy",
          language: "json",
          code: '{\n  "eventType": ["PaymentCaptured"]\n}',
        },
      ],
    },
    {
      id: "requests-subscribe-settlement",
      from: "settlement-requests",
      to: "settlement-service",
      type: "subscribe",
      events: ["PaymentCaptured"],
    },
    {
      id: "requests-route-dlq",
      from: "settlement-requests",
      to: "settlement-requests-dlq",
      type: "route",
      label: "maxReceiveCount=5",
    },
    {
      id: "checkout-request-fraud",
      from: "checkout-service",
      to: "fraud-service",
      type: "request",
      label: "Risk score API",
      description:
        "Checkout Service calls the Fraud Service risk score API before requesting a payment",
      metadata: { protocol: "grpc" },
    },
    {
      id: "fraud-request-checkout",
      from: "fraud-service",
      to: "checkout-service",
      type: "request",
      label: "Order lookup API",
      description: "Fraud Service uses the Checkout Service order lookup API to compute scores",
    },
    {
      id: "ledger-affects-ledger",
      from: "ledger-service",
      to: "ledger-service",
      type: "influence",
      label: "Nightly recalculation load",
      description: "The recalculation batch of Ledger Service slows its own query API",
    },
    {
      id: "ledger-write-entries",
      from: "ledger-service",
      to: "ledger-entries",
      type: "write",
      description: "Writes a ledger row for each payment event",
    },
    {
      id: "entries-read-dashboard",
      from: "ledger-entries",
      to: "ops-dashboard",
      type: "read",
      label: "Direct ledger table read",
      description: "Ops Dashboard reads the ledger_entries table owned by Ledger Service directly",
      notes: "Who fixes the dashboard queries when the ledger schema changes is not decided yet.",
    },
  ],
  boundaries: [
    {
      id: "payments",
      name: "Payments",
      description: "Payment system for payment requests, authorization and risk scores",
      tags: ["team-payments", "team-risk"],
      color: "teal",
    },
    {
      id: "settlement",
      name: "Settlement",
      description: "Finance system for the payment ledger and settlement",
      tags: ["team-finance"],
      metadata: { team: "finance" },
      // Deliberate mistake: blue is not in the palette, so the canvas picks the color.
      color: "blue",
    },
  ],
  clusters: [
    {
      id: "kafka-prod-1",
      name: "kafka-prod-1",
      description: "Production Kafka cluster that carries payment and settlement events",
      metadata: { bootstrapServers: "kafka-prod-1.acme.example:9092" },
      color: "olive",
    },
  ],
};
