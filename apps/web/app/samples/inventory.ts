import type { FlowDocument } from "flowbraid";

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
  description: "How stock change events reach the search index",
  environment: "staging",
  notes:
    "Covers only the CDC delivery of inventory database changes and the search index updates. The internals of the warehouse system are left out. The content is an assumption made for the example.",
  nodes: [
    {
      id: "warehouse-wms",
      type: "app",
      name: "Warehouse WMS",
      external: true,
      description: "Warehouse management system",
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
      description: "Holds the stock quantity table and the outbox table of events to send",
      metadata: { team: "supply" },
    },
    {
      id: "inventory-updated",
      type: "topic",
      platform: "kafka",
      name: "inventory.updated",
      description: "Stock quantity change events",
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
      description: "Product search index, with the stock quantity of each product",
    },
  ],
  edges: [
    {
      id: "inventory-request-wms",
      from: "inventory-service",
      to: "warehouse-wms",
      type: "request",
      label: "Stock lookup API",
      description: "Inventory Service calls the Warehouse WMS stock lookup API",
    },
    {
      id: "inventory-write-db",
      from: "inventory-service",
      to: "inventory-db",
      type: "write",
      label: "Stock and outbox rows",
      description: "Writes the stock change and the event rows to send in one transaction",
    },
    {
      id: "db-route-updated",
      from: "inventory-db",
      to: "inventory-updated",
      type: "route",
      label: "Debezium CDC",
      events: ["StockChanged"],
      description: "Debezium reads changes to the outbox table and sends them to the topic",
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
      description: "Updates the product documents with the changed stock quantities",
    },
  ],
};
