import type { DocumentStatus, EdgeType, NodeType } from "flowbraid";
import type { Locale } from "./locales";

/**
 * One level of the information levels section: where it appears, then the parts its drawing
 * marks. The parts' order is the order of their numbers on the drawing and in the list.
 */
export type GuideLevel<Part extends string> = {
  where: string;
  parts: Record<Part, { term: string; text: string }>;
  note?: string;
};

/**
 * Long-form text of the guide page (/guide), per language. Short UI strings stay in resources.ts.
 * Strings may use `code` and **strong** inline markup, rendered by components/guide/inline.tsx.
 * The type keeps both languages on the same structure; keyed records must cover every value.
 */
export type GuideContent = {
  /** Document title, before " — Flowbraid". */
  pageTitle: string;
  description: string;
  heading: string;
  lead: string;
  intro: string;
  /** Label of the section list. */
  contents: string;
  example: { title: string; label: string; caption: string };
  nodes: {
    title: string;
    intro: string;
    kinds: Record<NodeType, { label: string; text: string }>;
    notes: readonly string[];
  };
  edges: {
    title: string;
    intro: string;
    tableLabel: string;
    caption: string;
    columns: { type: string; direction: string; meaning: string; example: string };
    rows: Record<EdgeType, { direction: string; meaning: string; example: string }>;
    influence: {
      title: string;
      body: string;
      from: string;
      to: string;
      figureLabel: string;
      rule: string;
    };
  };
  rules: { title: string; intro: string; items: readonly { title: string; text: string }[] };
  json: {
    title: string;
    intro: string;
    label: string;
    /** `name` of the example document; the rest of the document is the same in every language. */
    documentName: string;
    fields: readonly { term: string; text: string }[];
  };
  /**
   * Planned documents: what the document's `status` says, drawing a plan as a duplicate and
   * comparing the two, and snapshots for the states before a change.
   */
  planned: {
    title: string;
    intro: string;
    statuses: Record<DocumentStatus, string>;
    steps: readonly { title: string; text: string }[];
    note: string;
  };
  validation: {
    title: string;
    intro: string;
    steps: readonly { title: string; text: string }[];
    closing: readonly string[];
  };
  canvas: {
    title: string;
    intro: string;
    controlsTitle: string;
    /**
     * Where documents live: creating one, copying a sample into the workspace, saving, exporting
     * and importing files, snapshots, duplicating, and deleting.
     */
    documents: string;
    /** The dock, reading and editing modes, temporary moves and the drag lock. */
    modes: string;
    /**
     * What editing mode does: adding and editing nodes, their folded notes, snippets, links and
     * metadata, the discard question, the document's own fields, the whole document as JSON,
     * recorded moves, undo steps, deleting and the shortcuts.
     */
    editing: string;
    /** Relating nodes with the relationship tools, and editing a connection. */
    relationships: string;
    /**
     * How the canvas draws boundaries, and how editing mode assigns applications and data stores
     * to them, creates, edits and deletes them.
     */
    boundaries: string;
    /**
     * How a channel's card names its cluster, how a cluster is selected from the document panel,
     * and how editing mode assigns channels to clusters, creates, edits and deletes them.
     */
    clusters: string;
    documentPanel: string;
    /**
     * Comparing with a snapshot or another document: what the canvas draws and marks, the bar, the
     * list in the document panel and how a comparison ends.
     */
    comparison: string;
    size: string;
  };
  /**
   * The three levels of information (the canvas, the peek, the details panel), drawn for an
   * example node, relationship, boundary and cluster.
   */
  levels: {
    title: string;
    intro: string;
    stages: { canvas: string; peek: string; detail: string };
    node: {
      title: string;
      example: string;
      canvas: GuideLevel<"warning" | "kind" | "name" | "external">;
      peek: GuideLevel<"head" | "body" | "tags" | "extras">;
      detail: GuideLevel<"head" | "warnings" | "relationships" | "extras" | "tags" | "code">;
    };
    edge: {
      title: string;
      example: string;
      /** Name of the canvas drawing, which scrolls sideways on narrow screens. */
      drawingLabel: string;
      canvas: GuideLevel<"kind" | "count" | "label" | "line">;
      peek: GuideLevel<"head" | "body" | "events" | "tags" | "extras">;
      detail: GuideLevel<"head" | "endpoints" | "events" | "extras" | "tags" | "code">;
    };
    boundary: {
      title: string;
      example: string;
      canvas: GuideLevel<"region" | "tab" | "band">;
      peek: GuideLevel<"head" | "body" | "tags">;
      detail: GuideLevel<"head" | "members" | "tags" | "code">;
    };
    cluster: {
      title: string;
      example: string;
      canvas: GuideLevel<"line">;
      peek: GuideLevel<"line">;
      detail: GuideLevel<"head" | "members" | "tags" | "code">;
    };
    /** Text of the example elements that changes with the language; see `levelsExample`. */
    example: {
      gatewayDescription: string;
      gatewayNote: string;
      requestLabel: string;
      publishLabel: string;
      publishDescription: string;
      snippetTitle: string;
      boundaryDescription: string;
      clusterDescription: string;
    };
  };
  /**
   * Sharing a document as a link and embedding the share page: copying the link, reading it,
   * copying the document into one's own workspace, putting the page in an iframe and writing a
   * link without the app, then who can read a link.
   * The labels head the two code examples, which the page holds.
   */
  share: {
    title: string;
    intro: string;
    steps: readonly { title: string; text: string }[];
    embedLabel: string;
    scriptLabel: string;
    note: string;
  };
  /**
   * Writing a document with an AI model: the files the site serves for models, then giving a model
   * the rules, pasting the JSON it returns and opening the link it gives, then what validation
   * does not check. The page links the files.
   */
  ai: {
    title: string;
    intro: string;
    files: Record<"spec" | "llms", string>;
    steps: readonly { title: string; text: string }[];
    note: string;
  };
};

