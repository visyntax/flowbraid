# Document format

A Flowbraid document is a lightweight event topology document. It records, in JSON, applications, message channels and data stores, and the message, write, read, request and influence relationships between them. Its purpose is to understand how a system flows and to discuss changes to it. This document sets the rules of the format and the principles for reading it. The implementation is described in the [core package](./architecture.md#core-package) section of architecture.md. The English specification for models that write documents ([flowbraid-format.md](../apps/web/public/flowbraid-format.md)) is a published document derived from this one.

## Purpose and scope

A document answers these questions.

- Which applications publish messages?
- Which topics or queues do the messages pass through?
- How do messages and data pass between channels and data stores?
- Which applications subscribe to them?
- Which applications write to which data stores, and which applications read them?
- Which applications send synchronous requests to other applications?
- Which components affect other components in ways that are not message flow, writes and reads, or requests?
- Which systems or environments group the applications and data stores, and which clusters group the channels?

A document may hold only the part of a system that serves its purpose. One business flow or area, such as "from order creation to sending notifications", can be the scope of a document. So that readers know the scope, record the area covered and the parts left out in the title, the description and the document's `notes`, and the environment the document is based on in `environment`. The reference rule that both ends of an Edge must be Nodes in the document applies to partial documents too.

### Rules and guidance

The meaning of structures, properties and relationships, and the validation conditions, are **rules**. Usage scenarios and conventions marked "recommended" are **guidance**: not following them does not change whether a document is valid.

## Core concepts

```text
Application --publish--> Topic / Queue --route (optional)--> Topic / Queue --subscribe--> Application
Application --write--> Data store --read--> Application
```

A Node is a component of the system.

- `app`: an application or a service
- `topic`: a pub/sub message channel (a Kafka topic, an SNS topic and so on)
- `queue`: a queue message channel (SQS, a RabbitMQ queue and so on)
- `store`: a data store that keeps data (PostgreSQL, Redis, S3, Elasticsearch and so on)

`topic` and `queue` together are called **channels**. Channel is not a Node type but a term of this document. A channel carries messages that pass through it, while a data store holds state that stays.

An Edge is a directed relationship between Nodes.

- `publish`: an app publishes messages to a channel
- `subscribe`: an app subscribes to a channel's messages
- `route`: the messages or data of a channel or a data store are forwarded to another channel or data store
- `write`: an app writes to a data store
- `read`: an app reads from a data store
- `request`: an app sends a synchronous request to another app
- `influence`: apart from message delivery, writes and reads, and requests, the state or changes of `from` affect `to`

A **boundary** groups applications and data stores into a unit the reader wants to tell apart, such as a system or an environment. A **cluster** groups channels into a unit the user wants to tell apart, such as one broker cluster. Neither is a Node. They record which boundary an application or a data store belongs to, and which cluster a channel belongs to.

### Design principles

- The core model is two arrays, `nodes` and `edges`. Event catalogs, API specifications and messaging operations data stay out of the graph.
- Boundaries (`boundaries`) and clusters (`clusters`) are auxiliary structures for reading applications, data stores and channels in groups. They do not change the meaning of Nodes and Edges.
- An application's role is not a type. Publisher and subscriber roles show in the connected Edges, and one app may subscribe and publish at the same time.
- Channels and data stores are Nodes of their own. The model expresses directly several publishers and subscribers sharing one channel, and several apps writing to and reading from one data store.
- A channel's shape (`type`) and its platform (`platform`) are separate. Data stores are not split into database, cache, bucket and index types either: `platform` names the product. A new platform never needs a new Node type.
- Event types are not Nodes. They are an Edge's `events`.
- Each type sets the direction of its Edges. Message relationships, writes and reads point the way the data flows, not the way control goes. Even when a Kafka consumer pulls, `subscribe` runs `topic → app`, and even when the app queries, `read` runs `store → app`. `request` runs from the side that asks to the side that answers, and `influence` from what affects to what is affected.
- Structure is separate from presentation. Position, color and shape do not affect meaning.
- The canvas and the code are two views of the same graph. A core relationship that one can express, the other can express too.

## Document structure

```json
{
  "format": "flowbraid",
  "version": 1,
  "name": "Commerce Event Flow",
  "description": "Event flow of the order and payment domain",
  "environment": "production",
  "asOf": "2026-10-14",
  "status": "applied",
  "notes": "Covers order publishing and notification delivery. The internals of payment authorization are left out.",
  "links": [],
  "metadata": {},
  "nodes": [],
  "edges": [],
  "boundaries": [],
  "clusters": []
}
```

| Property | Required | Type | Description |
| --- | --- | --- | --- |
| `format` | yes | string | Always `"flowbraid"` |
| `version` | yes | integer | The version of the data format, currently `1`. When it goes up: see Extension and versioning |
| `name` | no | string | The document's title |
| `description` | no | string | One short line |
| `environment` | no | string | The environment the document is based on, such as `production` |
| `asOf` | no | string | The point in time of the system the document draws. Free text, written as a date (`2026-10-14`) or a version (`v4.2`); its form is not validated |
| `status` | no | string | Whether the system the document draws is in place: `applied` (the default) or `planned`. See Planned documents |
| `notes` | no | string | Details in Markdown: what explains the document, such as the scope covered, the basis it was written from and the background |
| `links` | no | Link[] | Related external links. For Link, see Common properties |
| `metadata` | no | object | Extra information about the whole document. See Metadata |
| `nodes` | yes | Node[] | The Nodes |
| `edges` | yes | Edge[] | The Edges |
| `boundaries` | no | Boundary[] | The boundaries. See Boundaries |
| `clusters` | no | Cluster[] | The clusters. See Clusters |

## Identifiers

The `id` of a Node, an Edge, a boundary and a cluster follows these rules.

- It is unique within the document. Node IDs, Edge IDs, boundary IDs and cluster IDs are separate namespaces.
- It is case-sensitive and cannot be empty.
- The pattern `^[a-z0-9][a-z0-9._-]*$` is recommended. An ID of this form can be used as is in URL hashes and file names.
- Keep the ID when the display name (`name`) changes. The ID is a value for references, and the name is for people.

## Common properties

Nodes and Edges may both have these properties.

| Property | Type | Description |
| --- | --- | --- |
| `description` | string | One short line |
| `notes` | string | Details in Markdown |
| `snippets` | Snippet[] | Code snippets |
| `links` | Link[] | Related external links |
| `tags` | string[] | Strings for sorting and search |
| `metadata` | object | Extra information the core format does not have. See Metadata |

A Snippet has `title` (optional), `language` (optional; without it the code is plain text) and `code` (required). A Link has `title` (optional) and `url` (required, an absolute URL). The form of `url` is not validated. Code can also go in a code block in `notes`, but use `snippets` to handle it as structure.

## Node

| Property | Required | Applies to | Description |
| --- | --- | --- | --- |
| `id` | yes | all | See Identifiers |
| `type` | yes | all | `app`, `topic`, `queue`, `store` |
| `name` | yes | all | The display name |
| `platform` | no | all | For a channel, the messaging platform; for a data store, the storage product; for an application, the runtime platform or an external system's product name |
| `external` | no | all | `true` when the component is outside what the document owns and controls |
| `boundary` | no | `app`, `store` | The `id` of the boundary this application or data store belongs to. See Boundaries |
| `cluster` | no | `topic`, `queue` | The `id` of the cluster this channel belongs to. See Clusters |
| `position` | no | all | Presentation. See Presentation |
| Common properties | no | all | See Common properties |

- An app Node can be a publisher, a subscriber or both. Mark external partner systems and SaaS with `external: true`. Channels and data stores may use `external` too.
- On topic and queue Nodes, `type` is the shape of the channel and `platform` the platform that implements it. `topic` means pub/sub, and `queue` means a queue, or competing consumption. Platform-specific delivery details are not defined.
- A store Node is a place that keeps data, such as a database, a cache, object storage or a search index. In event flows a data store often sits in the middle of the path, so it is a Node of its own. Typical cases are a shared table that an application reads directly although another service owns it; a transactional outbox, where a service writes an order and the events to send in one transaction and change data capture (CDC) sends them to a topic; and a read model that receives events and updates a search index or a cache. The document decides whether a database instance, a schema, a table, a bucket or an index becomes one node; the unit that is meaningful to the flow is recommended. The structure inside a store (schemas, table lists, indexes) stays out of the core model, and goes in `notes` or `metadata` when needed.
- `platform` is free text. For channels, `kafka`, `sns`, `pubsub`, `pulsar`, `sqs`, `rabbitmq` and `activemq` are recommended; for data stores, `postgresql`, `mysql`, `dynamodb`, `mongodb`, `redis`, `s3` and `elasticsearch`. An application may name a runtime platform, such as `spring` or `lambda`, or an external system's product. Without a value, the platform is not specified.
- For channels and data stores, a `name` equal to the name on the real platform (the topic, queue, database, table, bucket or index name) is recommended.

## Edge

| Property | Required | Description |
| --- | --- | --- |
| `id` | yes | See Identifiers |
| `from` | yes | The ID of the Node the Edge starts at |
| `to` | yes | The ID of the Node the Edge ends at |
| `type` | yes | `publish`, `subscribe`, `route`, `write`, `read`, `request`, `influence` |
| `label` | no | A short user-defined string on the relationship |
| `events` | no | The list of Event type strings that flow over this Edge |
| Common properties | no | See Common properties |

| type | from | to | Meaning |
| --- | --- | --- | --- |
| `publish` | `app` | `topic`, `queue` | The app publishes to the channel |
| `subscribe` | `topic`, `queue` | `app` | The app consumes the channel's messages |
| `route` | `topic`, `queue`, `store` | `topic`, `queue`, `store` | The messages or data of a channel or a data store are forwarded to another channel or data store |
| `write` | `app` | `store` | The app writes to the data store |
| `read` | `store` | `app` | The app reads from the data store |
| `request` | `app` | `app` | The app sends a synchronous request to another app |
| `influence` | any | any | The state or changes of `from` affect `to` |

### events

Each value of `events` is a string that identifies an Event type, not a reference ID. It need not be unique in the document. When `events` is present, it holds one or more non-empty strings; an empty array is not allowed.

When `events` is left out, the document does not specify which Event types flow over the Edge. It means neither "all events" nor "no events". When several events flow through one channel but an app handles only some of them, its `subscribe` lists only the events it handles. `events` is for message relationships only (`publish`, `subscribe`, `route`). `write` and `read` access state, and `request` and `influence` do not deliver Events either. For a flow in which a data store's changes go out as events, put `events` on the `route` from the data store to the channel. Payload and schema information goes in `notes`, `snippets` or `metadata`.

### route

Use `route` when the intermediary that does the forwarding is not modeled as an `app` Node of its own. Typical cases are an SNS topic → SQS queue subscription, a queue → dead-letter queue, topic replication between clusters and a Kafka Connect bridge. Forwarding that involves a data store includes change data capture that sends a database's changes to a topic (CDC such as Debezium, data store → topic), a sink connector that moves a topic into a database, a search index or a bucket (topic → data store), a bucket's event notifications (S3 → queue), and a read replica or cross-region replication (data store → data store). Whether a separate process really exists is not the criterion. When the intermediary is an important component of the document, draw it as an `app` Node with relationships on both sides (`subscribe` and `publish`, `read` and `publish`, and so on); otherwise write it briefly as a `route`.

### write and read

**With `write`, an app writes to a data store; with `read`, an app reads from a data store.** The direction is the way the data flows. Even when the app starts the query, `read` runs data store → app, so following the arrows continues a data path through a data store just as through a topic. An app that reads and writes has both relationships.

| Description | Relationship |
| --- | --- |
| Ledger Service records payment ledger entries in the ledger table | Ledger Service --write--> ledger_entries |
| Ops Dashboard reads the ledger table that Ledger Service owns directly | ledger_entries --read--> Ops Dashboard |
| Inventory Service writes a stock change and the event to send in one transaction, and Debezium sends the change to a topic | Inventory Service --write--> inventory, inventory --route--> inventory.updated |

When a data store is in the boundary of the system that owns it, an app of another system that reads or writes the store directly shows as a `read` or `write` crossing the boundary (see Boundaries).

### request

**`from` asks and `to` answers.** A `request` is a synchronous request from one application to another, such as an HTTP, gRPC or GraphQL call. For webhooks and callbacks, the sender is the side that asks. Both ends are `app`, and a request never points back to the app itself. Request and reply messaging through a reply queue is `publish` and `subscribe`.

| Description | request direction |
| --- | --- |
| Order Service calls Payment Service's payment status API | Order Service → Payment Service |
| Notification Service calls SendGrid's mail send API | Notification Service → SendGrid |
| Stripe sends the payment result to Checkout Service's webhook | Stripe → Checkout Service |

Record the protocol, such as HTTP or gRPC, in `description` or `metadata` when needed.

### influence

**`from` affects and `to` is affected.** An `influence` expresses an effect that is neither message delivery, nor a write or a read, nor a request, such as a setting, a schema or load. Reading another service's table directly is not an influence but a data store `read`. For a dependency, first spell out who depends on whom, then read it in the direction of the influence.

| Description | influence direction |
| --- | --- |
| Billing Service interprets messages according to the order event schema that Order Service defines | Order Service → Billing Service |
| Ledger Service's nightly recalculation batch slows down the responses of its own query API | Ledger Service → Ledger Service |

Writing the party that depends and the nature of the influence in `label` and `description` is recommended.

### Multiple edges and relationship counts

Several Edges may share the same `from`, `to` and `type`; their `id`s tell them apart. When an app publishes several events to one channel, one Edge with several `events` is the recommended default, and an Edge per event is for events that need their own `snippets` or `notes`. The number of relationships is not limited. One app may receive an event and publish another.

## Boundaries

A boundary groups applications and data stores into a unit the reader wants to tell apart, such as a system or an environment. Each document decides the unit, such as a payment system or a production environment. An Edge that crosses a boundary can be read as a flow into or out of that unit.

```json
"boundaries": [
  { "id": "payments", "name": "Payments", "description": "The payment system that handles payment requests and authorization" }
]
```

| Property | Required | Type | Description |
| --- | --- | --- | --- |
| `id` | yes | string | See Identifiers |
| `name` | yes | string | The display name |
| `description` | no | string | One short line |
| `tags` | no | string[] | Strings for sorting and search |
| `metadata` | no | object | Extra information the core format does not have. See Metadata |
| `color` | no | string | The name of the palette color to draw the boundary with. See Presentation |

- An application or a data store belongs to a boundary by naming the boundary's `id` in its `boundary`. Each Node belongs to one boundary at most, and may belong to none.
- Only applications and data stores belong to boundaries. A `boundary` on a topic or a queue is a semantic warning, and the channel reads as belonging to no boundary.
- A data store usually goes in the boundary of the system that owns it. Then an app in another boundary that reads or writes the store directly shows as an Edge crossing the boundary.
- Boundaries do not contain other boundaries. A boundary without members is valid.
- A boundary records membership only. Edges within a boundary and Edges across it are read by the same rules.

## Clusters

A cluster groups channels into a unit the user wants to tell apart. The Kafka topics of one broker cluster (one set of bootstrap servers) are the typical case. Channels on platforms without clusters, such as SNS and SQS, are grouped by a unit the user chooses, such as an account or a region.

```json
"clusters": [
  { "id": "kafka-prod-1", "name": "kafka-prod-1", "description": "The production Kafka cluster that carries payment and settlement events" }
]
```

| Property | Required | Type | Description |
| --- | --- | --- | --- |
| `id` | yes | string | See Identifiers |
| `name` | yes | string | The display name |
| `description` | no | string | One short line |
| `tags` | no | string[] | Strings for sorting and search |
| `metadata` | no | object | Extra information the core format does not have, such as the bootstrap servers or the account and region that identify the cluster. See Metadata |
| `color` | no | string | The name of the palette color to draw the cluster with. See Presentation |

- A channel belongs to a cluster by naming the cluster's `id` in its `cluster`. A channel belongs to one cluster at most, and may belong to none.
- Only channels belong to clusters. A `cluster` on an application or a data store is a semantic warning, and the Node reads as belonging to no cluster.
- A cluster without channels is valid. One cluster may mix channels of different platforms.
- A cluster records membership only. Channels of the same cluster are not assumed to share settings or operations, and clusters and boundaries have no relationship to each other.

## Planned documents

A document draws one system at one point in time. The document's `status` says whether that system is actually in place.

| Value | Meaning |
| --- | --- |
| `applied` | Applied: the system drawn exists now. The default |
| `planned` | Planned: the document draws a plan that is not applied yet |

A document without `status` reads as `applied`. A value other than these two is a structural error. The `asOf` of a planned document reads as the target time at which the plan is applied.

Draw a plan as a planned document, a copy of the current document changed into the target shape, and read what appears and disappears by comparing the two documents. A plan in several steps is several planned documents. Components and relationships that go away are deleted from the document; when a record of them is needed, keep the document from before the deletion and compare with it. Write the reasons for the change, how the transition happens and what is still undecided in the `notes` of the document or of its elements.

`status` says only whether the system is applied. Whether the document matches the real system, or whether its author checked the content, is a separate matter.

## Metadata

Information the core format does not have goes in `metadata`, a JSON object. Keys are free, and each value is a string (`string`) or a list of strings (`string[]`). Empty strings and empty lists are values too. Write numbers and booleans as text, and put structured values such as objects in `snippets` (with language `json`).

```json
"metadata": {
  "partitions": "24",
  "retention": "14d",
  "consumerGroups": ["ledger-service-v3", "fraud-service"]
}
```

`metadata` does not change the core meaning that `Node.type`, `Node.boundary`, `Node.cluster`, `Edge.from`, `Edge.to`, `Edge.type` and `Edge.events` set. It may describe further meaning outside the core topology, such as platform-specific behavior, delivery conditions and operational constraints.

Consumer groups, event schemas and environments are not Node types. Write them in `metadata` or `notes` when needed, and write the environment the whole document is based on in the document's `environment`.

## Presentation

Position, size, color, icons, line shapes, zoom and the center of the view are presentation and do not change meaning. A document holds two presentation properties: a Node's `position` and a boundary's or a cluster's `color`.

```json
"position": { "x": 320, "y": 180 }
```

`position` is optional, and a document's meaning is complete without it. The position of a Node without one is undefined. Viewport state, such as the zoom or the center, stays out of the document.

The `color` of a boundary or a cluster is the name of the palette color to draw it with: one of `teal`, `purple`, `olive`, `pink`, `green` and `slate`. Boundaries and clusters share the palette. Blue and orange are the colors of comparison, so the palette leaves them out. `color` is optional; when it is missing or outside the palette, the screen picks the color. A value outside the palette gets a semantic warning. Color is an aid for telling boundaries and clusters apart: two groups in the same color do not mean the same thing, and a boundary and a cluster in the same color are not related because of it.

## Validation rules

Validation has three levels: structure, references and meaning. Structural errors and reference errors make a document invalid, and semantic violations are warnings. Validation checks only whether a document follows the representation rules. Whether it matches the real system, or whether every relationship is recorded, is not validated.

### Structural errors

| Condition | Code |
| --- | --- |
| The JSON text cannot be parsed | `invalid-json` |
| The document, a Node, an Edge, a boundary, a cluster, a Snippet, a Link or a `position` is not a JSON object | `invalid-type` |
| A required property is missing: the document's `format`, `version`, `nodes` and `edges`; a Node's `id`, `type` and `name`; an Edge's `id`, `from`, `to` and `type`; a boundary's or a cluster's `id` and `name`; a Snippet's `code`; a Link's `url`; a `position`'s `x` and `y` | `missing-property` |
| `format` is not `"flowbraid"`. The document's `status` is not one of its two values, a Node's `type` not one of its four, or an Edge's `type` not one of its seven | `invalid-value` |
| `version` is not an integer | `invalid-type` |
| `version` is not a supported version. The supported version is `1` | `unsupported-version` |
| A property has the wrong type: `name`, `description`, `environment`, `asOf`, `notes`, `label`, `platform`, `boundary`, `cluster` and `color` are strings; `tags` is string[]; `external` is a boolean; `position` is `{ x: number, y: number }`; `snippets` is Snippet[]; `links` is Link[]; `metadata` is a JSON object (not an array and not `null`) whose values are string or string[]; and `nodes`, `edges`, `boundaries` and `clusters` are arrays | `invalid-type` |
| A required string is empty, or `events` is an empty array or holds an empty string | `empty-value` |
| Two Nodes, two Edges, two boundaries or two clusters share an `id` | `duplicate-id` |

The required string properties (`id`, `name`, `from`, `to`, `code`, `url`) must not be empty: an empty ID cannot serve as a reference, and an empty name cannot be displayed. A structural error that the table does not list is reported with the code `invalid`.

### Reference errors

| Condition | Code |
| --- | --- |
| An Edge's `from` or `to` names a Node ID that does not exist | `unknown-node` |
| `from` and `to` are the same Node. Only `influence` allows it | `self-loop` |
| A Node's `boundary` names a boundary ID that does not exist | `unknown-boundary` |
| A Node's `cluster` names a cluster ID that does not exist | `unknown-cluster` |

### Semantic warnings

| Condition | Code |
| --- | --- |
| The Node types at an Edge's ends differ from the normal patterns in the Edge section. For example, `topic --publish--> app` probably means `subscribe` | `endpoint-pattern` |
| An Edge that is not a message relationship (`write`, `read`, `request`, `influence`) has `events` | `non-message-events` |
| A topic or a queue has a `boundary`. When it names a boundary that does not exist, only the reference error is reported | `channel-boundary` |
| An application or a data store has a `cluster`. When it names a cluster that does not exist, only the reference error is reported | `non-channel-cluster` |
| A boundary's or a cluster's `color` is a string outside the palette | `unknown-color` |

Semantic warnings do not change whether a document is valid.

### Unknown properties

A property the format does not define is not an error. Reading a document and serializing it again keeps its original value. This rule serves forward compatibility and extension. An unknown `type` value is a structural error: a new type comes with a new `version`.

### Validation result

The result of validation is a list of issues and whether the document is valid. Each issue has a `severity` (`error` or `warning`), a `code`, a JSON path (`path`), an English message and extra information for its code. A document with one error or more is invalid. When the structure is valid, the parsed document comes back even with reference errors, so that an editing screen can show where the errors are while it displays the rest. UI text translates an issue from its `code`, `path` and extra information.

## Interpretation principles

**What is not recorded.** A component or a relationship missing from a document is not therefore missing from the system. `external` means outside the document's ownership and control; it does not mark something as left out or unconfirmed. An Edge without `events` does not specify its Event types. An application or a data store without `boundary` was put in no boundary, and a channel without `cluster` in no cluster.

**Connection and causation.** Connected paths are clues for understanding the structure. The graph alone does not establish that an individual message actually took a path, or that a given input produced a given output. The same event name on several Edges does not by itself mean the same message, the same schema or one continuous processing flow. When that relationship needs explaining, leave the evidence in `notes`.

**Validation and the point in time.** Passing validation means that the document follows the representation rules. Whether it matches the real system is not validated. The default `status`, `applied`, does not guarantee either that the system was confirmed to be in place. `asOf` only says which point in time the document draws the system at; it does not guarantee that the document matches the system at that time. Without `asOf`, the point in time is unknown. Leave what the document was written from in `notes` and `links`.

As a document grows, readers must still be able to focus on the flow they care about. They must be able to look separately at the messages a given service receives and sends, at a given channel's publishers, subscribers and connected channels, and at the relationships that name a given event, and to compare the current document with a planned one to see what changes. When they look at one part, they must still be able to tell which part of the whole it is, and a relationship that is not visible at the moment is different from one that is not recorded. This document does not set the concrete screen layout.

## Extension and versioning

1. Do not break the meaning of existing Nodes and Edges.
2. When new information is not core topology, express it in `metadata` first. When many documents need it again and again, promote it to a formal property.
3. Add a new Node type only when it clearly needs to be a graph element of its own.
4. Add a new Edge type only when the existing seven types cannot express it well.
5. A new type or a change to the required properties raises `version`. New optional properties or recommended conventions do not.

The following are not defined yet. The current rules do not block them, and how to express them will be decided once their use cases are clear.

- **Connections outside the document**: marking that a Node has more connections outside this document. This is different from `external`; until it exists, write it as text in `description` or `notes`.
- **Multiple environments**: expressing several environments in one document. Until then, keep one document per environment and compare the documents to see the differences.
- **Actors**: starting points of a flow that are not apps, such as a person, a scheduler or an external trigger.

### Non-goals

- Kafka operations tooling: consumer lag, throughput, partition and broker state, ACLs, offsets and the like are not part of the core model.
- Execution tracing and automatic causal analysis: the format does not provide the processing history of individual messages, the order of execution, the causes of failures or a definitive judgment of the impact of a change.
- Event catalog: the format does not enforce ownership workflows, schema lifecycles, approval procedures or compatibility policies, and it does not replace a schema registry or event contracts.
- General diagramming: Nodes and Edges carry domain meaning. The format is not a model for placing boxes and lines freely.

## Examples

The sample documents are in `apps/web/app/samples/`, and the samples page shows them. They pass validation without warnings, except the settlement example's deliberate ones. Their environments, points in time, notes and plans are assumptions made for the examples.

`commerceExample` in `commerce.ts` is the representative example: the flow from order creation to sending notifications, with Kafka, SNS/SQS, a DLQ, an external system, a request relationship and code snippets. `commercePlanExample` is its planned document, which adds a v2 Kafka topic to that flow.

```text
Order Service
  |-- publish --> orders.created.v1 (Kafka)
  |                 |-- subscribe --> Billing Service
  |                 `-- subscribe --> Analytics Service
  `-- publish --> order-events (SNS)
                    `-- route --> email.send (SQS)
                                    |-- subscribe --> Notification Service
                                    `-- route --> email.send.dlq (SQS)

Notification Service --request--> SendGrid (external)
```

- **Current flow**: Billing Service and Analytics Service subscribe to the events Order Service publishes, and the SNS/SQS path delivers them to Notification Service.
- **Planned document**: its `status` is `planned`, and its `asOf` is the target time. Order Service also publishes to the v2 topic, and Billing Service ends its v1 subscription and subscribes to v2. Comparing the two documents shows the v2 topic with its publish and subscription as added, and Billing Service's v1 subscription as removed. Analytics Service stays on v1.
- **Limits of reading**: Notification Service's subscribe Edge has no `events`, so the Event types it consumes are not specified. A connected line alone does not establish what processing a given order event got, or that the mail was sent.
- **Further checks**: the open questions in the `notes` of the two documents (how to reprocess the DLQ, how and for how long to publish to v1 and v2 together, when Analytics Service moves to v2) are for later discussion.

`inventoryExample` in `inventory.ts` is a small example in which stock change events reach a search index. Inventory Service writes a stock change and the event to send to the inventory database in one transaction (an outbox), Debezium forwards the change to a Kafka topic (CDC, a data store → topic `route`), and Search Indexer subscribes to that topic and writes the search index. It also holds a request to an external warehouse system. No Node has a `position`, so it shows automatic layout.

`trackingExample` in `tracking.ts` is the tracking flow from shipment to the delivery notification. Every application has a `platform` (our own services name their runtime platform, and the carrier integrations their product), and some applications are external.

`settlementExample` in `settlement.ts` is a reading example: the flow from payment authorization to settlement, and the switch from the settlement batch to real-time settlement.

- It holds every optional property except the document's `status`, which the commerce planned document has.
- It shows patterns the other samples do not: parallel and bidirectional `request`s, an `influence` from a node to itself, two `subscribe` Edges from the same topic to the same app for two consumer groups, a data store that one application writes and another reads directly, boundaries for the payment and the settlement system, and a Kafka cluster.
- Three mistakes common in real documents are left in on purpose, so validation gives three warnings: the DLQ settlement.requests.dlq names the settlement boundary (`channel-boundary`), Ledger Service's parallel-write subscription is written as a `publish` Edge (`endpoint-pattern`), and the settlement boundary's `color` is `blue`, outside the palette (`unknown-color`).
