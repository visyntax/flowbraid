import type { FlowDocument } from "../../src";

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
  description: "결제 승인부터 정산까지의 흐름과 정산 배치의 실시간 정산 전환",
  environment: "production",
  asOf: "2026-09-10",
  notes:
    "결제 승인 이벤트의 발행과 원장·위험·정산 구독, 정산 배치와 실시간 정산 서비스의 대조 기간을 다룬다. 환불 승인 절차와 정산 결과의 회계 전송은 생략한다.\n\n운영 환경의 토픽·큐 설정과 consumer group을 확인했고, 정산 서비스는 재무 도메인 팀의 설계 문서와 대조했다.\n\n남은 질문\n- 정산 요청 DLQ 메시지의 재처리 절차\n- Ops Dashboard의 원장 테이블 직접 조회를 API 호출로 대체할지",
  links: [
    {
      title: "정산 서비스 설계 문서",
      url: "https://wiki.acme.example/finance/settlement-service",
    },
    { title: "Runbook: 정산 지연 대응", url: "https://runbooks.acme.example/settlement/delay" },
  ],
  metadata: {
    checklist: ["토픽·큐 설정 대조", "consumer group 대조", "정산 서비스 설계 문서 확인"],
  },
  nodes: [
    {
      id: "stripe",
      type: "app",
      name: "Stripe",
      external: true,
      description: "결제 대행사. 카드 승인과 매입을 처리한다",
      links: [{ title: "Stripe API reference", url: "https://docs.stripe.com/api" }],
      metadata: { vendor: "Stripe", contract: "enterprise" },
      position: { x: 0, y: 240 },
    },
    {
      id: "checkout-service",
      type: "app",
      name: "Checkout Service",
      boundary: "payments",
      description: "결제 요청을 만들고 승인 결과를 이벤트로 발행한다",
      notes:
        "결제 승인 결과는 트랜잭션 커밋 뒤 outbox 테이블을 거쳐 발행한다. Stripe 응답이 3초를 넘기면 승인 대기 상태로 두고 웹훅으로 결과를 받는다.\n\n재시도 규칙\n- 같은 결제의 재시도는 같은 paymentId를 유지한다.\n- 이벤트는 최소 1회 전달이며, 구독자가 paymentId와 eventId로 중복을 제거한다.\n\n확인한 범위\n- 2026-09-10에 운영 환경의 outbox 릴레이 설정과 토픽 ACL을 대조했다.",
      snippets: [
        {
          title: "승인 결과 발행",
          language: "kotlin",
          code: 'outbox.enqueue(\n  topic = "payments.authorized.v1",\n  key = payment.id,\n  event = PaymentAuthorized(payment, authorizedAt = clock.now()),\n)',
        },
      ],
      links: [
        { title: "Repository", url: "https://github.com/acme/checkout-service" },
        {
          title: "Runbook: 승인 지연 대응",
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
      description: "결제 승인·매입·거절·환불과 지불 거절 이벤트",
      notes:
        "파티션 키가 paymentId이므로 같은 결제의 이벤트는 순서가 보장된다. 보관 기간 14일은 원장 재처리 요구에 맞춘 값이다.",
      snippets: [
        {
          title: "토픽 설정",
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
      description: "결제 위험 점수를 계산하고 지불 거절 패턴을 학습한다",
      links: [
        {
          title: "Runbook: 위험 점수 API 지연",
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
      description: "결제 원장을 기록하고 정산 대상 금액을 집계한다",
      notes:
        "원장 기록은 eventId 기준으로 멱등하다. 매일 02:00의 재계산 배치가 전날 원장을 다시 집계하며, 배치 중에는 조회 API 응답이 느려진다.",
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
      description: "결제 원장 테이블. Ledger Service가 소유한다",
      metadata: { team: "finance" },
      position: { x: 1680, y: 120 },
    },
    {
      id: "ops-dashboard",
      type: "app",
      name: "Ops Dashboard",
      description: "운영 지표 대시보드. 정산 원장을 직접 조회한다",
      metadata: { team: "platform" },
      position: { x: 1680, y: -120 },
    },
    {
      id: "settlement-batch",
      type: "app",
      name: "Settlement Batch",
      boundary: "settlement",
      description: "일 단위 정산 배치. 실시간 정산 서비스로 대체 중이다",
      notes:
        "Settlement Service가 실시간 정산을 시작해, 배치는 정산 결과 대조만 담당한다. 두 결과가 한 달간 일치하면 종료하며, 종료 시점은 정해지지 않았다.\n\n남은 질문\n- 배치 종료 뒤의 재정산 절차\n\n확인한 범위\n- 2026-08-28에 배치 일정과 정산 결과 대조 설정을 확인했다.",
      tags: ["team-finance"],
      metadata: { team: "finance" },
      position: { x: 1260, y: 400 },
    },
    {
      id: "settlement-requests",
      type: "queue",
      platform: "sqs",
      name: "settlement.requests.fifo",
      description: "매입 완료 결제를 정산 서비스로 전달하는 FIFO 큐",
      metadata: { fifo: "true", visibilityTimeout: "60s" },
      position: { x: 1260, y: 640 },
    },
    {
      id: "settlement-service",
      type: "app",
      name: "Settlement Service",
      boundary: "settlement",
      description: "매입 완료 결제를 실시간으로 정산한다",
      notes:
        "1단계에서는 정산 요청을 큐에서 받아 정산 원장에 기록만 하고, Settlement Batch의 결과와 대조한다. 2단계에서 정산 송금을 맡는다.",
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
      description: "정산 요청 처리에 5회 실패한 메시지",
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
      description: "승인·매입·거절·환불 결과와 지불 거절 통지를 발행한다",
      snippets: [
        {
          title: "이벤트 스키마 (발췌)",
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
      label: "결제 승인 API",
      description: "Checkout Service가 Stripe의 결제 승인 API를 호출한다",
      notes:
        "Stripe 장애 시 승인 요청은 대기 상태로 남고 웹훅 재전송으로 복구된다. 2026-06의 40분 장애에서 승인 지연 외의 데이터 손실은 없었다.",
      links: [{ title: "Stripe status", url: "https://status.stripe.com" }],
      metadata: { protocol: "http" },
    },
    {
      id: "authorized-subscribe-ledger",
      from: "payments-authorized",
      to: "ledger-service",
      type: "subscribe",
      events: ["PaymentAuthorized", "PaymentCaptured", "PaymentRefunded"],
      description: "원장 기록에 필요한 승인·매입·환불만 처리한다",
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
      label: "원장 v2 병행 기록",
      description:
        "새 원장 스키마를 검증하려고 모든 결제 이벤트를 두 번째 consumer group으로 받아 병행 기록한다",
      notes:
        "검증 기간은 한 달이다. 두 원장이 일치하면 v3 구독을 이 구독으로 바꾸고, 다르면 병행 기록을 멈춘다.",
      metadata: { consumerGroup: "ledger-service-v4-shadow" },
    },
    {
      id: "authorized-subscribe-fraud",
      from: "payments-authorized",
      to: "fraud-service",
      type: "subscribe",
      events: ["PaymentAuthorized", "PaymentCaptured"],
      label: "실시간 위험 점수",
      description: "승인·매입 이벤트로 결제 직후의 위험 점수를 갱신한다",
      notes:
        "consumer group fraud-service가 받는다. 처리 지연이 1초를 넘으면 경보가 울린다. 환불은 처리하지 않는다.",
    },
    {
      id: "authorized-subscribe-fraud-training",
      from: "payments-authorized",
      to: "fraud-service",
      type: "subscribe",
      events: ["PaymentDeclined", "ChargebackOpened"],
      label: "위험 점수 모델 학습",
      description: "거절·지불 거절 이벤트를 학습 파이프라인이 별도 consumer group으로 받는다",
      notes:
        "실시간 점수 계산과 처리 지연의 특성이 달라 consumer group을 fraud-service-training으로 분리했다. 학습 배치는 하루 한 번 오프셋을 따라잡으므로 지연 경보 대상이 아니다.\n\n같은 토픽에서 같은 앱으로 가는 구독이 둘이므로 Edge를 나누고 id로 구별한다.",
      metadata: { consumerGroup: "fraud-service-training" },
    },
    {
      id: "authorized-subscribe-batch",
      from: "payments-authorized",
      to: "settlement-batch",
      type: "subscribe",
      events: ["PaymentCaptured"],
      notes: "Settlement Service의 대조 기간이 끝나면 함께 종료한다.",
    },
    {
      id: "authorized-route-requests",
      from: "payments-authorized",
      to: "settlement-requests",
      type: "route",
      events: ["PaymentCaptured"],
      label: "Kafka Connect SQS sink",
      notes:
        "Kafka Connect의 SQS sink 커넥터로 매입 완료 이벤트만 큐로 보낸다. 커넥터를 독립 app으로 두지 않고 채널 간 전달로 표현했다.",
      snippets: [
        {
          title: "필터 정책",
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
      label: "위험 점수 조회 API",
      description: "Checkout Service가 결제 요청 전에 Fraud Service의 위험 점수 API를 호출한다",
      metadata: { protocol: "grpc" },
    },
    {
      id: "fraud-request-checkout",
      from: "fraud-service",
      to: "checkout-service",
      type: "request",
      label: "주문 조회 API",
      description: "Fraud Service가 점수 계산에 Checkout Service의 주문 조회 API를 사용한다",
    },
    {
      id: "ledger-affects-ledger",
      from: "ledger-service",
      to: "ledger-service",
      type: "influence",
      label: "야간 재계산 배치의 부하",
      description: "Ledger Service의 재계산 배치가 자신의 조회 API 응답 시간에 영향을 준다",
    },
    {
      id: "ledger-write-entries",
      from: "ledger-service",
      to: "ledger-entries",
      type: "write",
      description: "결제 이벤트마다 원장 행을 기록한다",
    },
    {
      id: "entries-read-dashboard",
      from: "ledger-entries",
      to: "ops-dashboard",
      type: "read",
      label: "원장 테이블 직접 조회",
      description: "Ops Dashboard가 Ledger Service 소유의 ledger_entries 테이블을 직접 읽는다",
      notes: "원장 스키마가 바뀌면 대시보드 쿼리를 누가 고칠지 아직 정하지 않았다.",
    },
  ],
  boundaries: [
    {
      id: "payments",
      name: "Payments",
      description: "결제 요청과 승인, 결제 위험 점수를 맡는 결제 시스템",
      tags: ["team-payments", "team-risk"],
      color: "teal",
    },
    {
      id: "settlement",
      name: "Settlement",
      description: "결제 원장 기록과 정산을 맡는 재무 시스템",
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
      description: "결제·정산 이벤트를 나르는 운영 Kafka 클러스터",
      metadata: { bootstrapServers: "kafka-prod-1.acme.example:9092" },
      color: "olive",
    },
  ],
};