const en: GuideContent = {
  pageTitle: "Guide",
  description:
    "How a Flowbraid document records components, relationships and events, how to read it, and how to use the canvas.",
  heading: "Flowbraid guide",
  lead: "Applications, message channels and data stores are recorded as **nodes**, and the message flows, writes and reads, requests and influences between them as **edges**.",
  intro:
    "A document is built around two arrays, `nodes` and `edges`. This page explains the core syntax of a document and how to read and use the canvas.",
  contents: "Contents",
  example: {
    title: "One flow, from order to notification",
    label: "How messages travel from the order service to the notification service",
    caption:
      "**Publish → route between channels → subscribe.** The order service publishes to an SNS topic, the message is routed to an SQS queue, and the notification service consumes it. A `route` step is used only when it is needed.",
  },
  nodes: {
    title: "Four kinds of components",
    intro:
      "A node is an independent component of the system. `topic` and `queue` together are called **channels**.",
    kinds: {
      app: {
        label: "Application",
        text: "A service or application. It publishes or subscribes to messages and writes or reads data, in any combination.",
      },
      topic: {
        label: "Pub/sub message channel",
        text: "A channel that many publishers and subscribers can share, such as a Kafka topic or an SNS topic.",
      },
      queue: {
        label: "Queue message channel",
        text: "A queue or competing-consumer channel, such as SQS or a RabbitMQ queue.",
      },
      store: {
        label: "Data store",
        text: "A place that keeps data, such as a database, a cache, a storage bucket or a search index: PostgreSQL, Redis, S3 or Elasticsearch.",
      },
    },
    notes: [
      '**Shape and platform are separate.** `type: "topic"` is the shape of the channel and `platform: "kafka"` is its implementation; a data store names its product the same way, as in `platform: "postgresql"`. A new platform never needs a new node type.',
      "**Components outside the document are marked `external`.** Set `external: true` on a partner system or SaaS that is outside your ownership and control. It does not mean omitted or unverified.",
      "**Applications and data stores can be grouped into boundaries.** List the units you want to tell apart, such as a payment system or a production environment, in the document's `boundaries`, and give an application or a data store the boundary's ID in `boundary`. Each belongs to one boundary at most, and topics and queues belong to none. An edge that crosses a boundary reads as flow into or out of that unit, such as another system reading a data store directly.",
      "**Channels can be grouped into clusters.** List the units you want to tell channels apart by, such as the topics of one broker cluster or the queues of one account and region, in the document's `clusters`, and give a topic or queue the cluster's ID in `cluster`. A channel belongs to one cluster at most, and applications and data stores belong to none. Boundaries and clusters pick their `color` from the same palette.",
    ],
  },
  edges: {
    title: "Seven kinds of relationships",
    intro:
      "An edge points from `from` to `to`. For a message, a write or a read, the arrow is the way the data flows; for a request, it runs from the application that sends it to the one that answers it; for influence, from what affects to what is affected.",
    tableLabel: "Relationship types. The table scrolls sideways on narrow screens.",
    caption: "The expected endpoints of each relationship",
    columns: {
      type: "Relationship",
      direction: "Direction",
      meaning: "Meaning",
      example: "Example",
    },
    rows: {
      publish: {
        direction: "app → channel",
        meaning: "Publishes messages",
        example: "Order service → Kafka topic",
      },
      subscribe: {
        direction: "channel → app",
        meaning: "Subscribes to and consumes messages",
        example: "Kafka topic → billing service",
      },
      route: {
        direction: "between channels and data stores",
        meaning: "Forwards messages or data to another channel or data store",
        example: "SNS topic → SQS queue",
      },
      write: {
        direction: "app → data store",
        meaning: "Writes data to a data store",
        example: "Order service → orders DB",
      },
      read: {
        direction: "data store → app",
        meaning: "Reads data from a data store",
        example: "Orders DB → report service",
      },
      request: {
        direction: "app → app",
        meaning: "Sends a synchronous request to another application",
        example: "Order service → payment service",
      },
      influence: {
        direction: "any node → any node",
        meaning: "State or changes affect the target",
        example: "Order service → billing service",
      },
    },
    influence: {
      title: "Read influence as “who affects whom”",
      body: "If the billing service parses order events by the schema the order service defines, a change to that schema affects the billing service.",
      from: "Order Service",
      to: "Billing Service",
      figureLabel: "Influence points from Order Service to Billing Service",
      rule: "**From the side that affects to the side that is affected.** Calling another application's API is a request instead, drawn from the caller to the application it calls, and reading another service's table directly is a read, drawn from that data store to the reader.",
    },
  },
  rules: {
    title: "Six rules for reading the syntax",
    intro:
      "So that even a small graph reads the same way, components and relationships have distinct roles.",
    items: [
      {
        title: "Event types belong on the edge",
        text: 'Record them on the edge, as in `events: ["OrderCreated"]`. An event name is a string, not a reference id, and one edge can carry several types.',
      },
      {
        title: "Omitting events means “not specified”",
        text: "It does not mean all events or no events. When the list is present it needs at least one non-empty string, and only `publish`, `subscribe` and `route` edges carry it.",
      },
      {
        title: "Publishers and subscribers are defined by their edges",
        text: "One `app` can receive a message and publish another. Even when a Kafka consumer pulls, the subscription runs `topic → app`, as a read runs `store → app`.",
      },
      {
        title: "route keeps a forwarding step short",
        text: "Use it when the forwarding party, such as an SNS subscription, a Kafka Connect connector or a database's change data capture, is not modeled on its own. If that party matters, make it an `app` and connect it to both sides.",
      },
      {
        title: "Layout never changes meaning",
        text: "Position, color and shape are presentation. `position` and the `color` of a boundary or a cluster are optional, and a document without coordinates or colors is complete. The canvas and the code show the same graph.",
      },
      {
        title: "Extra information supports the core relationships",
        text: "Add evidence, code and operational details with `notes`, `snippets` and `metadata`. They never change the node type, the direction, the relationship type or the events. Values in `metadata` are text or lists of text.",
      },
    ],
  },
  json: {
    title: "Written as JSON",
    intro:
      "The order service publishes `OrderCreated` to a Kafka topic and the billing service subscribes to it. The example below is a complete Flowbraid document on its own.",
    label: "Order → topic → billing",
    documentName: "Order event flow",
    fields: [
      {
        term: "format / version",
        text: "The format name is `flowbraid` and the supported version is `1`.",
      },
      { term: "nodes", text: "Every node needs an `id`, a `type` and a `name`." },
      { term: "edges", text: "Every edge needs an `id`, a `from`, a `to` and a `type`." },
      {
        term: "id",
        text: "Node ids are unique among nodes and edge ids among edges. `from` and `to` refer to node ids in the same document.",
      },
      {
        term: "environment / asOf",
        text: "Optional: the environment and the point in time the document describes, such as `production` and `2026-10-14` or `v4.2`. Besides its `name` and `description`, a document can carry `notes`, `links` and `metadata` too.",
      },
      {
        term: "status",
        text: "Optional: `planned` for a plan not applied to the system yet (see planned documents). Without it, or with `applied`, the document draws the system as it is.",
      },
    ],
  },
  planned: {
    title: "Planned documents",
    intro:
      "A document draws one system at one point in time. Its `status` says whether that system is in place yet; a document without a `status` is applied.",
    statuses: {
      planned:
        "A plan not applied to the system yet. Its `asOf` is when the plan should land. The document list, the bar in a narrow window and the document panel mark it “Planned”.",
      applied: "The system as it is, and the default. It carries no mark.",
    },
    steps: [
      {
        title: "Draw a copy",
        text: "Open the document as it is now, press the clock button at the top of the document panel, then “Duplicate document”. Tick “Planned” in the dialog, create the copy, and draw the plan in it: add what will come and delete what will go.",
      },
      {
        title: "Compare the two",
        text: "In the snapshots view of either document, press “Compare” beside the other one. When only one of them is planned, that one is the later side, so what the plan adds shows as added and what it drops as removed, on the canvas and in the document panel. Between two applied or two planned documents, the one you pick is the earlier side. A copy keeps the layout of the document it came from, so the two line up on the canvas.",
      },
      {
        title: "Earlier states are snapshots",
        text: "To keep a document as it was before a change, take a snapshot, and later compare it with the current document. A snapshot can also become a new document.",
      },
    ],
    note: "A plan in several steps is several planned documents. Write why and how the change happens, and what is still open, in the `notes` of the document or of its elements.",
  },
  validation: {
    title: "Where validation ends and interpretation begins",
    intro:
      "Validation runs in three steps: structure, references, then semantics. Errors make the document invalid; semantic warnings do not change its validity.",
    steps: [
      {
        title: "Structure · errors",
        text: "Required properties, value types, the supported version, and duplicate node, edge, boundary or cluster ids.",
      },
      {
        title: "References · errors",
        text: "Both ends of an edge must exist in the document, and so must the boundaries and clusters that nodes name. Only `influence` may point back to the same node.",
      },
      {
        title: "Semantics · warnings",
        text: "The relationship type against its endpoint types, `events` on relationships other than `publish`, `subscribe` and `route`, topics or queues in a boundary, applications or data stores in a cluster, and colors outside the palette.",
      },
    ],
    closing: [
      "**A document records the connection structure of a system and what it means.**",
      "A connected line does not prove that a particular message traveled that path, or that a given input produced a given output. The same event name does not guarantee the same message or schema.",
      "A relationship missing from the document is not proof that it does not exist, and passing validation does not guarantee a match with the running system. Record the environment and the point in time the document describes in `environment` and `asOf`, and what it covers and on what basis in its `notes`.",
    ],
  },
  canvas: {
    title: "Reading and using the canvas",
    intro:
      "The workspace and the samples page draw a document as a graph. Positions and zoom never change what the document means. Zoom and positions moved in reading mode are screen state; editing mode records node positions in the document. For multiple relationships between the same nodes, chips from top to bottom correspond to lines from top to bottom (left to right for vertical lines). This order is preserved when you move nodes. For self-loops, the upper chip corresponds to the upper curve.",
    controlsTitle: "Controls",
    documents:
      "Your documents are saved in this browser only. To start, press “New document” in the empty workspace, or the + beside the list's title, and give the document a name and a description if you like: an empty document opens in editing mode. You can also pick a sample on the samples page and press “Copy to my workspace” to add a copy and open it. Samples are read-only, and copying the same sample again adds another copy. “Copy to my workspace” on a share page adds a shared document the same way (see sharing and embedding below). Your documents do not appear in other browsers or on other devices, and clearing the browser's site data removes them. To keep a document outside the browser or move it to another one, press the download button at the top of the document panel to save it as a JSON file; in the other browser, press the import button beside the list's title (“Import a file” in the empty workspace) and pick the file. Only valid Flowbraid documents are imported, each as a new document, and a dialog says why when a file cannot be. To keep the document as it is now in this browser, press the clock button at the top of the document panel, then “Take snapshot”; a name is optional, and without one the time it was taken shows instead. A snapshot's “Compare with current” shows what has been added, removed or changed since then, on the canvas and in the document panel (see comparing below). The pencil renames a snapshot and the trash deletes it. “Duplicate document” in the same view copies the document as it is now into a new one, and the sheets beside a snapshot make a new document from it; the new document opens with no snapshots of its own. Below the snapshots, “Compare” beside another document compares the two (see planned documents). Snapshots stay in this browser: exporting and importing leave them out. Opening the workspace again shows the document you viewed last. In a narrow window, a bar above the canvas shows the open document; press it to slide the list down over the canvas, where you can pick another one or make a new one. To delete a document, press the trash button on the selected document in the list, or on the bar in a narrow window, and confirm; its snapshots go with it, and a deleted document cannot be restored.",
    modes:
      "The dock at the bottom of the canvas switches between reading and editing. Reading never changes the document: nodes you drag or move with the arrow keys go back to their places when you press “Restore layout”, switch modes or open the document again. “Lock dragging” keeps the nodes in place while reading, and the browser remembers it. In editing mode the canvas gets a border, and the dock holds the select tool, the node tools, the relationship tools, Undo and Redo. A reload starts in reading mode. On the samples page the dock holds only “Lock dragging” and “Restore layout”.",
    editing:
      "In editing mode, the node tools in the dock add an application, a topic or a queue, or a data store. Topics and queues share a slot that shows the one chosen last; its ▾ lists both. Press a tool and a dashed outline of the node follows the pointer, then click where the node goes. Escape or pressing the tool again puts the select tool back. Pressed with the keyboard, a tool places the node in the middle of the canvas. A dialog asks for the name first, and the ID follows the name. To change a node, double-click it, press Enter on the selected node, or press the pencil above it: the dialog edits its name, platform, external flag, boundary (applications and data stores) or cluster (topics and queues), ID, description and tags, and topics and queues can switch kinds. Below the tags, notes, code snippets, links and metadata are folded into rows that sum up what each holds; open a row to edit it. Code keeps its spaces, and metadata is written as a JSON object whose values are text or lists of text. Nothing changes until you save, and a save is one undo step; changing the ID also updates the connections that point at the node. If you press Escape or Cancel after changing something, the dialog asks before discarding the changes. With nothing selected, the pencil at the top of the document panel changes the document's name, description, environment, point in time (“As of”) and whether it is planned, with its notes, links and metadata folded as a node's are. To edit the whole document as JSON, press “Edit document code” at the top of that dialog, or open “View code” with nothing selected and press the pencil at the top of the panel. Saving checks the text first: errors, such as text that is not valid JSON or a connection to a node that does not exist, keep it from saving and are listed under the text with their line numbers, and pressing one selects that place; for text that is not JSON, the list also says what was needed there. Warnings are listed too. With warnings only, the button becomes “Save with warnings”, and pressing it saves. A save is one undo step. Nodes the text gives no position keep their place on the canvas, and new ones are placed where they do not overlap the others. If the first new node is behind the panel or off the canvas, the canvas moves to show it. Moving a node records its `position` in the document in whole pixels. One drag, or a run of arrow-key moves on the same node, is one undo step. The first edit also records the positions of the nodes laid out automatically, so the layout stays as it was. The trash button above a selected node, or Delete or Backspace, deletes the selected node together with its connections, or the selected connection, and a notice offers to undo it. Ctrl+Z (Cmd+Z on a Mac) undoes and Ctrl+Shift+Z redoes. Edits are saved right away. Their undo history stays while you switch documents, but a reload clears it.",
    relationships:
      "To relate two nodes, press a relationship tool in the dock, then the node where the relationship starts and the node where it ends. The flow tool takes its kind from the ends: from an application to a topic or queue it publishes and to a data store it writes, from a topic or queue to an application it subscribes, from a data store to an application it reads, and between topics, queues and data stores it routes. Request and influence share a slot that shows the one chosen last; its ▾ lists both. A request runs from one application to another. Only the nodes the normal patterns allow get a dashed outline, and the rest fades; a hint above the dock says what to choose next. Route and request never connect a node to itself, while influence can relate a node to itself. Escape or a click on an empty spot drops the start, and Escape again, or pressing the tool again, puts the select tool back. With the keyboard, press Shift+Tab from the dock to reach the nodes the tool can take, and press Enter on the start and on the end. The new connection is one undo step, and it is selected: press Enter, double-click it or its chip, or press the pencil beside its chip to edit its label, kind, ID, description, events and tags, and its notes, code snippets, links and metadata. The kinds offered are those its ends allow, and saving a message relationship as another kind removes its events.",
    boundaries:
      "Applications and data stores in a boundary are drawn inside a translucent region with the boundary's name on a tab in its top-left corner, and each member's card has a band of the boundary's color along its left edge. The tab is where you point at, select and open a boundary; dragging an empty spot inside a region still moves around. In editing mode, choose the boundary of an application or a data store under “Boundary” in its dialog, or choose “New boundary…” and type a name: saving creates the boundary in a color no other boundary or cluster uses, where possible. Double-click a tab, press Enter on the selected tab, or press the pencil beside it to edit the boundary's name, color, ID, description, tags and metadata; changing the ID updates its members. The trash button beside a selected tab, or Delete, deletes the boundary and keeps its members, and a notice offers to undo it. A boundary without members is not drawn: pick it from the boundaries in the document panel's summary, and use the pencil and the trash at the top of the panel.",
    clusters:
      "A topic or queue in a cluster names it under its own name, after a square of the cluster's color; this line looks different from a boundary member's band even in the same color. Nothing else on the canvas is the cluster: select it from the clusters in the document panel's summary, or from the “Cluster” line in a channel's details, and everything but its channels and their neighbors fades. In editing mode, choose a channel's cluster under “Cluster” in its dialog, or choose “New cluster…” and type a name: saving creates the cluster in a color no boundary or other cluster uses, where possible. The pencil and the trash at the top of the panel, or Delete while the cluster is selected, change its name, color, ID, description, tags and metadata, or delete it and keep its channels; a notice offers to undo the deletion.",
    documentPanel:
      "The handle on the right edge of the canvas slides the document panel over the graph; the graph keeps its size and position. The panel starts closed and shows the document, or the selected node, connection, boundary or cluster. While the panel is closed, a new selection makes the handle flash briefly to show that the panel has changed. Press the handle again, or Escape inside the panel, to close it. When keyboard focus reaches something the open panel covers, the panel closes by itself.",
    comparison:
      "Comparing with a snapshot or another document switches to reading mode. The canvas draws the later side, which is the document as it is now when comparing with a snapshot, together with what only the earlier side has, at the place it had there. A plus on a card's corner, with a dashed blue outline, marks what was added; a minus, with an amber outline and the name struck through, what was removed; a tilde, what changed. Lines and the chips of relationships are marked the same way, and a boundary's tab ends with the mark. Moving a node or changing only a color is not a change. A bar above the dock names the two sides and counts what was added, removed and changed; the document's own fields count as one change. The document panel lists the changes whatever you select: pressing a name there selects it on the canvas and brings it out from under the panel, and selecting on the canvas marks its entry in the list. Since the panel shows this list either way, the handle does not flash when you select while the panel is closed. Editing mode, another document, “End comparison” on the bar or the panel's way back ends the comparison.",
    size: "The canvas needs a graph area at least 640px wide and a window at least 480px tall. Below that, the workspace and the samples page show only a notice, and editing switches back to reading. The share page shows the canvas down to a graph area 360px wide and 240px tall, so that a phone can read it. The dock shows wherever the canvas does; in a narrow window it can lie over the open document panel. A dialog that is open when the window narrows stays open, and saving it still works.",
  },
  levels: {
    title: "Where information appears",
    intro:
      "The canvas shows only what it takes to recognize an element. Resting the pointer on it shows more in the peek, and selecting it shows everything the document records in the details panel. Each level includes everything the one before it shows. The numbers on the drawings match the numbers in the lists.",
    stages: { canvas: "Canvas", peek: "Peek", detail: "Details panel" },
    node: {
      title: "Nodes",
      example: "Example: Payment Gateway, an external payment processor",
      canvas: {
        where: "Always visible on the graph.",
        parts: {
          warning: {
            term: "Warning",
            text: "A triangle on the card's top-left corner means validation warned about the node.",
          },
          kind: {
            term: "Kind and platform",
            text: "The glyph at the start of the first line is the kind. With a platform, the platform takes the place of the kind's name.",
          },
          name: { term: "Name", text: "Bold, up to two lines." },
          external: {
            term: "External",
            text: "With `external`, the word External runs down a spine along the right edge.",
          },
        },
        note: "The id, description, tags and notes are not on the card.",
      },
      peek: {
        where:
          "Rest the pointer on the node or focus it with the keyboard, and it appears above the node, or below when there is no room above.",
        parts: {
          head: {
            term: "Head",
            text: "What the card's first line shows, the full name and the id. The kind's name appears even with a platform, and external is a tag.",
          },
          body: {
            term: "Description, warnings",
            text: "Up to two lines of description, and the first warning with a count of the rest.",
          },
          tags: { term: "Tags", text: "Up to three at the bottom, and a count of the rest." },
          extras: {
            term: "More in the panel",
            text: "Glyphs on the bottom-right corner tell when the panel holds notes, code snippets or links.",
          },
        },
        note: "The peek is read-only and keeps its size whatever the zoom. Nothing is available only there.",
      },
      detail: {
        where:
          "Click, or press Enter, to select the node: unrelated elements fade and the document panel on the right of the canvas switches to the node's details. Double-click, or press Enter again on the selected node, to open the panel.",
        parts: {
          head: {
            term: "Head",
            text: "Titled with the name, then what the peek's first line shows, the id and the full description.",
          },
          warnings: { term: "Validation warnings", text: "Every warning." },
          relationships: {
            term: "Relationships",
            text: "Outgoing and incoming. Press one to select that relationship.",
          },
          extras: {
            term: "Notes, code snippets, links",
            text: "Their headings lead with the same glyphs as the peek. Links open in a new tab.",
          },
          tags: { term: "Tags and metadata", text: "Everything recorded." },
          code: {
            term: "View code",
            text: "At the end. It switches the panel to the node's JSON, read-only, with a button in its corner that copies it; “Back to info” at the top returns.",
          },
        },
        note: "Empty sections are left out. The panel's “Back to the document” button, Escape on the canvas, or a click on empty canvas clears the selection.",
      },
    },
    edge: {
      title: "Relationships",
      example: "Example: Order Service publishing to orders.created.v1",
      drawingLabel:
        "A relationship drawn on the canvas. The drawing scrolls sideways on narrow screens.",
      canvas: {
        where: "The line and its chip are always visible. The chip sits in the middle of the line.",
        parts: {
          kind: {
            term: "Relationship",
            text: "Starts the chip's first line. A triangle before it means validation warned about the relationship.",
          },
          count: {
            term: "Event count",
            text: "Event names first appear in the peek. Only publish, subscribe and route relationships show a count.",
          },
          label: {
            term: "Label",
            text: "On the second line, cut with an ellipsis when it does not fit.",
          },
          line: {
            term: "Line and arrow",
            text: "The arrow points the way things flow. Message, write, read and request relationships are solid; influence is dotted.",
          },
        },
      },
      peek: {
        where:
          "Rest the pointer on the chip or focus the connection with the keyboard, and it appears next to the chip. Resting on the line only highlights it.",
        parts: {
          head: {
            term: "Head",
            text: "The relationship, both end names, each led by its kind glyph, the full label and the id.",
          },
          body: { term: "Description, warnings", text: "As for nodes." },
          events: {
            term: "Events",
            text: "Every event, or “Events not specified” when there are none. Only publish, subscribe and route relationships have this group.",
          },
          tags: { term: "Tags", text: "As for nodes." },
          extras: { term: "More in the panel", text: "The same glyphs as for nodes." },
        },
        note: "When there is no room around the chip, the peek stays hidden; read the details panel instead.",
      },
      detail: {
        where:
          "Click the chip or the line, or press Enter on the focused connection, to select the relationship; the document panel switches to its details. The panel opens the same way as for nodes.",
        parts: {
          head: {
            term: "Head",
            text: "Titled with both end names, then the label, the relationship, the id and the full description.",
          },
          endpoints: {
            term: "Both ends",
            text: "The source and target nodes. Press one to select that node. Validation warnings, if any, come first above them.",
          },
          events: {
            term: "Events",
            text: "The full list. Only publish, subscribe and route relationships have one.",
          },
          extras: { term: "Notes, code snippets, links", text: "As for nodes." },
          tags: { term: "Tags and metadata", text: "Everything recorded." },
          code: { term: "View code", text: "As for nodes, with the relationship's JSON." },
        },
      },
    },
    boundary: {
      title: "Boundaries",
      example: "Example: Ordering, the boundary Order Service belongs to",
      canvas: {
        where: "Always visible on the graph while it has at least one member.",
        parts: {
          region: {
            term: "Region",
            text: "A translucent region around the members, under the lines and nodes. It follows the members as they move, and dragging an empty spot inside it moves around the canvas.",
          },
          tab: {
            term: "Name tab",
            text: "The boundary's name in white on its color, in the region's top-left corner. Rest the pointer on the tab, click it or double-click it as you would a node.",
          },
          band: {
            term: "Member band",
            text: "A band of the boundary's color along the left edge of each member's card. A node the region covers without a band is not a member.",
          },
        },
        note: "The color is one of six in the palette; the name on the tab says which boundary it is.",
      },
      peek: {
        where:
          "Rest the pointer on the tab or focus it with the keyboard, and it appears next to the tab. The members and their relationships are highlighted at once.",
        parts: {
          head: {
            term: "Head",
            text: "The boundary's color, the word Boundary and how many members it has, then the name and the id.",
          },
          body: { term: "Description, warnings", text: "As for nodes." },
          tags: { term: "Tags", text: "As for nodes." },
        },
      },
      detail: {
        where:
          "Click the tab, or press Enter on it, to select the boundary: everything but its members and their neighbors fades, and the document panel switches to the boundary's details. A boundary without members is selected from the boundaries in the document's summary.",
        parts: {
          head: {
            term: "Head",
            text: "Titled with the name, then the color with its palette name, how many members it has, the id and the full description.",
          },
          members: {
            term: "Members",
            text: "The applications and data stores in it. Press one to select that node. Validation warnings, if any, come first above them.",
          },
          tags: { term: "Tags and metadata", text: "Everything recorded." },
          code: { term: "View code", text: "As for nodes, with the boundary's JSON." },
        },
        note: "A member's peek and details name its boundary too, and in the panel that name selects the boundary.",
      },
    },
    cluster: {
      title: "Clusters",
      example: "Example: kafka-orders, the cluster orders.created.v1 belongs to",
      canvas: {
        where: "On the card of each channel in the cluster.",
        parts: {
          line: {
            term: "Cluster line",
            text: "Under the channel's name, a square of the cluster's color and the cluster's name, cut at the card's edge when it is long.",
          },
        },
        note: "A cluster draws no region: channels sit between applications, so a region would cut across the boundaries. The square and the name under a channel's name look different from a boundary member's band even in the same color.",
      },
      peek: {
        where: "Rest the pointer on a channel in the cluster or focus it with the keyboard.",
        parts: {
          line: {
            term: "Cluster",
            text: "The channel's peek ends its head with the cluster's color and its whole name.",
          },
        },
        note: "Nothing on the canvas is the cluster itself, so a cluster has no peek of its own.",
      },
      detail: {
        where:
          "Select the cluster from the clusters in the document's summary, or from the “Cluster” line in a channel's details: everything but its channels and their neighbors fades, and the document panel switches to the cluster's details.",
        parts: {
          head: {
            term: "Head",
            text: "Titled with the name, then the color with its palette name, how many channels belong to it, the id and the full description.",
          },
          members: {
            term: "Channels",
            text: "The members. Press one to select that channel. Validation warnings, if any, come first above them.",
          },
          tags: { term: "Tags and metadata", text: "Everything recorded." },
          code: { term: "View code", text: "As for nodes, with the cluster's JSON." },
        },
        note: "In editing mode, the pencil and the trash at the top of the panel change the cluster and delete it.",
      },
    },
    example: {
      gatewayDescription: "External processor that authorizes and captures card payments",
      gatewayNote:
        "When an authorization takes longer than 3 seconds, the result arrives by webhook.",
      requestLabel: "Payment authorization API",
      publishLabel: "Order status changes",
      publishDescription:
        "Publishes order creation, payment and cancellation events to the order topic",
      snippetTitle: "Event schema (excerpt)",
      boundaryDescription: "The ordering system: takes orders and follows their payment",
      clusterDescription: "The Kafka cluster that carries the order events",
    },
  },
  share: {
    title: "Sharing and embedding",
    intro:
      "A share link carries a whole document in its address. Whoever opens it reads the document on a view-only page and can copy it into their own workspace. The page can also sit in another site's page, such as a wiki's.",
    steps: [
      {
        title: "Copy a share link",
        text: "In the workspace, with nothing selected, press the link button at the top of the document panel. The address of the share page goes to the clipboard with the document as it is now: edits are in, while moves made in reading mode and snapshots are not. When a link is so long that messengers may cut it off, the panel says so and suggests sending the exported file too. A document too large for a link is not copied.",
      },
      {
        title: "Read it",
        text: "The share page draws the document on a read-only canvas, with the document panel and the reading dock. Moves and selections last as long as the page, and the document is not saved. The language links keep the document. When a link cannot be read, the page says why, as importing a file does. On a phone, drag an empty spot to move around, pinch to zoom and double-tap a node to open its details; the peek does not open by touch.",
      },
      {
        title: "Copy it to your workspace",
        text: "Press “Copy to my workspace” at the top of the share page. The document is added to your workspace in this browser as a new document and opens there; pressing it again adds another copy. In a frame the button opens a new tab, because a page inside another site's frame keeps its storage apart from the workspace you open yourself. Outside a frame, a window smaller than the workspace needs, such as a phone's, has no button, since the workspace would show only its notice there. When the copy cannot be made, the page says why.",
      },
      {
        title: "Embed it",
        text: "Put the share link in an `iframe`'s `src`. In a frame, the wordmark and “Copy to my workspace” open in a new tab. With a `sandbox` attribute, the page needs `allow-scripts allow-same-origin` to run and `allow-popups allow-popups-to-escape-sandbox` to open those tabs. The canvas shows when the area under the page's bar is at least 360px wide and 240px tall.",
      },
      {
        title: "Write a link yourself",
        text: "The share page also reads the document's JSON, percent-encoded, after `#json=`: `encodeURIComponent(JSON.stringify(doc))` makes it. JSON typed into the address bar works too, but a `%` that belongs to the document must be written `%25`. A script makes the shorter `#deflate=` link as the app does, by compressing the JSON with zlib and writing it in base64url; in Node, use `zlib.deflateSync` and `toString(\"base64url\")`. Put the output of the Python example below after the share page's address. The `=` it may end with can stay.",
      },
    ],
    embedLabel: "Embedding the share page",
    scriptLabel: "Making a deflate link",
    note: "Anyone who has the link can read the document: it travels whole in the address, not through a server. The link does not change when you edit the document later; copy a new one to share the changes.",
  },
  ai: {
    title: "Writing documents with an AI",
    intro:
      "An AI model can write a document for you once it has the rules of the format. The site gives them as a specification written for models, in English, which asks the model to write names, descriptions and notes in your language.",
    files: {
      spec: "The format specification for models, in Markdown: every property, the direction of each relationship, validation, changing a document, handing it over, and a complete example.",
      llms: "Where a model that reads the web starts. Every page of the site points to it.",
    },
    steps: [
      {
        title: "Give it the rules",
        text: "A model that reads the web needs only the address of the site or of the specification. For a chat that does not, open the code modal (“Edit document code”, see editing above), press “Copy rules for AI” at its top and paste the copy with your request. The copy starts with the site's address and its share page, so that the model can make a link.",
      },
      {
        title: "Paste the JSON it returns",
        text: "To change the open document, paste the JSON over the text in its code modal and save. For a new document, or a plan to keep beside the current one, make that document first, with “New document” or with “Duplicate document” and “Planned” ticked, and paste into it. Saved as a `.json` file, it can be imported instead, which always adds a new document. One code fence around all of it, as an answer copied whole has, is read past. Saving checks it as it checks your own edits, with errors and warnings by line.",
      },
      {
        title: "Or open the link it gives",
        text: "For a new document, a model that can run code can also give a share link, made as in “Write a link yourself” above and checked by unpacking it again. Open it to read the document on the share page, then copy it to your workspace. A model without a code tool, or one that changed a document you gave it, gives the JSON alone.",
      },
    ],
    note: "Validation checks the format, not what you asked for: a `request` relationship drawn the wrong way round, or a node left outside its boundary, still passes. Check the directions and the memberships before you keep the document.",
  },
};

