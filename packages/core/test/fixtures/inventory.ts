import type { FlowDocument } from "../../src";

/**
 * Small example: the inventory service writes stock changes and the events to send to its
 * database in one transaction, change data capture forwards the events to a topic, and the search
 * indexer consumes them and writes the search index. The inventory service also calls the
 * external warehouse system. No node records a `position`, so the canvas lays the document out
 * automatically. The environment and the notes on the scope are assumptions made for the example.
 */
export const inventoryExample: FlowDocument = {
  format: "flowbraid",
  version: 1,
  name: "Inventory Sync",
  description: "재고 변경 이벤트가 검색 색인으로 전달되는 흐름",
  environment: "staging",
  notes:
    "재고 DB 변경의 CDC 전달과 검색 색인 갱신만 다룬다. 창고 시스템 내부 흐름은 생략한다. 내용은 예제를 위한 가정이다.",
  nodes: [
    {
      id: "warehouse-wms",
      type: "app",
      name: "Warehouse WMS",
      external: true,
      description: "창고 관리 시스템",
    },
    {
      id: "inventory-service",
      type: "app",
      name: "Inventory Service",
      tags: ["team-supply"],
    },
    {
      id: "inventory-db",
      type: "store",
      platform: "postgresql",
      name: "inventory",
      description: "재고 수량 테이블과 보낼 이벤트를 쌓는 아웃박스 테이블을 담는다",
      metadata: { team: "supply" },
    },
    {
      id: "inventory-updated",
      type: "topic",
      platform: "kafka",
      name: "inventory.updated",
      description: "재고 수량 변경 이벤트",
      metadata: { partitions: "6", retention: "3d" },
    },
    {
      id: "search-indexer",
      type: "app",
      name: "Search Indexer",
      metadata: { consumerGroup: "search-indexer" },
    },
    {
      id: "products-index",
      type: "store",
      platform: "elasticsearch",
      name: "products",
      description: "상품 검색 색인. 상품마다 재고 수량을 담는다",
    },
  ],
  edges: [
    {
      id: "inventory-request-wms",
      from: "inventory-service",
      to: "warehouse-wms",
      type: "request",
      label: "재고 조회 API",
      description: "Inventory Service가 Warehouse WMS의 재고 조회 API를 호출한다",
    },
    {
      id: "inventory-write-db",
      from: "inventory-service",
      to: "inventory-db",
      type: "write",
      label: "재고·아웃박스 행",
      description: "재고 수량 변경과 보낼 이벤트 행을 한 트랜잭션으로 쓴다",
    },
    {
      id: "db-route-updated",
      from: "inventory-db",
      to: "inventory-updated",
      type: "route",
      label: "Debezium CDC",
      events: ["StockChanged"],
      description: "Debezium이 아웃박스 테이블의 변경을 읽어 토픽으로 내보낸다",
    },
    {
      id: "updated-subscribe-search",
      from: "inventory-updated",
      to: "search-indexer",
      type: "subscribe",
      events: ["StockChanged"],
    },
    {
      id: "search-write-index",
      from: "search-indexer",
      to: "products-index",
      type: "write",
      description: "바뀐 재고 수량을 상품 문서에 반영한다",
    },
  ],
};