const ko: GuideContent = {
  pageTitle: "안내",
  description:
    "Flowbraid 문서가 구성요소·관계·이벤트를 기록하는 방식과 읽는 원칙, 캔버스 조작 방법을 예제와 함께 설명합니다.",
  heading: "Flowbraid 안내서",
  lead: "애플리케이션, 메시지 채널, 데이터 저장소를 **노드**로, 그 사이의 메시지 흐름·쓰기·읽기·요청·영향 관계를 **엣지**로 기록합니다.",
  intro:
    "문서의 중심은 두 배열, `nodes`와 `edges`입니다. 이 페이지는 문서의 코어 문법과 캔버스를 읽고 조작하는 방법을 설명합니다.",
  contents: "목차",
  example: {
    title: "하나의 흐름으로 읽어보기 · 주문에서 알림까지",
    label: "주문 서비스에서 알림 서비스로 이어지는 메시지 전달 구조",
    caption:
      "**발행 → 채널 간 전달 → 구독.** 주문 서비스가 SNS 토픽에 발행하고, SQS 큐로 전달된 메시지를 알림 서비스가 소비합니다. `route` 구간은 필요할 때만 사용합니다.",
  },
  nodes: {
    title: "구성요소는 네 가지",
    intro:
      "노드는 시스템 안의 독립적인 구성요소입니다. `topic`과 `queue`를 통칭해 **채널**이라고 부릅니다.",
    kinds: {
      app: {
        label: "애플리케이션",
        text: "서비스·애플리케이션을 나타냅니다. 메시지를 발행·구독하고 데이터를 쓰고 읽으며, 여러 역할을 함께 수행할 수 있습니다.",
      },
      topic: {
        label: "Pub/sub 메시지 채널",
        text: "여러 발행자와 구독자가 공유할 수 있는 채널입니다. Kafka topic, SNS topic 등이 해당합니다.",
      },
      queue: {
        label: "큐 메시지 채널",
        text: "큐 또는 경쟁 소비 형태의 채널입니다. SQS, RabbitMQ queue 등이 해당합니다.",
      },
      store: {
        label: "데이터 저장소",
        text: "DB·캐시·스토리지 버킷·검색 색인처럼 데이터를 담아 두는 곳입니다. PostgreSQL, Redis, S3, Elasticsearch 등이 해당합니다.",
      },
    },
    notes: [
      '**형태와 플랫폼을 구분합니다.** `type: "topic"`은 채널의 형태이고, `platform: "kafka"`는 구현 플랫폼입니다. 데이터 저장소도 `platform: "postgresql"`처럼 제품을 적습니다. 플랫폼이 달라져도 노드 타입을 늘릴 필요가 없습니다.',
      "**문서 밖의 구성요소는 `external`로 표시합니다.** 외부 파트너 시스템이나 SaaS처럼 소유·통제 범위 밖이면 `external: true`를 붙입니다. 생략이나 미확인의 표시가 아닙니다.",
      "**애플리케이션과 데이터 저장소는 경계로 묶을 수 있습니다.** 결제 시스템이나 운영 환경처럼 구분하고 싶은 단위를 문서의 `boundaries`에 적고, 애플리케이션이나 데이터 저장소의 `boundary`에 그 경계의 ID를 적습니다. 경계에는 하나까지만 속할 수 있고, 토픽과 큐는 경계에 넣지 않습니다. 경계를 넘는 연결선은 다른 시스템이 데이터 저장소를 직접 읽는 것처럼 그 단위 밖으로 오가는 흐름으로 읽습니다.",
      "**채널은 클러스터로 묶을 수 있습니다.** 같은 브로커 클러스터의 토픽이나 같은 계정·리전의 큐처럼 채널을 구분하고 싶은 단위를 문서의 `clusters`에 적고, 토픽·큐의 `cluster`에 그 클러스터의 ID를 적습니다. 한 채널은 클러스터에 하나까지만 속할 수 있고, 애플리케이션과 데이터 저장소는 클러스터에 넣지 않습니다. 경계와 클러스터는 같은 팔레트에서 `color`를 고릅니다.",
    ],
  },
  edges: {
    title: "관계는 일곱 가지",
    intro:
      "엣지는 `from`에서 `to`로 향합니다. 화살표는 메시지·쓰기·읽기에서는 데이터가 흐르는 방향, 요청에서는 요청하는 애플리케이션에서 응답하는 애플리케이션, 영향에서는 영향을 주는 쪽에서 받는 쪽으로 읽습니다.",
    tableLabel: "관계 타입 표. 좁은 화면에서는 가로로 스크롤할 수 있습니다.",
    caption: "각 관계의 정상 연결 패턴",
    columns: { type: "관계", direction: "방향", meaning: "의미", example: "사용 예" },
    rows: {
      publish: {
        direction: "app → 채널",
        meaning: "메시지를 발행한다",
        example: "주문 서비스 → Kafka 토픽",
      },
      subscribe: {
        direction: "채널 → app",
        meaning: "메시지를 구독·소비한다",
        example: "Kafka 토픽 → 청구 서비스",
      },
      route: {
        direction: "채널·데이터 저장소 사이",
        meaning: "메시지나 데이터를 다른 채널이나 데이터 저장소로 전달한다",
        example: "SNS 토픽 → SQS 큐",
      },
      write: {
        direction: "app → 데이터 저장소",
        meaning: "데이터 저장소에 쓴다",
        example: "주문 서비스 → 주문 DB",
      },
      read: {
        direction: "데이터 저장소 → app",
        meaning: "데이터 저장소에서 읽는다",
        example: "주문 DB → 리포트 서비스",
      },
      request: {
        direction: "app → app",
        meaning: "다른 애플리케이션에 동기로 요청한다",
        example: "주문 서비스 → 결제 서비스",
      },
      influence: {
        direction: "모든 노드 → 모든 노드",
        meaning: "상태나 변경이 영향을 준다",
        example: "주문 서비스 → 청구 서비스",
      },
    },
    influence: {
      title: "influence는 “누가 영향을 주는가”로 읽습니다",
      body: "청구 서비스가 주문 서비스가 정한 스키마에 맞춰 주문 이벤트를 해석한다면, 그 스키마의 변경이 청구 서비스에 영향을 줍니다.",
      from: "Order Service",
      to: "Billing Service",
      figureLabel: "Order Service에서 Billing Service로 영향이 향합니다",
      rule: "**영향을 주는 쪽 → 영향을 받는 쪽.** 다른 애플리케이션의 API를 호출하는 것은 영향이 아니라 요청이며 호출하는 쪽에서 호출받는 쪽으로, 다른 서비스의 테이블을 직접 읽는 것은 읽기이며 그 데이터 저장소에서 읽는 쪽으로 그립니다.",
    },
  },
  rules: {
    title: "문법을 읽는 여섯 가지 규칙",
    intro: "작은 그래프도 같은 의미로 읽을 수 있도록, 구성요소와 관계의 역할을 구분합니다.",
    items: [
      {
        title: "이벤트 타입은 연결선에 붙입니다",
        text: '`events: ["OrderCreated"]`처럼 엣지에 기록합니다. 이벤트 이름은 참조 ID가 아닌 문자열이며, 하나의 엣지에 여러 타입을 담을 수 있습니다.',
      },
      {
        title: "events 생략은 “특정하지 않음”입니다",
        text: "모든 이벤트 또는 이벤트 없음을 뜻하지 않습니다. 값을 적는다면 비어 있지 않은 문자열을 하나 이상 넣어야 하며, `publish`·`subscribe`·`route`에만 씁니다.",
      },
      {
        title: "발행자·구독자는 연결로 정해집니다",
        text: "한 `app`이 메시지를 받아 다른 메시지를 발행할 수 있습니다. Kafka consumer가 pull하더라도 구독 방향은 `topic → app`이고, 읽기도 `store → app`입니다.",
      },
      {
        title: "route는 전달 구간을 간략하게 표현합니다",
        text: "SNS 구독, Kafka Connect 커넥터, DB의 변경 데이터 캡처(CDC)처럼 중간 전달 주체를 따로 모델링하지 않을 때 씁니다. 그 주체가 중요한 구성요소라면 `app`으로 표시하고 양쪽과 연결합니다.",
      },
      {
        title: "화면 배치가 의미를 바꾸지 않습니다",
        text: "위치·색·모양은 표현 정보입니다. `position`과 경계·클러스터의 `color`는 선택 속성이며, 좌표나 색 없이도 문서의 의미는 완전합니다. 캔버스와 코드는 같은 그래프를 표현합니다.",
      },
      {
        title: "부가 정보는 핵심 관계를 보완합니다",
        text: "`notes`, `snippets`, `metadata`로 근거·코드·운영 정보를 덧붙입니다. 이 정보가 노드 타입, 연결 방향, 관계 타입과 이벤트의 핵심 의미를 바꾸지는 않습니다. `metadata`의 값은 문자열이나 문자열 목록입니다.",
      },
    ],
  },
  json: {
    title: "JSON으로 쓰면 이렇게 됩니다",
    intro:
      "주문 서비스가 Kafka 토픽에 `OrderCreated`를 발행하고, 청구 서비스가 구독하는 예시입니다. 아래 내용은 그 자체로 완전한 Flowbraid 문서입니다.",
    label: "주문 → 토픽 → 청구",
    documentName: "주문 이벤트 흐름",
    fields: [
      { term: "format / version", text: "형식 이름은 `flowbraid`, 현재 지원 버전은 `1`입니다." },
      { term: "nodes", text: "각 노드에는 `id`, `type`, `name`이 필요합니다." },
      { term: "edges", text: "각 엣지에는 `id`, `from`, `to`, `type`이 필요합니다." },
      {
        term: "id",
        text: "노드 ID끼리, 엣지 ID끼리 각각 고유해야 합니다. `from`과 `to`는 문서 안의 노드 ID를 참조합니다.",
      },
      {
        term: "environment / asOf",
        text: "선택입니다. 문서가 기준으로 삼은 환경과 그린 시스템의 시점으로, `production`과 `2026-10-14`나 `v4.2`처럼 적습니다. 문서에는 `name`, `description`과 함께 `notes`, `links`, `metadata`도 둘 수 있습니다.",
      },
      {
        term: "status",
        text: "선택입니다. 아직 시스템에 반영하지 않은 계획이면 `planned`를 적습니다(반영 예정 문서 절). 없거나 `applied`면 지금 있는 시스템을 그린 문서입니다.",
      },
    ],
  },
  planned: {
    title: "반영 예정 문서",
    intro:
      "문서는 한 시점의 시스템 하나를 그립니다. 문서의 `status`는 그 시스템이 실제로 반영되었는지를 나타내며, `status`가 없는 문서는 반영된 문서입니다.",
    statuses: {
      planned:
        "아직 시스템에 반영하지 않은 계획입니다. `asOf`는 계획이 반영될 목표 시점입니다. 문서 목록·좁은 창의 막대·문서 패널에 “반영 예정” 배지가 붙습니다.",
      applied: "지금 있는 시스템이며 기본값입니다. 배지가 붙지 않습니다.",
    },
    steps: [
      {
        title: "복제해서 그립니다",
        text: "지금 문서를 열고 문서 패널 위쪽의 시계 버튼을 누른 뒤 “문서 복제”를 누릅니다. 대화상자에서 “반영 예정”을 표시해 사본을 만들고, 그 사본에 계획을 그립니다. 생길 것은 더하고 사라질 것은 지웁니다.",
      },
      {
        title: "두 문서를 비교합니다",
        text: "어느 한 문서의 스냅샷 화면에서 다른 문서 옆의 “비교”를 누릅니다. 한쪽만 반영 예정이면 그 문서가 이후 쪽이라, 계획이 더한 것은 추가로, 뺀 것은 제거로 캔버스와 문서 패널에 나옵니다. 둘 다 반영됨이거나 둘 다 반영 예정이면 고른 문서가 이전 쪽입니다. 복제한 문서는 복제할 때의 배치를 그대로 가지므로 캔버스에서 두 문서가 어긋나지 않습니다.",
      },
      {
        title: "이전 상태는 스냅샷입니다",
        text: "바꾸기 전의 문서를 남기려면 스냅샷을 남기고, 나중에 지금 문서와 비교합니다. 스냅샷으로 새 문서를 만들 수도 있습니다.",
      },
    ],
    note: "계획이 여러 단계면 반영 예정 문서를 여럿 둡니다. 바꾸는 이유와 방식, 아직 정하지 않은 것은 문서나 요소의 `notes`에 적습니다.",
  },
  validation: {
    title: "검증과 해석을 구분합니다",
    intro:
      "검증은 구조 → 참조 → 의미 순서로 이루어집니다. 오류가 있으면 유효하지 않으며, 의미 경고는 문서의 유효성을 바꾸지 않습니다.",
    steps: [
      {
        title: "구조 · 오류",
        text: "필수 속성, 값의 타입, 지원 버전, 노드·엣지·경계·클러스터 ID의 중복 등을 검사합니다.",
      },
      {
        title: "참조 · 오류",
        text: "엣지의 양 끝 노드, 노드가 적은 경계와 클러스터가 문서 안에 있어야 합니다. 자기 자신으로 향하는 연결은 `influence`만 허용합니다.",
      },
      {
        title: "의미 · 경고",
        text: "관계 타입과 양 끝 노드의 조합, `publish`·`subscribe`·`route` 밖의 관계에 붙은 `events`, 경계에 속한 토픽·큐, 클러스터에 속한 애플리케이션·데이터 저장소, 팔레트 밖의 색을 확인합니다.",
      },
    ],
    closing: [
      "**이 문서는 시스템의 연결 구조와 그 의미를 기록합니다.**",
      "선이 이어져 있다고 개별 메시지가 그 경로를 실제로 통과했다거나, 특정 입력이 특정 출력을 만들었다고 단정하지 않습니다. 같은 이벤트 이름도 같은 메시지·스키마를 보장하지 않습니다.",
      "문서에 없는 관계가 실제로 없다는 뜻은 아닙니다. 검증 통과 역시 실제 운영 환경과의 일치를 보증하지 않습니다. 문서가 기준으로 삼은 환경과 시점은 `environment`와 `asOf`에, 다루는 범위와 근거는 문서의 `notes`에 남깁니다.",
    ],
  },
  canvas: {
    title: "캔버스 읽기와 조작",
    intro:
      "작업 공간과 샘플 페이지는 문서를 그래프로 그립니다. 위치와 확대 비율은 문서의 의미를 바꾸지 않습니다. 확대 비율과 읽기 모드에서 옮긴 위치는 화면 상태이고, 편집 모드에서는 노드 위치를 문서에 기록합니다. 같은 노드 사이에 관계가 여러 개면 위쪽 칩부터 위쪽 선에 대응하며, 수직선은 왼쪽 선부터 대응합니다. 노드를 옮겨도 이 순서를 유지합니다. 자기 참조 관계도 위쪽 칩이 위쪽 곡선에 대응합니다.",
    controlsTitle: "조작 방법",
    documents:
      "내 문서는 이 브라우저에만 저장됩니다. 빈 작업 공간의 “새 문서 만들기”나 목록 제목 옆의 +를 누르고, 원하면 이름과 설명을 적어 만들면 빈 문서가 편집 모드로 열립니다. 샘플 페이지에서 샘플을 고르고 “내 작업 공간으로 가져오기”를 눌러 사본을 추가하고 열 수도 있습니다. 샘플은 읽기 전용이며, 같은 샘플을 다시 가져오면 사본이 하나 더 생깁니다. 공유 페이지의 “내 작업 공간으로 가져오기”도 공유 문서를 같은 방식으로 추가합니다(아래의 공유와 삽입). 내 문서는 다른 브라우저나 기기에서는 보이지 않고, 브라우저의 사이트 데이터를 지우면 함께 사라집니다. 브라우저 밖에 보관하거나 다른 브라우저로 옮기려면 문서 패널 위쪽의 내려받기 버튼을 눌러 JSON 파일로 내려받고, 다른 브라우저에서 목록 제목 옆의 가져오기 버튼(빈 작업 공간에서는 “파일 가져오기”)을 눌러 그 파일을 고릅니다. 문서 형식에 맞는 Flowbraid 문서만 새 문서로 가져오며, 가져오지 못하면 대화상자가 이유를 알려 줍니다. 지금 문서를 이 브라우저에 남겨 두려면 문서 패널 위쪽의 시계 버튼을 누르고 “스냅샷 남기기”를 누릅니다. 이름은 적지 않아도 되며, 없으면 남긴 시각이 이름 대신 보입니다. 스냅샷의 “현재와 비교”는 그 뒤로 추가·제거·변경된 것을 캔버스와 문서 패널에 보여 줍니다(아래의 비교). 스냅샷은 연필로 이름을 바꾸고 휴지통으로 지웁니다. 같은 화면의 “문서 복제”는 지금 문서를 새 문서로 복제하고, 스냅샷 옆의 겹친 종이는 그 스냅샷으로 새 문서를 만듭니다. 새 문서는 스냅샷 없이 열립니다. 스냅샷 목록 아래에서 다른 문서 옆의 “비교”를 누르면 두 문서를 비교합니다(반영 예정 문서 절). 스냅샷은 이 브라우저에만 남으며 내보내기와 가져오기에 들어가지 않습니다. 작업 공간을 다시 열면 마지막에 본 문서가 열립니다. 좁은 창에서는 캔버스 위의 막대에 지금 문서가 보이고, 막대를 누르면 목록이 캔버스 위로 내려와 다른 문서를 고르거나 새 문서를 만들 수 있습니다. 목록에서 선택한 문서의 휴지통 버튼(좁은 창에서는 막대의 휴지통)을 누르고 확인하면 그 문서를 스냅샷과 함께 지웁니다. 지운 문서는 되돌릴 수 없습니다.",
    modes:
      "캔버스 아래의 독에서 읽기와 편집을 전환합니다. 읽기 모드는 문서를 바꾸지 않습니다. 끌거나 방향키로 옮긴 노드는 “원래 배치로”를 누르거나, 모드를 바꾸거나, 문서를 다시 열면 제자리로 돌아갑니다. “드래그 잠금”을 켜면 읽기 모드에서 노드가 움직이지 않으며, 이 설정은 브라우저에 기억됩니다. 편집 모드에서는 캔버스에 테두리가 생기고 독에 선택 도구, 노드 도구, 관계 도구, 되돌리기·다시 실행이 나타납니다. 새로고침하면 읽기 모드로 시작합니다. 샘플 페이지의 독에는 “드래그 잠금”과 “원래 배치로”만 있습니다.",
    editing:
      "편집 모드에서는 독의 노드 도구로 애플리케이션·토픽·큐·데이터 저장소를 추가합니다. 토픽과 큐는 한 칸에 있고, 칸은 마지막에 고른 것을 보이며 ▾를 누르면 둘 다 나옵니다. 도구를 누르면 노드 모양의 점선이 포인터를 따라오고, 캔버스에서 놓을 자리를 누르면 그 자리에 놓습니다. Esc를 누르거나 같은 도구를 다시 누르면 선택 도구로 돌아갑니다. 키보드로 도구를 누르면 캔버스 가운데에 놓습니다. 먼저 대화상자가 열려 이름을 받으며, ID는 이름을 따라 정해집니다. 노드를 고치려면 노드를 두 번 클릭하거나, 선택한 노드에서 Enter를 누르거나, 노드 위의 연필 버튼을 누릅니다. 대화상자에서 이름·플랫폼·외부·경계(애플리케이션·데이터 저장소)나 클러스터(토픽·큐)·ID·설명·태그를 고치고, 토픽과 큐는 서로 바꿀 수 있습니다. 태그 아래의 메모·코드 조각·링크·메타데이터는 안에 든 것을 요약한 줄로 접혀 있고, 줄을 눌러 펼쳐서 고칩니다. 코드는 공백을 그대로 두고, 메타데이터는 값이 문자열이나 문자열 목록인 JSON 객체로 씁니다. 저장하기 전에는 문서가 바뀌지 않고, 저장 한 번이 되돌리기 한 단계입니다. ID를 바꾸면 그 노드를 가리키는 연결선도 함께 바뀝니다. 고친 뒤 Esc나 “취소”를 누르면 변경 내용을 버릴지 먼저 묻습니다. 아무것도 선택하지 않았을 때 문서 패널 위쪽의 연필 버튼으로 문서의 이름·설명·환경·기준·반영 예정 여부와, 노드처럼 접힌 메모·링크·메타데이터를 고칩니다. 문서 전체를 JSON으로 고치려면 그 대화상자 위쪽의 “문서 코드 편집”을 누르거나, 아무것도 선택하지 않은 채 “코드 보기”를 열고 패널 위쪽의 연필을 누릅니다. 저장하면 먼저 글을 검사합니다. 올바른 JSON이 아니거나 없는 노드를 잇는 관계 같은 오류가 있으면 저장하지 않고, 글 아래에 줄 번호와 함께 보입니다. 누르면 그 자리를 고르고, JSON이 아닌 글이면 그 자리에 무엇이 와야 하는지도 알려 줍니다. 경고도 함께 보입니다. 경고만 있으면 버튼이 “경고를 두고 저장”으로 바뀌고, 누르면 저장합니다. 저장 한 번이 되돌리기 한 단계입니다. 글에 위치가 없는 노드는 캔버스의 자리를 지키고, 새 노드는 다른 노드와 겹치지 않는 자리에 놓입니다. 첫 새 노드가 패널에 가려졌거나 캔버스 밖이면 그 노드가 보이게 캔버스를 옮깁니다. 노드를 옮기면 그 위치가 정수 좌표로 문서의 `position`에 기록됩니다. 드래그 한 번, 또는 같은 노드를 방향키로 이어서 옮긴 것이 되돌리기 한 단계입니다. 첫 편집은 자동으로 배치되던 노드의 위치도 함께 기록해 배치가 바뀌지 않게 합니다. 선택한 노드 위의 휴지통 버튼이나 Delete·Backspace를 누르면 선택한 노드를 연결선과 함께, 또는 선택한 연결선을 지우고, 되돌리기를 제안하는 알림이 나타납니다. Ctrl+Z(Mac은 Cmd+Z)로 되돌리고 Ctrl+Shift+Z로 다시 실행합니다. 편집 내용은 바로 저장됩니다. 되돌리기 기록은 다른 문서로 바꿨다 돌아와도 남지만 새로고침하면 사라집니다.",
    relationships:
      "두 노드를 이으려면 독의 관계 도구를 누른 뒤 관계가 시작하는 노드와 끝나는 노드를 차례로 누릅니다. 흐름 도구는 양 끝이 종류를 정합니다. 애플리케이션에서 토픽·큐로 가면 발행, 데이터 저장소로 가면 쓰기, 토픽·큐에서 애플리케이션으로 가면 구독, 데이터 저장소에서 애플리케이션으로 가면 읽기, 토픽·큐·데이터 저장소 사이는 전달입니다. 요청과 영향은 한 칸에 있고, 칸은 마지막에 고른 것을 보이며 ▾를 누르면 둘 다 나옵니다. 요청은 애플리케이션에서 다른 애플리케이션으로 잇습니다. 정상 패턴으로 이을 수 있는 노드에만 점선 테두리가 생기고 나머지는 흐려지며, 독 위의 안내가 다음에 고를 것을 알려 줍니다. 전달과 요청은 노드를 자기 자신과 잇지 않고, 영향은 노드를 자기 자신과도 이을 수 있습니다. Esc나 빈 곳 클릭은 고른 출발을 취소하고, 한 번 더 Esc를 누르거나 같은 도구를 다시 누르면 선택 도구로 돌아갑니다. 키보드로는 독에서 Shift+Tab으로 도구가 고를 수 있는 노드에 이동해, 출발과 도착에서 Enter를 누릅니다. 새 연결선은 되돌리기 한 단계이고 선택된 채로 남습니다. Enter를 누르거나, 연결선이나 칩을 두 번 클릭하거나, 칩 옆의 연필 버튼을 누르면 라벨·종류·ID·설명·이벤트·태그와 메모·코드 조각·링크·메타데이터를 고칠 수 있습니다. 종류는 양 끝에 맞는 것만 고를 수 있고, 메시지 관계를 다른 종류로 바꿔 저장하면 이벤트는 지워집니다.",
    boundaries:
      "경계에 속한 애플리케이션과 데이터 저장소는 반투명 영역 안에 그려지고, 영역 왼쪽 위의 이름표에 경계 이름이 적힙니다. 구성원 카드에는 왼쪽 가장자리에 경계 색 띠가 붙습니다. 경계를 가리키고 고르고 여는 곳은 이름표이며, 영역 안의 빈 곳을 끌면 화면이 움직입니다. 편집 모드에서는 애플리케이션이나 데이터 저장소 대화상자의 “경계”에서 소속을 고르거나, “새 경계…”를 골라 이름을 적습니다. 새 경계는 저장할 때 되도록 다른 경계나 클러스터가 쓰지 않는 색으로 만들어집니다. 이름표를 두 번 클릭하거나, 선택한 이름표에서 Enter를 누르거나, 이름표 옆의 연필 버튼을 누르면 경계의 이름·색·ID·설명·태그·메타데이터를 고칩니다. ID를 바꾸면 구성원의 소속도 함께 바뀝니다. 선택한 이름표 옆의 휴지통 버튼이나 Delete를 누르면 경계를 지우고 구성원은 남기며, 되돌리기를 제안하는 알림이 나타납니다. 구성원이 없는 경계는 캔버스에 그려지지 않으므로, 문서 패널의 요약에 있는 경계 목록에서 골라 패널 위쪽의 연필·휴지통을 씁니다.",
    clusters:
      "클러스터에 속한 토픽·큐는 이름 아래에 클러스터 색 네모와 클러스터 이름을 보입니다. 같은 색이어도 경계 구성원의 띠와 모양이 다릅니다. 캔버스에는 그 밖에 클러스터를 그리지 않으므로, 문서 패널 요약의 클러스터 목록이나 채널 상세의 “클러스터” 줄에서 고릅니다. 고르면 소속 채널과 그 이웃 밖이 흐려집니다. 편집 모드에서는 채널 대화상자의 “클러스터”에서 소속을 고르거나, “새 클러스터…”를 골라 이름을 적습니다. 새 클러스터는 저장할 때 되도록 경계나 다른 클러스터가 쓰지 않는 색으로 만들어집니다. 패널 위쪽의 연필·휴지통이나, 선택한 채 누르는 Delete로 클러스터의 이름·색·ID·설명·태그·메타데이터를 고치거나 클러스터를 지웁니다. 지워도 채널은 남고, 되돌리기를 제안하는 알림이 나타납니다.",
    documentPanel:
      "캔버스 오른쪽 가장자리의 손잡이를 누르면 문서 패널이 그래프 위로 밀려 나옵니다. 그래프의 크기와 위치는 그대로입니다. 패널은 처음에 접혀 있고, 문서 또는 선택한 노드·연결선·경계·클러스터를 보여 줍니다. 패널이 접혀 있을 때 새로 선택하면 손잡이가 잠깐 깜빡여 패널 내용이 바뀐 것을 알립니다. 손잡이를 다시 누르거나 패널 안에서 Escape를 누르면 접힙니다. 열린 패널에 가려지는 요소로 키보드 포커스가 이동하면 패널이 저절로 접힙니다.",
    comparison:
      "스냅샷이나 다른 문서와 비교하면 읽기 모드가 됩니다. 캔버스는 이후 쪽 문서(스냅샷과 비교하면 지금 문서)와 함께 이전 쪽에만 있는 것을 그 쪽에서의 자리에 그립니다. 추가된 것은 카드 모서리의 +와 파랑 점선 테두리, 제거된 것은 −와 주황 테두리·이름 취소선, 바뀐 것은 ~로 표시합니다. 연결선과 관계 칩도 같은 방식으로 표시하고, 경계는 이름표 끝에 표시가 붙습니다. 노드를 옮기거나 색만 바꾼 것은 변경이 아닙니다. 독 위의 막대가 비교하는 두 쪽의 이름과 추가·제거·변경된 수를 보여 주며, 문서 자신의 필드 변경은 하나로 셉니다. 문서 패널은 무엇을 고르든 바뀐 것의 목록을 보입니다. 목록에서 이름을 누르면 캔버스에서 그것을 고르고 패널에 가려지지 않게 옮기며, 캔버스에서 고르면 목록의 그 항목이 표시됩니다. 패널이 늘 이 목록을 보이므로, 접혀 있을 때 골라도 손잡이는 깜빡이지 않습니다. 편집 모드로 바꾸거나, 다른 문서를 열거나, 막대의 “비교 끝내기”나 패널의 돌아가기를 누르면 비교가 끝납니다.",
    size: "캔버스는 그래프 영역 너비 640px, 화면 높이 480px 이상에서 표시됩니다. 그보다 작으면 작업 공간과 샘플 페이지에는 지원하지 않는 크기라는 안내만 보이고, 편집 모드는 읽기 모드로 바뀝니다. 공유 페이지는 휴대폰에서도 읽을 수 있도록 그래프 영역 너비 360px, 높이 240px까지 캔버스를 보입니다. 독은 캔버스가 보이면 늘 보이며, 창이 좁으면 펼친 문서 패널 위에 겹칠 수 있습니다. 창이 좁아질 때 열려 있던 대화상자는 그대로 남고 저장할 수 있습니다.",
  },
  levels: {
    title: "정보가 보이는 세 곳",
    intro:
      "캔버스는 알아보는 데 필요한 것만 보여 줍니다. 마우스를 올리면 요약 창이 더 보여 주고, 선택하면 상세 패널이 문서에 기록된 내용을 전부 보여 줍니다. 뒤 단계는 앞 단계의 내용을 모두 포함합니다. 그림의 번호는 목록의 번호와 같습니다.",
    stages: { canvas: "캔버스", peek: "요약 창", detail: "상세 패널" },
    node: {
      title: "노드",
      example: "예: 외부 결제 대행사 Payment Gateway",
      canvas: {
        where: "그래프 위에 항상 보입니다.",
        parts: {
          warning: {
            term: "경고",
            text: "검증 경고가 있으면 카드 왼쪽 위 모서리에 삼각형이 붙습니다.",
          },
          kind: {
            term: "종류·플랫폼",
            text: "첫 줄 맨 앞의 글리프가 종류입니다. 플랫폼이 있으면 종류 이름 대신 플랫폼을 적습니다.",
          },
          name: { term: "이름", text: "굵게, 두 줄까지 보여 줍니다." },
          external: {
            term: "외부",
            text: "`external`이면 오른쪽 가장자리의 세로 띠에 “외부”라고 적습니다.",
          },
        },
        note: "ID·설명·태그·메모는 카드에 없습니다.",
      },
      peek: {
        where:
          "노드에 마우스를 잠시 올리거나 키보드로 포커스하면 노드 위에 나타납니다. 자리가 없으면 아래에 놓입니다.",
        parts: {
          head: {
            term: "머리",
            text: "카드 첫 줄의 내용, 전체 이름, ID입니다. 플랫폼이 있어도 종류 이름을 함께 적고, 외부 여부는 태그로 적습니다.",
          },
          body: {
            term: "설명·경고",
            text: "설명은 두 줄까지, 경고는 첫 번째와 나머지 개수를 보여 줍니다.",
          },
          tags: { term: "태그", text: "맨 아래에 세 개까지 보여 주고, 나머지는 개수로 적습니다." },
          extras: {
            term: "패널에 더 있는 것",
            text: "메모·코드 조각·링크가 있으면 오른쪽 아래 모서리의 글리프로 알립니다.",
          },
        },
        note: "요약 창은 확대 비율과 관계없이 같은 크기로 보이는 읽기 전용 창입니다. 요약 창에서만 볼 수 있는 정보는 없습니다.",
      },
      detail: {
        where:
          "클릭하거나 Enter를 누르면 선택되고, 관련 없는 요소는 흐려지며 캔버스 오른쪽의 문서 패널이 이 노드의 상세로 바뀝니다. 두 번 클릭하거나 선택된 노드에서 Enter를 다시 누르면 패널이 열립니다.",
        parts: {
          head: {
            term: "머리",
            text: "제목은 이름입니다. 그 아래에 요약 창 첫 줄의 내용, ID, 설명 전체를 보여 줍니다.",
          },
          warnings: { term: "검증 경고", text: "경고를 전부 보여 줍니다." },
          relationships: {
            term: "관계",
            text: "나가는 관계와 들어오는 관계입니다. 누르면 그 관계가 선택됩니다.",
          },
          extras: {
            term: "메모·코드 조각·링크",
            text: "제목 앞에 요약 창과 같은 글리프가 붙습니다. 링크는 새 탭에서 열립니다.",
          },
          tags: { term: "태그·메타데이터", text: "기록된 값을 전부 보여 줍니다." },
          code: {
            term: "코드 보기",
            text: "맨 끝에 있습니다. 누르면 패널이 이 노드의 JSON으로 바뀌며, 읽기만 할 수 있고 오른쪽 위의 버튼으로 복사할 수 있습니다. 위의 “정보로 돌아가기”로 돌아옵니다.",
          },
        },
        note: "비어 있는 절은 생략합니다. 패널의 “문서로 돌아가기”, 캔버스에서 Escape, 빈 캔버스 클릭으로 선택을 해제합니다.",
      },
    },
    edge: {
      title: "관계",
      example: "예: Order Service가 orders.created.v1에 발행하는 관계",
      drawingLabel: "캔버스에 그려진 관계. 좁은 화면에서는 가로로 스크롤할 수 있습니다.",
      canvas: {
        where: "선과 칩이 항상 보입니다. 칩은 선 한가운데에 놓입니다.",
        parts: {
          kind: {
            term: "관계 종류",
            text: "칩 첫 줄 맨 앞입니다. 검증 경고가 있으면 그 앞에 삼각형이 붙습니다.",
          },
          count: {
            term: "이벤트 개수",
            text: "이벤트 이름은 요약 창부터 보입니다. 개수는 발행·구독·전달 관계에만 표시합니다.",
          },
          label: { term: "라벨", text: "둘째 줄에 한 줄로 적고, 넘치면 말줄임합니다." },
          line: {
            term: "선과 화살표",
            text: "화살표는 흐르는 방향입니다. 메시지·쓰기·읽기·요청 관계는 실선이고, 영향 관계는 점선입니다.",
          },
        },
      },
      peek: {
        where:
          "칩에 마우스를 잠시 올리거나 연결선에 키보드로 포커스하면 칩 가까이에 나타납니다. 선에 마우스를 올리면 강조만 하고 창은 띄우지 않습니다.",
        parts: {
          head: {
            term: "머리",
            text: "관계 종류, 양 끝 이름(이름 앞에 종류 글리프), 라벨 전체, ID입니다.",
          },
          body: { term: "설명·경고", text: "노드와 같습니다." },
          events: {
            term: "이벤트",
            text: "전부 보여 줍니다. 적지 않았으면 “이벤트 미지정”이고, 이 묶음은 발행·구독·전달 관계에만 있습니다.",
          },
          tags: { term: "태그", text: "노드와 같습니다." },
          extras: { term: "패널에 더 있는 것", text: "노드와 같은 글리프로 알립니다." },
        },
        note: "칩 둘레에 창을 놓을 자리가 없으면 요약 창을 띄우지 않습니다. 그때는 상세 패널에서 확인합니다.",
      },
      detail: {
        where:
          "칩이나 선을 클릭하거나 연결선에서 Enter를 누르면 선택되고, 문서 패널이 이 관계의 상세로 바뀝니다. 패널을 여는 방법은 노드와 같습니다.",
        parts: {
          head: {
            term: "머리",
            text: "제목은 양 끝 이름입니다. 그 아래에 라벨, 관계 종류, ID, 설명 전체를 보여 줍니다.",
          },
          endpoints: {
            term: "양 끝 구성요소",
            text: "출발 노드와 도착 노드입니다. 누르면 그 노드가 선택됩니다. 검증 경고가 있으면 이 위에 먼저 나옵니다.",
          },
          events: { term: "이벤트", text: "전체 목록입니다. 발행·구독·전달 관계에만 있습니다." },
          extras: { term: "메모·코드 조각·링크", text: "노드와 같습니다." },
          tags: { term: "태그·메타데이터", text: "기록된 값을 전부 보여 줍니다." },
          code: { term: "코드 보기", text: "노드와 같고, 이 관계의 JSON을 보여 줍니다." },
        },
      },
    },
    boundary: {
      title: "경계",
      example: "예: Order Service가 속한 경계 Ordering",
      canvas: {
        where: "구성원이 하나라도 있으면 그래프 위에 항상 보입니다.",
        parts: {
          region: {
            term: "영역",
            text: "구성원을 감싸는 반투명 영역으로, 선과 노드 아래에 깔립니다. 구성원을 옮기면 따라 움직이고, 영역 안의 빈 곳을 끌면 화면이 움직입니다.",
          },
          tab: {
            term: "이름표",
            text: "영역 왼쪽 위에 경계 이름을 경계 색 바탕에 흰 글자로 적습니다. 노드처럼 이름표에 마우스를 올리고, 클릭하고, 두 번 클릭합니다.",
          },
          band: {
            term: "구성원 띠",
            text: "구성원 카드의 왼쪽 가장자리에 경계 색 띠가 붙습니다. 영역에 덮여도 띠가 없는 노드는 구성원이 아닙니다.",
          },
        },
        note: "색은 팔레트의 여섯 색 중 하나이며, 어느 경계인지는 이름표의 이름이 알려 줍니다.",
      },
      peek: {
        where:
          "이름표에 마우스를 잠시 올리거나 키보드로 포커스하면 이름표 가까이에 나타납니다. 구성원과 그 관계는 바로 강조됩니다.",
        parts: {
          head: {
            term: "머리",
            text: "경계 색, “경계”, 구성원 수, 이름, ID입니다.",
          },
          body: { term: "설명·경고", text: "노드와 같습니다." },
          tags: { term: "태그", text: "노드와 같습니다." },
        },
      },
      detail: {
        where:
          "이름표를 클릭하거나 Enter를 누르면 선택되고, 구성원과 그 이웃 밖은 흐려지며 문서 패널이 이 경계의 상세로 바뀝니다. 구성원이 없는 경계는 문서 요약의 경계 목록에서 고릅니다.",
        parts: {
          head: {
            term: "머리",
            text: "제목은 이름입니다. 그 아래에 색과 팔레트 이름, 구성원 수, ID, 설명 전체를 보여 줍니다.",
          },
          members: {
            term: "구성원",
            text: "속한 애플리케이션과 데이터 저장소입니다. 누르면 그 노드가 선택됩니다. 검증 경고가 있으면 이 위에 먼저 나옵니다.",
          },
          tags: { term: "태그·메타데이터", text: "기록된 값을 전부 보여 줍니다." },
          code: { term: "코드 보기", text: "노드와 같고, 이 경계의 JSON을 보여 줍니다." },
        },
        note: "구성원의 요약 창과 상세 패널에도 소속 경계의 이름이 보이며, 패널에서는 그 이름을 눌러 경계를 고릅니다.",
      },
    },
    cluster: {
      title: "클러스터",
      example: "예: orders.created.v1이 속한 클러스터 kafka-orders",
      canvas: {
        where: "클러스터에 속한 채널마다 카드에 보입니다.",
        parts: {
          line: {
            term: "클러스터 줄",
            text: "채널 이름 아래에 클러스터 색 네모와 클러스터 이름을 적습니다. 이름이 길면 카드 가장자리에서 자릅니다.",
          },
        },
        note: "클러스터는 영역을 그리지 않습니다. 채널은 애플리케이션 사이사이에 놓이므로 영역을 그리면 경계를 가로지르게 됩니다. 채널 이름 아래의 네모와 이름은 같은 색이어도 경계 구성원의 띠와 모양이 다릅니다.",
      },
      peek: {
        where: "클러스터에 속한 채널에 마우스를 잠시 올리거나 키보드로 포커스합니다.",
        parts: {
          line: {
            term: "클러스터",
            text: "채널 요약 창의 머리 끝에 클러스터 색과 이름 전체를 보여 줍니다.",
          },
        },
        note: "캔버스에 클러스터 자체인 요소가 없어 클러스터의 요약 창은 따로 없습니다.",
      },
      detail: {
        where:
          "문서 요약의 클러스터 목록이나 채널 상세의 “클러스터” 줄에서 고르면, 소속 채널과 그 이웃 밖은 흐려지고 문서 패널이 이 클러스터의 상세로 바뀝니다.",
        parts: {
          head: {
            term: "머리",
            text: "제목은 이름입니다. 그 아래에 색과 팔레트 이름, 속한 채널 수, ID, 설명 전체를 보여 줍니다.",
          },
          members: {
            term: "채널",
            text: "구성원 목록입니다. 누르면 그 채널이 선택됩니다. 검증 경고가 있으면 이 위에 먼저 나옵니다.",
          },
          tags: { term: "태그·메타데이터", text: "기록된 값을 전부 보여 줍니다." },
          code: { term: "코드 보기", text: "노드와 같고, 이 클러스터의 JSON을 보여 줍니다." },
        },
        note: "편집 모드에서는 패널 위쪽의 연필·휴지통으로 클러스터를 고치고 지웁니다.",
      },
    },
    example: {
      gatewayDescription: "카드 결제 승인과 매입을 처리하는 외부 결제 대행사",
      gatewayNote: "승인 응답이 3초를 넘기면 웹훅으로 결과를 받는다.",
      requestLabel: "결제 승인 API",
      publishLabel: "주문 상태 변경",
      publishDescription: "주문 생성·결제·취소 이벤트를 주문 토픽으로 발행한다",
      snippetTitle: "이벤트 스키마 (발췌)",
      boundaryDescription: "주문을 받고 결제 상태를 따라가는 주문 시스템",
      clusterDescription: "주문 이벤트를 나르는 Kafka 클러스터",
    },
  },
  share: {
    title: "공유와 삽입",
    intro:
      "공유 링크는 주소에 문서 전체를 싣습니다. 링크를 연 사람은 보기 전용 페이지에서 문서를 읽고 내 작업 공간으로 가져올 수 있습니다. 이 페이지는 위키처럼 다른 사이트의 페이지 안에도 넣을 수 있습니다.",
    steps: [
      {
        title: "공유 링크 복사",
        text: "작업 공간에서 아무것도 선택하지 않은 채 문서 패널 위쪽의 링크 버튼을 누릅니다. 지금 문서를 실은 공유 페이지의 주소가 클립보드에 복사됩니다. 편집한 내용은 들어가고, 읽기 모드에서 옮긴 자리와 스냅샷은 빠집니다. 링크가 길어 메신저에서 잘릴 수 있으면 패널이 알리고 내보낸 파일도 함께 보내라고 권합니다. 링크로 만들기에 너무 큰 문서는 복사하지 않습니다.",
      },
      {
        title: "읽기",
        text: "공유 페이지는 문서를 읽기 전용 캔버스에 그리고 문서 패널과 읽기 독을 둡니다. 옮긴 자리와 선택은 페이지를 떠나면 사라지고, 문서는 저장하지 않습니다. 언어를 바꿔도 같은 문서가 열립니다. 링크를 읽지 못하면 파일 가져오기처럼 이유를 알려 줍니다. 휴대폰에서는 빈 곳을 끌어 화면을 옮기고, 두 손가락으로 확대·축소하고, 노드를 두 번 탭해 상세를 엽니다. 터치로는 요약 창이 열리지 않습니다.",
      },
      {
        title: "내 작업 공간으로 가져오기",
        text: "공유 페이지 위쪽의 “내 작업 공간으로 가져오기”를 누르면 문서가 이 브라우저의 내 작업 공간에 새 문서로 추가되어 열립니다. 다시 누르면 사본이 하나 더 생깁니다. 프레임 안에서는 이 버튼이 새 탭을 엽니다. 다른 사이트의 프레임 안에서 쓰는 저장소는 직접 연 작업 공간과 따로 나뉘기 때문입니다. 프레임 밖에서는 휴대폰처럼 작업 공간이 쓰기에 작은 창이면 버튼이 없습니다. 그 크기의 작업 공간에는 안내만 보이기 때문입니다. 가져오지 못하면 그 이유를 알려 줍니다.",
      },
      {
        title: "삽입",
        text: "공유 링크를 `iframe`의 `src`에 넣습니다. 프레임 안에서는 워드마크와 “내 작업 공간으로 가져오기”가 새 탭에서 열립니다. `sandbox` 속성을 쓰면 페이지가 동작하는 데 `allow-scripts allow-same-origin`이, 새 탭을 여는 데 `allow-popups allow-popups-to-escape-sandbox`가 필요합니다. 캔버스는 페이지의 바 아래 영역이 너비 360px, 높이 240px 이상일 때 보입니다.",
      },
      {
        title: "링크 직접 만들기",
        text: '공유 페이지는 `#json=` 뒤에 퍼센트 인코딩한 문서 JSON도 읽습니다. `encodeURIComponent(JSON.stringify(doc))`로 만들면 됩니다. 주소창에 JSON을 직접 써도 되지만, 문서 안에 원래 있던 `%`는 `%25`로 써야 합니다. 더 짧은 `#deflate=` 링크는 앱처럼 JSON을 zlib으로 압축하고 base64url로 바꿔 만듭니다. Node에서는 `zlib.deflateSync`와 `toString("base64url")`을 씁니다. 아래 Python 예시의 출력을 공유 페이지 주소 뒤에 붙이면 되고, 끝의 `=`는 그대로 둬도 됩니다.',
      },
    ],
    embedLabel: "공유 페이지 삽입",
    scriptLabel: "deflate 링크 만들기",
    note: "링크를 가진 사람은 누구나 문서를 읽을 수 있습니다. 문서는 서버를 거치지 않고 주소에 통째로 실려 갑니다. 나중에 문서를 고쳐도 링크는 바뀌지 않으니, 바뀐 내용을 공유하려면 링크를 새로 복사하세요.",
  },
  ai: {
    title: "AI로 문서 쓰기",
    intro:
      "AI 모델은 형식의 규칙을 받으면 문서를 대신 쓸 수 있습니다. 이 사이트는 규칙을 모델용 영어 명세로 제공하며, 명세는 이름·설명·메모를 사용자의 언어로 쓰라고 모델에게 안내합니다.",
    files: {
      spec: "모델용 문서 형식 명세(Markdown)입니다. 모든 속성, 관계마다의 방향, 검증, 기존 문서 고치기, 문서를 넘기는 법, 완전한 예제를 담습니다.",
      llms: "웹을 읽는 모델이 처음 읽는 안내입니다. 사이트의 모든 페이지가 이 파일을 가리킵니다.",
    },
    steps: [
      {
        title: "규칙 주기",
        text: "웹을 읽는 모델에게는 사이트나 명세의 주소만 주면 됩니다. 웹을 읽지 않는 채팅에는 코드 모달(“문서 코드 편집”, 위의 편집 설명 참고)을 열고 위쪽의 “AI용 규칙 복사”를 눌러, 복사한 글을 요청과 함께 붙여 넣습니다. 복사한 글은 사이트와 공유 페이지의 주소로 시작하므로 모델이 링크를 만들 수 있습니다.",
      },
      {
        title: "돌려받은 JSON 붙여 넣기",
        text: "지금 문서를 고치려면 그 문서의 코드 모달에서 글을 돌려받은 JSON으로 바꾸고 저장합니다. 새 문서나 지금 문서 곁에 둘 계획이라면 붙여 넣을 문서를 먼저 만듭니다. 새 문서는 “새 문서 만들기”로, 계획은 “반영 예정”에 체크한 “문서 복제”로 만듭니다. `.json` 파일로 저장해 가져와도 되며, 가져오면 늘 새 문서로 추가됩니다. 답변 전체를 복사했을 때처럼 글 전체를 감싼 코드 펜스 하나는 무시하고 읽습니다. 저장할 때 직접 고친 글과 같은 검사를 거쳐 오류와 경고를 줄 번호와 함께 보입니다.",
      },
      {
        title: "링크로 받기",
        text: "새 문서라면 코드를 실행할 수 있는 모델은 위 “링크 직접 만들기”처럼 만들고 다시 풀어 확인한 공유 링크도 줍니다. 링크를 열어 공유 페이지에서 문서를 읽고 내 작업 공간으로 가져옵니다. 모델에게 건넨 문서를 고친 결과와 코드 도구가 없는 모델은 JSON만 줍니다.",
      },
    ],
    note: "검증은 형식을 확인할 뿐 요청한 내용인지는 확인하지 않습니다. 방향을 거꾸로 적은 요청 관계나 경계 밖에 남은 노드도 검증을 통과하므로, 문서를 두기 전에 관계의 방향과 소속을 확인하세요.",
  },
};

export const guideContent: Record<Locale, GuideContent> = { en, ko };
