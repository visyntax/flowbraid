# Architecture

## Scope

Flowbraid is a web app for recording and understanding the flow between applications, message channels and data stores. It covers the following. All six pages are static pages in English and Korean.

- The model and validator of the document format (the core package)
- Home page: shows what the app records with a small canvas figure and sample cards, and leads to the workspace, the samples and the guide.
- Workspace page (`/app`): reads and edits the user's documents saved in the browser with the document list, the canvas, the peek and the document panel. It takes snapshots of a document, duplicates a document to draw a planned document, and compares a document with a snapshot or another document on the canvas and in the panel.
- Samples page (`/samples`): reads the sample documents on the same screen and copies them into the user's workspace. The part of the address after `#` is the sample shown.
- Guide page (`/guide`): explains the document format and how to use the canvas.
- Share page (`/share`): shows the document carried after `#` in the address, view-only. The workspace's "Copy share link" makes this address, and the page can be embedded in another site's iframe.
- Import page (`/app/new`): the share page's "Copy to my workspace" opens it with the same part after `#`. It saves that document as a new document in the user's workspace and then moves to the workspace.

## Repository layout

- Root: an npm workspace with `packages/*` and `apps/*` and one `package-lock.json`. The root `package.json` (`flowbraid-monorepo`, private) holds the npm scripts and the dev tools that check the whole repository, with the shared TypeScript settings (`tsconfig.base.json`) and Biome.
  - Vite is pinned at the root to the same version as in `apps/web`, so npm installs one Vite for Vitest and the web app.
  - `dev` and `build` run inside `apps/web`, because React Router's prerender preview server looks for `app/root.tsx` relative to the current working directory. Type generation and type checks take the folder as an argument instead (`react-router typegen apps/web`, then `tsc --project` for each package and for the root config files).
  - Tests run once from the root: `vitest run` runs the projects in the root `vitest.config.ts`, named after their packages (`--project flowbraid` or `--project flowbraid-web` runs one), and the Node tests of `scripts/` follow.
- `packages/core`: the core package `flowbraid`, private until it is published to npm. It holds the document model ([Core package](#core-package)).
  - Its `exports` points at the TypeScript source (`src/index.ts`), so the web app, Vite, Vitest and `tsc` read it without a build step.
  - It has no runtime dependencies. It does not depend on the DOM or React, and it cannot reach `flowbraid-web` by package name, so it does not import the web app.
  - Its `tsconfig.json` sets `types: ["node"]`, because the link code and its tests use web APIs that Node also provides, together with `node:crypto` and `node:zlib`.
- `apps/web`: the web app package `flowbraid-web` (private), built with React Router Framework Mode, Vite, React, React Flow, dagre, i18next and Tailwind CSS. It is the Vite root and has its own `package.json` with the app's dependencies, including `flowbraid`, which npm links to `packages/core`. Its code is in `apps/web/app`, mapped under [Presentation layer](#presentation-layer).
- `apps/web/public`: static files copied as they are into the build output: `llms.txt` and the format specification that models read (see [Static rendering](#static-rendering)).

## Style loading

How the styles are split and loaded is in the design guide's [Where styles live](./design-guide.md#where-styles-live) and [Ownership](./design-guide.md#ownership). `app/app.css`, which `root.tsx` imports, holds the one global chain and the `:root` tokens, and every other style is a CSS Module that the component owning it imports directly. Components do not import the global CSS themselves. These shared parts have rules of their own:

- `components/workspace/workspace-frame.module.css` owns the layout that the workspace, samples and share pages share ([Workspace frame](#workspace-frame)), and the pages fill only the list column and the canvas box. The canvas column sets its height including its border, and `.graph-canvas` in `react-flow.css` fills its parent's content box without a border, so the frame does not select the graph's internal classes. The drawer sits inside the canvas column's border, so the canvas keeps the supported width and React Flow's actual content size, coordinates and zoom.
- `components/ui/code-block.tsx` is the read-only code block that the panel's code view, the snippets in the details and the guide's JSON share. Titles and language labels belong to the caller, and its variants follow the rule for [variables set where they are used](./design-guide.md#variables-set-where-they-are-used).
- `components/ui/button.tsx` has `Button`, whose default type is `button`, and `LinkButton` for navigation. Both pass on the native and router props and the ref, and own only the color variant and the size. Where each is used is in [Buttons and current items](./design-guide.md#buttons-and-current-items).
- `styles/selectable.module.css` holds the color states of the current item. The header, the language switch and the document list add its classes next to their own, and keep their defaults, geometry and typography.

## Core package

`packages/core` implements the [document format](./document-format.md). Its entry point is `packages/core/src/index.ts`, and the web app imports it only by the package name, `flowbraid`.

- `document.ts`: the document types and the format's constants, such as the versions, the node and edge types, the document statuses and their default, the palette, the boundary and cluster kinds (groups in the code) and the recommended ID pattern and platforms. It is the one place for these rules:
  - The property lists (`documentProperties`, `nodeProperties`, `edgeProperties`, `groupProperties`, `snippetProperties`, `linkProperties`, `positionProperties`): the properties the format defines for each kind of object, in the format's order. The structure check walks them, comparison and document edits follow their order, and the web app tells the format's properties from others by them.
  - `carriesEvents`: which edge types record events, that is the message types. The semantic check `non-message-events` uses it, and so does every place in the web app that decides whether to show events.
  - `paletteColors`: the palette of boundary and cluster `color`, in the order in which the canvas gives colors, per kind, to boundaries and clusters without one ([Boundaries](./design-guide.md#boundaries) and [Clusters](./design-guide.md#clusters) in the design guide).
  - `isMetadataValue`: the rule for one metadata value. The structure check and the metadata fields use it for every value.
  - `endpointPatterns`: the normal ends of each edge type ([Connection rules](#connection-rules)).
- `validate.ts` and `issues.ts`: validation and its issues. `json-spans.ts`: where values are in JSON text.
- `edit.ts`: edits, suggested IDs and the connection checks. `compare.ts`: what differs between two documents.
- `document-file.ts` and `document-link.ts`: the file format and share links, in the core so that a server or a CLI can read the same files and links. Their rules are under [JSON files](#json-files) and [Share links](#share-links), with the workspace code that uses them. The browser download stays in the web app's `components/workspace/document-file.ts`.

### Types and validation

- The document types are written out in `document.ts`, with index signatures for the properties the format does not define, which pass the structure check unchanged. A type test checks that each property list names exactly the properties of its type.
- `parseDocument` validates JSON text and `validateDocument` a parsed value; both return `{ document, issues, valid }`. The three stages, structure, references and semantics, also have their own functions (`validateStructure`, `validateReferences`, `validateSemantics`). When the structure is valid, `document` is returned even with reference errors, and `valid` only says whether there are errors.
- `document` is the validated input value itself. Validation changes no value, so the document keeps its property order and the properties the format does not define.
- The structure check reports every value that fails, in the order of its walk: an object's properties in the format's order, and a list's items and a metadata object's keys in their own order. Version support and duplicate IDs are checked after the walk.
- The walk gives a failing value one issue: an absent required property is `missing-property`, a `format`, `status` or `type` outside its allowed values is `invalid-value` whatever its type, any other value of the wrong type is `invalid-type`, and only a value of the expected type is checked for emptiness (`empty-value`). A metadata value that is neither a string nor a list of strings is `invalid-type` at its key, with `string | string[]` expected.
- Metadata keys are read as own properties, so the key `__proto__`, which `JSON.parse` keeps as an own property, is checked like any other.
- Issues are a union discriminated by `code`, each with a `severity`, a `path`, an English `message` and per-code details. Screen text is translated from the code, the path and the details: `issueText` in the web app's `components/graph/issues.ts` makes the one-line text for every code, and the English `message` never stands in for it, so the type check fails when a new code has no text.

### JSON positions

- `readJsonSpans` accepts and rejects the same text as `JSON.parse`, but returns where each value is in the text instead of the value: its start and end, where a property's key starts, and the children of objects and arrays. It follows open objects and arrays with a list, so it reads any depth that `JSON.parse` accepts. A key that appears twice takes the last value, as in `JSON.parse`.
- For rejected text it returns where reading stopped (the first character that cannot continue, or the text's length if the text ended early) and what had to come there, one of the cases the code dialog puts into words ([Code editing](./design-guide.md#code-editing) in the design guide).
- `spanAt` finds the value at an issue's path or else the closest value on the way (for a missing property, its object), and `textPosition` gives the line and column counted from 1, in UTF-16 units. The code dialog uses them to show where a problem is.

### Document edits

- Edits add, update, rename and delete nodes, edges, boundaries and clusters, record node positions, and change the document's own fields: the name, description, environment, as of, status, notes, links and metadata.
- Every edit returns a new document and leaves the input as it is, keeping untouched elements and unknown properties. When nothing changes, it returns the input document itself. A list is unchanged when it holds the same items in the same order; snippet and link items and objects such as metadata are unchanged only when they are the same object.
- Positions are recorded rounded to integers, for a moved node or, from a given layout, for the nodes without a position.
- Adding appends to the end, for a boundary or a cluster to the end of its kind. Updating changes only the given properties and removes those given as `undefined`; it does not change an edge's ends. A document field the document did not have goes before the first property that follows it in the format, the place the format sets, so it does not end up after the nodes and edges.
- References follow the edit. Deleting a node deletes the edges that start or end at it, and renaming it changes their `from` and `to`. Deleting a boundary or a cluster removes the `boundary` or `cluster` of the nodes that point at it and keeps the nodes, and deleting the last one of a kind leaves no empty list; renaming one changes those nodes' property. Renaming an edge changes only its ID, since nothing refers to edge IDs.
- Node, edge, boundary and cluster IDs are separate namespaces. Adding and renaming do not take an ID that another item of the same namespace has, and renaming does not take an empty ID.

### Suggested IDs

- A suggested ID lowercases its source text, replaces each run of characters outside a–z, 0–9, `.` and `_` with one `-`, and strips separators from both ends. If another item of the same namespace has the ID, it appends `-2`, `-3` and so on.
- Nodes (`suggestNodeId`): from the name, or the node kind if nothing is left (a name written in Korean, for example).
- Edges (`suggestEdgeId`): from `from-type-to`. The type always remains, so the ID is never empty.
- Boundaries and clusters (`suggestGroupId`): from the name, or the kind's name (`boundary`, `cluster`) if nothing is left.

### Connection rules

- `endpointPatterns` in `document.ts` is the one place for the normal endpoint patterns of flow edges (message edges and data store writes and reads) and of requests; the semantic check (`endpoint-pattern`) and the connection checks share it. A pattern is, per edge type, a list of source node types and a list of target node types, and every pair of them is normal (a route can go anywhere among channels and data stores).
- The connection checks in `edit.ts`:
  - `canStartEdge`: whether an edge of a type can start from a node type.
  - `canConnect`: whether two nodes can be joined with a type: a normal pattern, and no edge back to the same node unless it is an influence.
  - `edgeTypesBetween`: which types can join two nodes: at most one flow type, a request between two applications, and influence.
  - `flowTypeBetween`: the flow type the two ends decide, one of `flowEdgeTypes` (the message types plus write and read, the types the flow tool decides from the two ends), or none.
- The connections `canConnect` allows raise no validation warnings or errors, and the others do.

### Document comparison

- `compareDocuments` returns what differs between two documents that pass the structure check. The workspace uses it to compare a document with a snapshot or another document, on the canvas, in the compare bar and in the panel's comparison list.
- Nodes, edges, boundaries and clusters are paired by ID within each kind: an ID only in the later document is added (`added`), one only in the earlier document removed (`removed`), and one in both with at least one different property changed (`changed`). So changing an ID comes out as a removal and an addition. Each list runs added, removed, changed; added and changed follow the later document's order, and removed the earlier document's. The document's own properties come separately.
- A changed property is the property name and the two values, `undefined` on a side that lacks it. The properties the format defines come first in the format's order, then properties outside the format in the later document's key order, then keys only the earlier document has.
- The pairing `id`, the presentation properties (node `position`, boundary and cluster `color`) and the document's four lists are not compared. So when the first edit records the automatic layout's positions, no difference appears.
- The document `status` (`applied`) and node `external` (`false`) have defaults set by the format: missing and the default count as the same value, and the changed values show the default too. Every other value counts as written, so a missing list and an empty list differ, and so do a missing value and `null`.
- `tags` and `events` are compared as sets, ignoring order and duplicates; snippets, links and list values in metadata are compared including order. Objects are equal when they have the same properties and values, whatever the key order.
- Metadata is compared key by key, and one changed key is one changed property, which names the `key`. Missing metadata has no keys, like `{}`.
- Only own properties are read, and the rules are kept in `Map` and `Set`, so a property or metadata key named `__proto__` is compared like any other name.

### Sample documents

- The sample documents are web app content in `apps/web/app/samples/`, not part of the core. The five public samples are listed in `components/workspace/samples.ts`, which the samples page and the home page's sample cards show. The document format describes them under [Examples](./document-format.md#examples).
- `commerceExample` is the format document's main example and `commercePlanExample` its planned document. `inventoryExample` is a small example without `position`, with two data stores: the outbox and CDC one, and the search index. `settlementExample` is a reading example that holds boundaries and clusters, a data store inside a boundary and every optional property except the document `status`, and has three deliberate validation warnings (`channel-boundary`, `endpoint-pattern`, `unknown-color`). `trackingExample` is a reading example in which every application has a `platform` and some applications are external.
- Every sample validates without warnings, except the settlement sample's deliberate ones, round-trips through JSON text and uses the recommended IDs.
- `peek-review.ts` holds two positioned documents for checking how the peek avoids label groups, and that hovering a label chip and focusing it with the keyboard give the same placement. Their steps are in each document's description and notes and in its metadata `steps`. They appear only on the samples page of the dev server.
- The core's tests use frozen copies of the four public sample files in `packages/core/test/fixtures/`, test data that does not follow edits to the samples.

## Static rendering

The app uses React Router's `ssr: false` and an explicit `prerender` list: the build renders every page in English and Korean, at the paths that derive from the page list ([Languages and routes](#languages-and-routes)). Deployment needs only `apps/web/build/client`. The repository's Docker image (`docker/Dockerfile`) serves this folder with nginx; how to run it and the path, 404 and cache rules are in [Static deployment in the README](../README.md#static-deployment).

### Files for models

The files that models read are in `apps/web/public`. Vite copies them into the build output as they are, and the dev server serves them at the same addresses. The public address is not decided yet, so the links in the two files are relative, and a model opens them on the host of the page it read. They point at files in `public` or at prerendered routes.

- `llms.txt`: what the site is, that a document is one JSON value with `format: "flowbraid"` and `version: 1`, a summary of how to hand over a document, and links to the specification, the guide, the samples, the workspace and the share page.
- `flowbraid-format.md`: the English specification for models that write documents. The canonical rules are in the [document format](./document-format.md); this file is a derived document for distribution that restates the same rules from the writer's side. It covers output rules, writing principles (only defined properties, only the facts given, checking the meaning), properties, relationship directions, boundaries, clusters and the color advice (distinct palette colors in a new document, existing colors kept when editing), layout without positions, validation and issue codes, editing an existing document, how to hand over a document, and a complete example.
  - The complete example has no errors or warnings, no positions and recommended IDs, with a different palette color for each boundary and cluster.
  - The handover is always JSON. Only a model that writes a new document and can run code adds a share link (`#deflate=`), and only a link that is at most `SHARE_WARN_CHARS` characters long in all and that it decoded again to the same JSON.
  - The result of editing a document the user handed over is JSON only, to paste into that document's code dialog: opening it as a link would add another copy, and new nodes without positions could overlap nodes that have positions.
- The root layout (`root.tsx`) puts `<link rel="describedby" href="/llms.txt">` in the `<head>` of every page, the discovery path llmstxt.org recommends. Section 10 of the guide links both files, and the code dialog's "Copy rules for AI" copies the specification.

### Built HTML

Every prerendered page except the share page has the header's workspace, samples, guide and repository links and the language links. Without JavaScript, each page holds the following.

- Home: the introduction, the workspace and samples links, the canvas figure (cards, chips, a boundary and lines), a card for each public sample (the name, the node and relationship counts, the planned badge, the thumbnail and a `/samples#<id>` link), and the guide link. The figure and the thumbnails are HTML and SVG with coordinates computed at render time, so they are the same without scripts.
- Samples: the sample list, and the first sample's title, environment, as of, description, notes, links and metadata, its text summary and the translated UI text. The build does not know the address's `#`, so it is always the first sample.
- Workspace: the frame without a document, and a notice that JavaScript is required, shown only where scripts are off. Documents exist only in the browser, so the build cannot know them.
- Guide: the whole text, including the example flows, tables, JSON examples and the legend.
- Share: instead of the site header, a one-line bar with the wordmark, the title used before a document is read, the view-only label and the language links; the frame without a document; a message that the link is being read, shown only with scripts; and the JavaScript notice, shown only where scripts are off. The document is after `#` in the address, so neither the build nor the server knows it. The meta `robots` is `noindex`, and there are no hreflang alternate links.
- Import: under the site header, a visually hidden heading, a message that the document is being copied to the workspace, and the share page's JavaScript notice, shown under the same conditions as on the share page. The meta `robots` and the hreflang links are as on the share page.

The `<head>` of every HTML file, the fallback for unknown paths included, has an inline script that moves to the remembered language ([Languages and routes](#languages-and-routes)). The root layout puts it right after `<meta charSet>`, but React writes the head's title, meta and link elements (module preloads included) first, so in the built HTML it is the first script, after those elements and before the stylesheets. Preloads do not run code. The script text is only the self-contained function in `app/routing/locale-memory.ts`, serialized with `.toString()`, and the storage key.

`GraphCanvas` renders the same text fallback in the first render on the server and in the browser, and after mounting it switches to React Flow when the graph area has the supported width (`MIN_CANVAS_WIDTH` by default, the small-screen width on the share page). The canvas depends on the browser's size and is not computed at build time. The supported sizes and the notice shown below them are in [Supported sizes](./design-guide.md#supported-sizes) in the design guide.

## Languages and routes

- The default language is English (`/`), and Korean is `/ko`. The URL decides the language, which is applied to `html lang`, the metadata and the UI. The app does not move by the browser language (`navigator.languages`).
- Unknown paths get the shared `__spa-fallback.html`, generated in the default language, so without JavaScript an unknown Korean path also stays in English; the prerendered `/ko` pages are Korean without JavaScript. `entry.client.tsx` sets the actual URL's language on `document.documentElement.lang` before hydration: React may not fix attribute mismatches during hydration, so the DOM and the first React render are aligned first. After that, `Layout` in `root.tsx` updates the language on in-app navigation.

### Page list and language links

- Route registration, the static generation list, the language links and the hreflang links derive from `pages` in `app/routing/manifest.ts`. The share and import pages handle only the document a link carries, so they emit no hreflang alternate links (`alternateLinksFor`) and are not among the header's page links.
- The language switch links to the same page in the other language, found by the path without the language prefix, and on unregistered paths to the home page.
- Where the part after `#` is the page's state (`keepsHash`: the document on the share and import pages, the shown sample on the samples page), the language switch appends the address from `#` on, so it keeps the same document or sample.
  - The built HTML does not know the part after `#`, so it is added to the link address in the render after hydration (`useHydrated` in `components/ui/use-hydrated.ts`).
  - If the first render differed from the built HTML, React would not fix that attribute during hydration, and the document would be missing from new tabs opened with a modifier key, the middle button or the menu, and from copied link addresses.

### Remembered language

- The language picked in the language switch is remembered as `en` or `ko` in `flowbraid-locale` in `localStorage` (`app/routing/locale-memory.ts`). A click on a language switch link, a click with a modifier key (a new tab or window) and a middle click write it; opening a page does not change it. If writing fails, the navigation still happens.
- With Korean remembered, the head script ([Static rendering](#static-rendering)) moves an address without a language to the same address with `/ko`, using `location.replace`, so the query string and the part after `#` carry over and the original address does not stay in the history. `/` becomes `/ko`, and an unknown path becomes the Korean 404. The address's language is judged by its first segment, as `localeFromPathname` does, and a `/ko` address is not moved even when English is remembered. With any other value, or nothing remembered, the address decides.
- The memory applies to documents that load the HTML anew: direct entry, reload, a new tab, and a back or forward navigation to another document that the back-forward cache cannot restore. In-app navigation, back and forward between history entries of one document, and pages restored from the back-forward cache follow the address. The browser decides whether to restore from the cache, so a back navigation to another document can go either way. Tabs already open stay as they are until they are reloaded.
- If storage cannot be read (site data blocked, or a sandboxed iframe without `allow-same-origin`) or the move is refused, the page shows as its address says. Storage inside an iframe on another site is partitioned under that site, so a share page embedded in an iframe does not read the language the user remembered by opening Flowbraid directly.
- Once the move starts, the browser aborts the original document and stops its parser (the HTML standard's navigate aborts the current document). The original document does not read its body, stylesheets or app, so it is not painted and saves nothing, and the previous screen stays during the move. If the move is stopped or fails, the original document without a body or the browser's error page remains, and a reload moves again. This behavior was checked in Chrome, not in Firefox or Safari.
- Accepted limits:
  - A language switch link opened in a new tab from the browser's menu or by dragging is not remembered.
  - A page reached with Back can show a different language from the same page after a reload.
  - Someone who enters on a `/ko` page and never picks a language sees English on the next visit to an address without a language.
  - A stopped or failed move leaves a page without a body or the browser's error page, as above.
  - A share page view or an import that moves to the remembered language leaves two requests in the access log.

### Translations

- The translation catalog is `app/i18n/resources.ts`. A type check makes Korean have the same key set as English.
- The guide's long text is in `app/i18n/guide.ts` as a `GuideContent` object per language, and short UI text such as headings and links stays in `resources.ts`.
  - The shared type keeps the structures aligned. Items with fixed values, such as components and relationships, are `Record`s, so the type catches missing values.
  - The two languages' guide texts have the same keys and list lengths, with no empty strings or unbalanced markup.
  - `components/guide/inline.tsx` renders the `` `code` `` and `**emphasis**` marks in the text strings.
- An i18next instance is created per provider, so different languages do not share a global instance during the build.

## Presentation layer

The web app's presentation is in `apps/web/app`:

- `routes` (one module per page, wrapped in the page frame by `root.tsx`; see [Pages](#pages)), `routing` (the page manifest and the remembered language; see [Languages and routes](#languages-and-routes)) and `i18n` (the translation catalog and the guide's text).
- `components/graph`: the canvas, and the graph vocabulary (cards, chips, glyphs, the peek, boundaries, the legend) that the panel, the dialogs, the guide and the home page reuse (see [Graph files](#graph-files)).
- `components/workspace`: the frame of the workspace, samples and share pages, the document list, the drawer and its views, the dock, the dialogs, and browser storage, files and links.
- `components/guide`: the guide's example flow, information-levels drawings and inline markup. `components/home`: the home page's canvas figure.
- `components/ui`: what all pages share, such as the page frame, the header and language switch, buttons, code blocks and the error page.
- `samples` holds the sample documents, and `styles` the base CSS and the modules several pages share (see [Style loading](#style-loading)).

### Graph files

- Canvas: `graph-canvas.tsx` (the React Flow canvas with its interaction, editing and tools), `canvas-model.ts` (document to canvas, positions and layout, the relationship tools' rules), `canvas-comparison.ts`, `canvas-selection.tsx`, `canvas-interaction.tsx`, `canvas-reveal.ts`, `selection-toolbar.tsx`, `boundary-layer.tsx`, `peek.tsx` and `peek-placement.ts`.
- Cards and lines: React Flow's custom node and edge (`graph-node.tsx`, `graph-edge.tsx`) and the label chips (`edge-labels.tsx`), with the parts that the guide and the home figure reuse (`node-card-content.tsx`, `breakable-name.tsx`, `edge-style.ts`).
- Vocabulary and words: glyphs (`glyphs.tsx`), kind glyphs and labels (`kind-label.tsx`), palette colors (`palette.ts`, `color-swatch.tsx`), accessible names (`describe.ts`; see [Accessible names and descriptions](./design-guide.md#accessible-names-and-descriptions)), issues and their text (`issues.ts`), comparison words (`change-text.ts`) and boundary and cluster text by kind (`group-text.ts`).
- `flow-legend.tsx` is the guide's legend, in the static HTML too, and `document-thumbnail.tsx` draws the home page's sample thumbnails.
- The graph's global CSS (`react-flow.css`, `boundary.css`, `palette.css` and the others) is in the app's CSS chain (see [Where styles live](./design-guide.md#where-styles-live)). How the graph looks and behaves is in [Components and the graph](./design-guide.md#components-and-the-graph) and [Graph layout](./design-guide.md#graph-layout).

### From document to canvas

- `buildCanvas` in `canvas-model.ts` turns a core document into React Flow nodes and edges and the boundaries and clusters to draw, with each element's validation issues and, while comparing, its change mark. React Flow's Node and Edge types are not the domain model.
- Selection, zoom, emphasis and coordinates moved in reading mode are screen state and are not written to the document. Node and line selection and coordinates are React Flow's local state, and moved coordinates return to the document's values when the document changes or the canvas mounts again. Boundary and cluster selection is in `CanvasProvider` (see [Canvas selection](#canvas-selection)).
- Edits reach the document as follows: the canvas sends moves in editing mode and the deletion of nodes and lines through the workspace's `onChange`; the node dialog records editing and adding nodes, membership and new boundaries and clusters included; the connection dialog records lines, and the boundary and cluster dialog (`GroupModal`) boundaries and clusters; the workspace records connecting relationships, deleting boundaries and clusters and saving the code dialog.
- The model leaves out boundaries and clusters without members and lines whose end nodes are missing. Only applications and data stores count as boundary members and only channels as cluster members (see [Boundaries](./design-guide.md#boundaries) and [Clusters](./design-guide.md#clusters)).
- `placedPositions` is where the canvas puts each node: its `position`, or else dagre's layered layout (`autoLayout`, in `CANVAS_DIRECTION`). Drawing, freezing positions on edit and the comparison canvas all use it. dagre gets IDs based on each node's place instead of document IDs, because graphlib uses IDs as plain object keys and an ID such as `constructor` would collide with `Object.prototype`.
- `keepLayout(edit)` records `placedPositions` for the nodes without a position in the same step as an edit that changes the document, so the automatic layout does not reshuffle the screen (see [Moving nodes](./design-guide.md#moving-nodes)). Canvas edits and saves in the node, connection, boundary and cluster dialogs go through it. `keepCodeLayout(shown, next)` does the same for the code dialog's document, by the rules in [Code editing](./design-guide.md#code-editing), and returns `next` as it is when every node has a position.
- `freeSpot` moves a new node's spot down and to the right, a step at a time, while it would overlap another node, and keeps the original spot when no step within its tries is free.
- When the document changes, the nodes and edges are rebuilt from `buildCanvas` during render, so React Flow never draws the previous graph for a frame. `carryOverNodes` and `carryOverEdges` keep the selection and a node's measured size, without which React Flow hides the node until it measures it again; positions come from the rebuilt nodes. Renaming keeps a node's place in `nodes`, so a new ID at the place of an ID gone from the document is the same node.
- The canvas renders a text fallback on the server and in the first client render. After mounting it follows its element's width with `ResizeObserver`, mounts React Flow at its minimum width or wider (`MIN_CANVAS_WIDTH` by default, the small-screen width on the share page) and returns to the fallback below it. `MIN_CANVAS_WIDTH` must equal the container query breakpoint in `components/workspace/workspace-frame.module.css` (see [Supported sizes](./design-guide.md#supported-sizes)).

### Cards, lines and chips

- `NodeCardContent` is the card text (the kind line, the name and a channel's cluster line) shared with the guide's example cards. It adds no wrapper, so the caller owns the outer card and its states and glyphs (on the canvas, `GraphNode`). `breakable-name.tsx` breaks channel and data store names after dots first, on the guide's cards too (see [Nodes](./design-guide.md#nodes)).
- `edge-style.ts` holds line colors, dashes and the arrowhead size, shared with the guide's drawings: `strokeFor` and `dashFor` give the default line, or while comparing the line of the change kind (see [Edges](./design-guide.md#edges)).
- The model gathers each node pair's labels and gives the pair's lines the order of its label groups by direction. The pair's first edge renders the HTML label group once through `edge-labels.tsx`, stacked by direction in `EdgeLabelRenderer`; CSS handles the height that line breaks and translation produce.
- A chip asks the canvas, through the context in `canvas-interaction.tsx`, for its edge's hover, selection and details, and a name tab for its boundary's. The context and the canvas's hover and peek state hold element kinds and IDs and the hover mode (peek, or highlight only), never DOM elements. Clicks and double clicks on a chip do not propagate to the first edge, the portal's React parent, so they are not handled twice.
- Scripts find the canvas's own elements by data attributes, not style classes (see [Ownership](./design-guide.md#ownership)): a chip by `data-edge-id`, its label group by `data-edge-group` on the shared parent of the chips and the direction headings, and a boundary's name tab by `data-boundary-id`. The peek placement and the selection toolbar use them, and the canvas looks up an event's target by `data-boundary-id` first, then by the `data-id` of React Flow's nodes and edges.

### Comparison canvas

- While the workspace compares, which happens only in reading mode, the canvas gets the union document as `doc`, `comparison` (a `key` and the change marks) and the later side's validation issues.
- `comparisonDocument` puts, after the later side's nodes, edges, boundaries and clusters, the ones only the earlier side has, as that side has them. The later side keeps the front places, so the issues and the colors decided by place match that document, and a node pair's lines, removed ones included, split and stack their labels as one group.
- Every node of the union has a position, so `buildCanvas` does not lay it out again: the later side's nodes take `placedPositions(after)` and removed nodes `placedPositions(before)`, moved aside with `freeSpot` when they overlap a node placed before them. A removed boundary or cluster is written with the color of its place on the earlier side, and each element keeps its own version's membership (see [Comparison](./design-guide.md#comparison)).
- `changeMarks(comparison)` turns the result into the marks `buildCanvas` takes, by kind and ID: the kind of change and, for a change, the changed property names, each once and in format order, so per-key metadata changes count as one property. Outside a comparison every mark is `undefined`.
- A new `key` (the kind and ID of the comparison target) fits the view again with `FIT_VIEW`, the initial fit's options, and React Flow defers that fit until it has measured the new nodes. Ending the comparison keeps the view (see [Graph layout](./design-guide.md#graph-layout)).
- `change-text.ts` holds the comparison words that the peek and the panel's comparison list share: `changeKeys` for the kinds of change and `propertyLabels` for property names, a `Map` because of names such as `__proto__`. `propertyLabel(kind, property)` gives a translation key only for a property that the format defines for that kind of element; any other property shows as its key.

### Canvas peek

- Timing, content and placement are in [The peek](./design-guide.md#the-peek), [Where the peek sits](./design-guide.md#where-the-peek-sits) and [What the peek shows](./design-guide.md#what-the-peek-shows). The canvas keeps the highlight target apart from the peek target, since hovering a line only highlights and Escape can close the peek while the highlight stays.
- For the peek, the canvas takes Escape from `document`'s keydown, because hovering leaves focus where it was, mostly outside the graph. It neither consumes the key nor skips one that the drawer or a slot's list has consumed, so an open peek closes together with whatever else the key does.
- A node's peek is placed from its position in the React Flow store. A relationship's peek, for hover and keyboard focus alike, finds the chip by `data-edge-id` on the current canvas and the label group as its closest `data-edge-group`; a boundary's peek finds the tab by `data-boundary-id` and has no group. Their screen boxes are read when the peek opens and converted to canvas coordinates, and `peek-placement.ts` avoids the whole label group first, then only the chip.
- The peek observes size changes of its own card, the chip and the label group and places itself again, so it follows translation and font loading.

### Boundaries and palette colors

- `boundary-layer.tsx` draws two layers inside `ViewportPortal`: the regions, under the lines and nodes with a negative `z-index` and without pointer events, and the name tabs, buttons with `data-boundary-id` and `nopan` above the nodes. React Flow raises a selected node to `z-index` 1000, so the tab layer is at 1001. It is `inert` while a node or relationship tool is in use.
- Only a tab with a comparison mark lays out its name and glyph in a row, so that the name shrinks first and the glyph follows. A tab without one stays a block that cuts the name with an ellipsis, because if the name's own box did, the edges of its first and last letters would be cut at fractional zoom levels.
- Both layers compute the regions with `boundaryBox` from React Flow's current nodes (`useNodes`) and their measured sizes, which is how a region follows drags in reading mode and waits for its members to be measured (see [Boundaries](./design-guide.md#boundaries)). `boundaryBox` widens the members' box by `BOUNDARY_PADDING`, and at the top also by `BOUNDARY_LABEL_SPACE` for the tab. The initial fit counts only nodes, so a top region can be cut off (see [Graph layout](./design-guide.md#graph-layout)).
- `paletteColorOf` in `palette.ts` decides the color a boundary or cluster is drawn in, and `unusedPaletteColor` the color written for a new one; the rules are in [Clusters](./design-guide.md#clusters) and [Editing nodes](./design-guide.md#editing-nodes). The palette classes are global in `palette.css`, and `ColorSwatch` is the color square before a boundary's or cluster's name in the peek, the panel, the summary, the boundary and cluster dialog and the guide.

### Canvas selection

- `CanvasProvider` in `canvas-selection.tsx` adds the selection of boundaries and clusters to the React Flow provider that one document's canvas and panel share. Nodes and lines keep their selection in React Flow, and selecting one kind clears the other. React Flow, in controlled state, clears a node selection one render late, so the boundary and cluster selection is cleared only when a node or line is newly selected.
- When the selected boundary's or cluster's ID disappears from its kind, the selection follows a new ID that appeared at the same place (a rename, and its undo and redo), and otherwise it is cleared. `carryOverNodes` recognizes a renamed node by the same rule.
- The selection, of any kind, is read and changed through `useCanvasSelection`, so the canvas works only inside `CanvasProvider`. Highlighting by hover and fading by selection come from `relatedTo`: an element's neighboring nodes and edges, and for a boundary or cluster those of all its members.
- React Flow clears a focused, selected node or line on Escape. Name tabs and chips are not React Flow elements, so the canvas finds them itself (`ownTargetAt`; a chip is drawn in a portal, outside its line in the DOM) and clears the selection, with focus staying on the button. A click on an empty area also clears a boundary or cluster selection (see [Keyboard on the canvas](./design-guide.md#keyboard-on-the-canvas)).
- `selectRequest` (`{ kind, id, ticket, focus }`): for each new ticket, once the node or line (`kind`, a node by default) is on the canvas, the selection changes to it, and with `focus`, focus moves to it once it is drawn. A node is awaited until it is measured, because before that it is hidden and cannot take focus, and a line is looked up again for a few frames, because React Flow draws it a little after the canvas has it. A request that existed when the canvas mounted counts as handled.
- `useRevealOnCanvas()` (`canvas-reveal.ts`) brings an element into view as [The comparison view](./design-guide.md#the-comparison-view) and [Code editing](./design-guide.md#code-editing) describe, treating the canvas right of `coveredFrom`, the x where the drawer starts, as covered. It returns whether the canvas has drawn the element, so a caller can wait for one about to be drawn; a cluster has nothing of its own on the canvas and never moves the view.

### Reading and editing on the canvas

The modes are in [Reading and editing modes](./design-guide.md#reading-and-editing-modes); this is the canvas's part.

- Every node gets React Flow's `nopan` class, which React Flow adds only to draggable nodes. Without it, on a node that the drag lock or a tool keeps from being dragged, a press would pan and a double click would zoom, so the double click would not reach the node and a click that moved more than 1px would be lost as panning. Panning happens only on empty areas.
- Reading mode: the canvas reports through `onMovedChange` whether some node is away from its document position, and puts the nodes back, keeping measured sizes and the selection, when `restoreTicket` or the mode changes. The drag lock sets `nodesDraggable={false}`, which blocks dragging and arrow-key moves alike; editing mode ignores the lock (see [Moving nodes](./design-guide.md#moving-nodes)).
- Editing mode: every canvas edit is wrapped in `keepLayout` and sent as `onChange(edit, mergeKey)`. Arrow-key moves of a node share a merge key until the selection or the mode changes, and key numbers continue across the module, so a remounted canvas does not merge into an earlier step.
- Deleting: while something is selected in editing mode, Delete and Backspace are taken from `document`'s keydown, except with modifier keys, on repeat, and for the keys that `keepsEditingKeys` (`components/ui/editing-keys.ts`) points at: keys from inside inputs and dialogs, and every key while a dialog is open. All dialogs are modal and make the page behind them inert, so even when focus falls out of a dialog to the body, the selection behind it is not deleted and the document is not undone. React Flow's own delete key is off (`deleteKeyCode={null}`).
- Nodes are deleted with `deleteNode` and lines with `deleteEdge`, and `onDeleted` reports the kind (for a node, with the number of lines deleted). Boundaries and clusters go to the workspace through `onDeleteGroup(target)`, so they get the same handling as the document panel's delete button (see [Deleting and the undo notice](./design-guide.md#deleting-and-the-undo-notice)).
- In editing mode, the toolbar's edit button, a double click and Enter on the selected element call `onEditNode(id)`, `onEditEdge(id)` or `onEditGroup({ kind: "boundary", id })`, and the workspace opens the dialog; in reading mode they open the details panel (see [Shortcuts and opening dialogs](./design-guide.md#shortcuts-and-opening-dialogs)).
- A selected node's toolbar is React Flow's `NodeToolbar` (`nopan`). A selected line or boundary gets `SelectionToolbar` (`selection-toolbar.tsx`) in the same box, at the same size at any zoom. With no node to attach to, it measures its anchor (the chip or tab its `anchor` selector finds), places itself in screen pixels inside the React Flow element, and measures again on every pan, zoom and node move, since a tab moves with its members (see [Editing nodes](./design-guide.md#editing-nodes), [Editing connections](./design-guide.md#editing-connections) and [Editing boundaries and clusters](./design-guide.md#editing-boundaries-and-clusters)).
- The canvas region (`section`, `regionRef`) takes only script focus (`tabIndex={-1}`) and draws its keyboard focus ring with `::after`, so the graph layer does not cover it.

### Relationship tools and placing nodes

What the tools do is in [Connecting](./design-guide.md#connecting) and [Adding nodes](./design-guide.md#adding-nodes).

- The relationship tools are `flow`, `request` and `influence` (`RelationTool`). `canStartRelation` tells whether a tool can start from a kind of node, `relationTypeBetween(tool, from, to)` gives the edge type it makes between two nodes (for flow, `flowTypeBetween` decides) or `undefined` if they cannot be joined, and `connectCandidates` uses the two for the nodes the tool can pick next: the possible starts, then the nodes the picked start can join.
- While `connect` (`ConnectState`: the tool and the picked start) is set, the nodes that are neither the start nor a candidate are not focusable, so Tab skips them; the start stays focusable even when it is not a candidate, so focus stays on it after Enter picks it (see [Keyboard in the dock](./design-guide.md#keyboard-in-the-dock)).
- A relationship tool and a node tool (`placing`) both turn off React Flow's selecting, node dragging and line focus, clear the selection, open no peek and make the tab layer `inert`; only a relationship tool marks candidates and changes the node description.
- A click on a node and Enter on a focused node report `onConnectNode(id, via)`, and a click on an empty area `onConnectPane`. Enter goes no further, because the select tool comes back the moment the connection is made and React Flow would select that node with the same Enter.
- A double click on a node within `PICK_DOUBLE_CLICK` after the tool picked it is ignored: pressing the same node twice quickly with the influence tool must make only a relationship to itself, but the double-click event arrives after the second click has brought the select tool back. What this leaves for a double-clicked end node is an accepted limit (see [Connecting](./design-guide.md#connecting)).
- While `placing` is set, `NodeGhost` draws the dashed card at the pointer. A click, taken in the capture phase, calls `onPlaceNode(type, position)` with the top-left flow coordinates that center the node on the pressed point, and goes no further, so the nodes and chips under it do not react. A press that panned places nothing, because React Flow suppresses its click. While the add dialog is open, `placed` keeps the card at the node's place (in `ViewportPortal`). Reading mode ignores `placing`.

### Workspace state and edit history

`app/components/workspace` holds the workspace page's panels and state.

- `document-history.ts` holds a document's undo history (`past`, `present`, `future`) and `useDocumentHistory`, which the workspace uses.
  - One change is one undo step, a change that does not change the document leaves no step, and a new change drops the undone steps.
  - A change with the same `mergeKey` as the previous change merges into the last step (`recordChange`). Undo and redo break the merging.
  - The hook keeps a history per document ID for every document in the workspace during the session. `forget` drops a deleted document's history, and `presentOf` returns any document's version as edited so far.
- The workspace passes the mode switch, the undo state and the tool state to the dock as `modes`. The tool in use is an `EditTool` (a relationship tool or a node type), or `null` for the select tool, and the variants the slots show are held for the life of the page (see [Tools and slots](./design-guide.md#tools-and-slots)).

### Mode dock

`mode-dock.tsx` holds the mode type (`DocumentMode`), the dock (`ModeDock`) and the hooks `useCanvasShown`, `useDragLock` and `useHistoryShortcuts`. `undo-toast.tsx` and `tool-hint.tsx` hold the undo notice and the tool hint, both always-rendered `role="status"` regions (their empty state is under [Ownership](./design-guide.md#ownership)), and `relation-glyph.tsx` the pictures of the relationship tools (`relationToolShapes`) and types (`relationShapes`). What the dock offers, where it sits and how its tools and notices work are in [Reading and editing modes](./design-guide.md#reading-and-editing-modes) and [Keyboard in the dock](./design-guide.md#keyboard-in-the-dock).

- `useCanvasShown` measures whether the canvas column is visible, that is at least `MIN_CANVAS_WIDTH` wide (`undefined` before measuring; a hidden canvas measures 0px).
- The dock area holds the notices the page passes as `children` and the dock, and moves with the drawer. It lies on a layer above the drawer and has the `data-above-drawer` attribute, so the drawer's check for covered focus leaves it out.
- Without `modes`, the dock shows only the reading tools.
- A node tool pressed with the keyboard calls `modes.onAddNode` with the middle of the canvas area the drawer leaves uncovered, moved aside with `freeSpot`. For that area, the dock keeps the open drawer's width and its handle's as numbers, which must equal what `--drawer-width` and `--drawer-handle-width` in `workspace-frame.module.css` set.

### Document list

`document-list.tsx` holds the document list, `document-peek.tsx` its peek, `planned-badge.tsx` the planned badge, and `document-glyphs.tsx` the pictures of the import and new-document buttons, which the list's title line and the empty workspace message share. Who places and styles what is in [Ownership](./design-guide.md#ownership), and the list and its peek in [The document list](./design-guide.md#the-document-list) and [The list peek](./design-guide.md#the-list-peek).

- The element around the selected item's action has `data-selected-action`. In the stacked layout the page passes the same action to the bar, and the frame hides this element inside the drawer.
- When `focusTicket` changes, the list moves focus to the selected item.
- `PlannedBadge` is the one component that draws the planned badge, and it draws it only when the document's `status` is `planned`.
- The peek is portaled to `body` and placed with `position: fixed`, so the shell's container isolation and the list's scroll box do not trap it. It does not show when there is no room to the right of the list. It cuts the name and description at the document dialog's limits with `clipped` in `document-title.ts`, and its time added is the stored entry's `createdAt` (`WorkspaceDocument`'s optional `createdAt`).

### Document panel state

`document-panel.tsx` (`DocumentPanel`) puts each view's head and body inside `DocumentDrawer` and shows the document, or the selected node, line, boundary or cluster. The views are in [Three levels of information](./design-guide.md#three-levels-of-information), [The panel's head bar and body](./design-guide.md#the-panels-head-bar-and-body), [Snapshots](./design-guide.md#snapshots) and [The comparison view](./design-guide.md#the-comparison-view).

- Only `DocumentPanel` subscribes to, changes and clears the canvas's selection (`useCanvasSelection`) in the panel area. The details get an `onSelect(target)` callback.
- The page route holds the open state and passes the head's eyebrow text (`documentEyebrow`). The workspace adds the snapshot view (`snapshots`, `SnapshotActions`), the comparison (`comparison`: while it is set, the panel shows the comparison view whatever is selected) and, in editing mode only, the edit and delete buttons of the boundary and cluster views (`groupActions`, `GroupActions` in `group-detail.tsx`; see [Editing boundaries and clusters](./design-guide.md#editing-boundaries-and-clusters)).
- The code view is tied to the selection and to the canvas's count of opened details (`focusTicket`), so a changed selection or details opened on the canvas return it to the info view.
- The snapshot view opens without a selection, so it is tied only to `focusTicket`, and a new selection or the start of a comparison closes it. Clearing the selection does not close it, because when "Back to snapshots" clears the selection and opens the snapshot view, the canvas reports the cleared node or line selection one render late.
- A document change remounts the panel and resets both views.
- A new selection resets the body's scroll and, while the drawer is closed and nothing is being compared, requests the handle flash (`flashTicket`; see [The panel drawer](./design-guide.md#the-panel-drawer)).
- Opening and closing the code, snapshot and comparison views moves focus to the view's heading, or back to the button that opened it. The other focus moves follow [The document panel](./design-guide.md#the-document-panel), [Element info views](./design-guide.md#element-info-views) and [Snapshots and comparison](./design-guide.md#snapshots-and-comparison).
- A name picked in the comparison view selects that element, and `useRevealOnCanvas` brings it into view beside the drawer. A new `revealRequest` (a node ID and a request number) brings that node into view the same way, trying again in the next frames while the canvas has not drawn it.

### Browser storage

`document-store.ts` and `snapshot-store.ts` hold the functions for documents and snapshots in browser storage, and `useSnapshots` in `use-snapshots.ts` keeps the snapshot lists for the workspace.

- Keys in `localStorage`:
  - `flowbraid-document:<id>`: one document, as JSON `{ createdAt, document }`.
  - `flowbraid-last-document`: the id of the last opened document.
  - `flowbraid-snapshot:<document id>:<snapshot id>`: one snapshot, as JSON `{ createdAt, label, document }`. Without a name (`label`), that property is not written.
  - `flowbraid-drag-locked`: the drag lock (`useDragLock`). When storage cannot be written, the lock is kept only on that page.
- The ids are keys within this browser and are not part of the document format. A new id (`newStorageId`, for documents and snapshots) is 64 bits from `crypto.getRandomValues` written in hexadecimal, which works outside secure contexts too.
- No key holds a list: documents and a document's snapshots are found by prefix, so two tabs that add or delete different documents or snapshots do not overwrite each other. The ids the app makes have no colons, so a key with more colons after a document's snapshot prefix belongs to another document, whose id starts with that document's id and a colon.
- A snapshot (`StoredSnapshot`) is the whole document at the moment the user took it. It belongs to this browser's way of storing, not to the document format.
- Loading:
  - `loadDocuments` returns the documents in creation order (`createdAt`, then id), and `loadSnapshots` one document's snapshots, newest first (then by id).
  - Entries that are not JSON, whose `createdAt` is not a finite number, whose document does not pass `validateStructure`, or, for snapshots, whose `label` is present but not a string are returned in `skippedKeys` and left in storage. A document with only reference errors opens as it is.
  - Loading uses the input value itself that `validateStructure` returns, so a saved document keeps its property order after a reload.
- Failures: nothing throws. When storage refuses, saving and deleting documents and snapshots return `false`, and taking and renaming a snapshot return `undefined`. When storage cannot be used, opening it (`openDocumentStorage`) and loading return `undefined`.
- Writing:
  - `createStoredDocument` makes a new entry with a copy of the document made by `structuredClone`, and `importDocument` saves that copy and remembers it as the last opened document. Copying a sample, creating a new document, importing a file, duplicating a document, making a new document from a snapshot and copying a shared document on the import page all add documents through `importDocument`.
  - `documentToOpen` picks the last opened document if it still exists, and the first document otherwise.
  - `takeSnapshot` saves the given document version without copying it, because edits make a new version instead of modifying one. `renameSnapshot` writes the snapshot again to the same key, and writing it without a name removes the name. `removeSnapshots` deletes all of a document's snapshots found by prefix, unreadable ones included.
- `useSnapshots` loads a document's snapshot list the first time the workspace shows that document, keeps it for the session and reports unreadable entries with their keys through `console.warn`. Taking, renaming and deleting write to storage at once; when storage accepts, the hook updates the list and returns `true`. `removeAll` deletes a deleted document's snapshots from storage and from the list. None of this is part of the document's undo history, and changes made in other tabs show only after a reload.

### JSON files

The file format functions are in the core (`packages/core/src/document-file.ts`), and the web app's `components/workspace/document-file.ts` has only the browser download.

- `documentFileName` adds `.json` to the name the list shows. The characters that file systems refuse (`\ / : * ? " < > |` and control characters) become spaces, runs of spaces become one, and spaces and dots are trimmed from both ends. Without a name, or with nothing left of it, the file takes the untitled name.
- `documentFileText` is the JSON indented by 2 spaces, as in the code view, with a final newline. `downloadDocumentFile` (web app) downloads it as `application/json` in UTF-8 without a BOM.
- `readDocumentFile` reads the text with `parseDocument` and accepts only documents that the format considers valid (`valid`): structure errors and reference errors refuse it, and semantic warnings do not. An accepted document is the parsed value itself, so the file's property order remains. A refusal gives the reason (`DocumentFileFailure`).
  - `not-json`: the text is not JSON.
  - `not-flowbraid`: the top level is not an object, or `format` is missing or different.
  - `unsupported-version`: a version it cannot read. The next version may have a different structure, so other errors are not looked at.
  - `invalid`: any other structure error or reference error. It carries the error issues as they are.

### Share links

`document-link.ts` in the core converts between documents and share links. A link carries the whole document after `#` in the address. The part after `#` is not sent to the server, so the link alone carries the document, without a server. It is a transport the app defines, not part of the document format, so it is not in the [document format](./document-format.md).

- Forms:
  - `#deflate=<value>`: JSON without indentation, compressed in the zlib format (`CompressionStream("deflate")`) and written in base64url. This is the form the app makes. There is no other conversion before compressing, so decoding gives back the same document as the exported file, with its property order and unknown properties intact. A script can make a value of the same form by compressing with Node's `zlib.deflateSync` or Python's `zlib.compress` and converting the result to base64url.
  - `#json=<value>`: percent-encoded JSON, accepted so that links can be made by hand or by a script outside the app. The app does not make it.
- Limits: the value after `deflate=` or `json=` is up to `LINK_VALUE_MAX_CHARS` (262,144 characters), and the decoded JSON up to `LINK_TEXT_MAX_BYTES` (8 MiB, in UTF-8 bytes). A value equal to a limit is accepted. Reading and making use the same limits, so no link is made that reading would refuse for its size.
- `readDocumentLink(hash)` takes the text from `#` on, like `location.hash`, and returns `undefined`, meaning there is no link, when it starts with neither name. A value longer than the length limit is not decoded (`too-long`).
  - `#deflate=`: the base64url may end with up to two `=`, because Python's `base64.urlsafe_b64encode` adds them. A value that does not decode as base64url, as compressed data or as UTF-8 is `broken`. Decoding stops the moment the decoded size passes the limit (`too-large`). Without `DecompressionStream`, the result is `unsupported-browser`.
  - `#json=`: decoded with `decodeURIComponent`, so it accepts values made with `encodeURIComponent` as well as JSON typed by hand into the address bar, which the browser turns partly into `%XX`. A `%` that hand-written JSON contains must be written as `%25`. A value that does not decode is `broken`. No compression API is used, so every browser reads it.
  - The decoded text is judged by `readDocumentFile`, so the acceptance rule and the other refusal reasons are the same as for file import.
- `makeDocumentLink` makes the `#` part in the compressed form, base64url without padding (`made`). The result is `too-large` when the JSON before compression is over the size limit (`limit: "size"`) or the value is over the length limit (`limit: "length"`), and `unsupported-browser` without `CompressionStream`. Compression and decompression are streams, so both functions return a `Promise`.

`share-link.ts` is the workspace's "Copy share link", and `share-link-button.tsx` holds its button and the `role="status"` result line at the top of the document info body. What each result shows and announces, and for how long, is in [Copy share link](./design-guide.md#copy-share-link) and [Copy results and alerts](./design-guide.md#copy-results-and-alerts).

- `makeShareAddress(doc, page)` appends `makeDocumentLink`'s `#` part to `page`, the share page's absolute address up to the path. The result is `too-large` when the address is over `SHARE_MAX_CHARS` (131,072 characters) or the link is `too-large`, `unsupported-browser` without the compression API, and `long` when the address is over `SHARE_WARN_CHARS` (16,384 characters).
- `useShareLink` makes the share page's address in the language of the page where the button is pressed, writes it to the clipboard and returns the result (`ShareNotice`: copied, long link, too large, browser not supported, clipboard refused) for a while. Pressing again restarts the time.

### Workspace frame

`WorkspaceFrame` in `workspace-frame.tsx` is the frame of the workspace, samples and share pages: the shell, `main`, a hidden `h1`, the current-document bar of the stacked layout, the list column box (the list drawer in the stacked layout), the canvas box with the canvas's hidden usage instructions, and the unsupported-size notice. The layouts are in [The workspace frame](./design-guide.md#the-workspace-frame) and the sections after it, the sizes in [Supported sizes](./design-guide.md#supported-sizes), and the list drawer's focus and `inert` rules in [The document panel and the list drawer](./design-guide.md#the-document-panel-and-the-list-drawer).

- The hidden `h1`, the list and the bar are optional. The share page passes none of them and puts its title in its own bar. Without a list, the canvas column takes the full width even in the two-column layout.
- `smallScreens` uses the small-screen supported size. The frame then judges height by the area the page gives it, which must be a size container named `frame-area`, as the share page's area below its bar is, and the canvas minimum height (`--canvas-min-height`) becomes the small-screen height too. The criteria, `SMALL_SCREEN_CANVAS_WIDTH` and `SMALL_SCREEN_CANVAS_HEIGHT`, are kept in line with the two CSS queries, and the canvas (`GraphCanvas`'s `minWidth`) and the dock (`useCanvasShown`'s second argument) get the same width.
- CSS decides the layout. The frame knows whether the layout is stacked by reading, through a `ResizeObserver` on the bar, whether the bar is displayed. It holds the list drawer's open state and closes the drawer when the layout stops being stacked. It sets the list box's `inert` on the client only, while the layout is stacked and the drawer is closed.
- While the drawer is open, the frame's listeners close it on Escape, on a press of any button in the drawer, and when focus enters `main` outside the bar and the drawer. Escape and a button press return focus to the bar. The drawer's buttons are the document items and the title line's import and new-document buttons, which open the file picker or the document dialog after the drawer has closed.
- When `focusTicket` changes, focus moves to the bar if the layout is stacked and the drawer is closed. In the two-column layout or with the drawer open, `DocumentList` gives focus to the selected item on the same value.

### Messages in the canvas box

- `WorkspaceMessage` in `workspace-message.tsx` is the message and the samples link shown in the canvas box instead of a document. There are three messages: an empty workspace, storage unavailable and JavaScript required, the last shown only under `scripting: none`. In an empty workspace, given `onCreateDocument` and `onImportFile`, it adds the new-document and import buttons. In the stacked layout an empty workspace cannot open the list drawer from the bar, so these buttons are the only way to those actions. Given `focus`, it moves focus to its heading. The buttons are in [The empty workspace](./design-guide.md#the-empty-workspace).
- `EmptyCanvasHint` in `empty-canvas.tsx` is the one-line hint in the middle of the canvas of a document without nodes (see [An empty document](./design-guide.md#an-empty-document)). It lets the pointer through.

### Form dialogs

`FormDialog` in `form-dialog.tsx` is the modal form that the node, connection, boundary, cluster, document, snapshot and code dialogs share. The same file has the discard confirmation, the error and warning lines under fields (whose warning glyph the code dialog's problem list also uses) and `useFocusRequest`. `form-dialog.module.css` owns the field presentation and the discard confirmation, and the dialogs import it directly. How the dialogs look and behave is in the design guide's [Reading and editing modes](./design-guide.md#reading-and-editing-modes) (from Editing nodes to The discard confirmation) and [Dialogs](./design-guide.md#dialogs); the implementation keeps these rules.

- A form dialog opens with `showModal` when it mounts and is portaled to the end of `document.body`, as the delete confirmation and the import failure dialog are. A layout change can hide the side of the page that opened a dialog (`display: none`, or the closed list drawer's `inert`), and a dialog left there would stay modal but unseen and block the page.
- After opening, the dialog focuses the first input in its fields itself. When the fields area overflows and scrolls, Chrome's `showModal` gives first focus to that area, which comes before the inputs, and React's `autoFocus` cannot be used because it runs before the dialog opens.
- On submit, `onSubmit(close)` decides whether to close, so a refused save keeps the dialog open with its message in the button row.
- Each dialog passes `dirty`, whether its draft differs from the one it first showed. Each dialog compares its draft with the first one by value, so editing and then going back to the initial values asks nothing. Text typed into a chip input and not yet added is not in the draft, so the dialog also asks when the focused element has `data-pending`. Inputs add their text when focus leaves them, so only the focused input can hold such text.
- Escape is handled in `keydown`, not through the `cancel` event, both in the dialog and in the discard confirmation. Even when `cancel` is prevented, Chrome closes a dialog on a second Escape if there was no user input in between, and leaving the confirmation's Escape to the browser would repeat the question a few times and then close both dialogs together. Close requests other than Escape (`cancel`) also ask, when they can be prevented.
- When the browser closes the discard confirmation without an answer, that means keep editing. Discarding closes the confirmation first and then the dialog.
- On close, focus returns to the element that opened the dialog, unless another element outside the dialog took focus in the meantime (such as the list item of a newly created document). If the opener is gone, the page decides.
- `headAction` is a button right of the title that leads to another dialog (the document dialog's "Edit document code"). When the draft has changed, it asks first, as "Cancel" does. Moving on closes the dialog, and the `close` event returns focus to the opener, calls `onClose` and only then opens the next dialog, so that dialog has the same opener. `headAside` is a control right of the title that acts within the dialog (the code dialog's "Copy rules for AI").
- `wide` gives the code dialog its size ([Code editing](./design-guide.md#code-editing)): the body does not scroll, and its first child takes the remaining height.
- `useFocusRequest` moves focus to an element by id once it has rendered, and can scroll it to the middle of the fields area. The dialogs use it for the first field with an error, a newly opened ID input, and the next place after a list item that was added or removed.

### Chip inputs

`chip-field.tsx` is the chip input for the tags of the node, connection, boundary and cluster dialogs and for the connection dialog's events ([Editing nodes](./design-guide.md#editing-nodes), [Editing connections](./design-guide.md#editing-connections)).

- Text with commas makes several chips, leaving the input also adds its text, and Backspace in an empty input removes the last chip.
- Focus after removing a chip is moved on purpose ([Fields in dialogs](./design-guide.md#fields-in-dialogs)): left on the removed button, it would fall to the body, and the dialog's Escape handling would not get the next keys.
- Keys pressed while an input method is composing (`isComposing`) are not handled. Some browsers send Enter once before and once after the last Korean syllable is committed, so only the Enter after the commit adds a chip.
- While the input's text would add a chip, the input has `data-pending`, so Escape there asks before discarding (see Form dialogs). Text that is only blanks, or only events the connection already has, does not set it.

### Note, snippet, link and metadata fields

`extras-fields.tsx` draws notes, snippets, links and metadata as folding sections in the node and connection dialogs, and notes, links and metadata in the document dialog, whose draft has no snippets ([Notes, code snippets, links and metadata](./design-guide.md#notes-code-snippets-links-and-metadata), [Fields in dialogs](./design-guide.md#fields-in-dialogs)). Its `MetadataField` is also the boundary and cluster dialog's metadata field, unfolded. `extras-form.ts` holds the drafts of these fields and the rules for saving them (`extrasChanges`, `savedMetadata`) and for refusing to save.

- Which sections are unfolded is not saved. The dialog holds it (`useFolds`), so that a refused save can unfold the sections with errors and move focus to the first field with an error.
- A folded row's summary names a snippet without a title by its number and a link without a title by its URL.
- Snippets and links are added at the end of their list and keep their order.
- `opensAsLink` in `extras-form.ts` decides which addresses the panel opens as links. The note under an address that will not open and the panel's links (`safeHref`) both use it.
- Saving writes only what changed.
  - Notes, titles, languages and URLs are trimmed, and an emptied one removes its property. Code keeps its indentation and final newline.
  - An unchanged snippet or link stays the original object. A changed one overwrites only the changed properties on the original object, so properties outside the format inside the item stay. An item whose fields are all empty is dropped, while an untouched item is kept, and an empty list removes the property.
  - An item's key exists only for the form's lists and field ids and is never saved.
  - Metadata text is read as an object, with list values kept as lists. Text left as first shown, or the same value laid out differently, keeps the original object, and emptied text removes the property.
  - A draft without snippets, the document's, does not touch snippets.
- Saving is blocked by a snippet with only a title or language and empty code, a link with only a title and an empty URL, and metadata (`metadataError`) that is not JSON (`not-json`), not an object (`not-object`), or has a value that is neither a string nor a list of strings (`not-text`). Every value is checked, the `__proto__` key included, with the core's `isMetadataValue`, so the fields apply the format's rule.

### Element dialogs

`node-modal.tsx`, `edge-modal.tsx` and `group-modal.tsx` are the node, connection, and boundary and cluster dialogs. Beside them, `node-form.ts`, `edge-form.ts` and `group-form.ts` turn an element into a draft and the draft back into the document, and decide its errors and warnings. Their fields and messages are in the design guide from [Editing nodes](./design-guide.md#editing-nodes) to [Editing boundaries and clusters](./design-guide.md#editing-boundaries-and-clusters).

- Typing changes only the draft. Saving passes the workspace the edit of the current document and the element's ID after saving (`onSave(edit, id)`) and closes the dialog.
- Saving writes only the changed fields. A field equal to the value first shown, the ID included, is not touched, so its exact text, spaces included, stays. Changed text is trimmed, and an emptied optional field removes its property; `savedId` applies this rule to the ID. A changed ID goes through the core's `renameNode`, `renameEdge` or `renameGroup`, so the lines' ends or the member nodes follow it. Notes, snippets, links and metadata follow the rules of their fields above.
- Only problems that come from the dialog's own fields block saving, so errors already elsewhere in the document never do, and the ID is checked as it would be saved, so an untouched ID never blocks. The errors are:
  - node: an empty name or ID, another node's ID, a new boundary or cluster without a name, and the snippet, link and metadata errors;
  - connection: an empty ID, another line's ID (node IDs are a separate namespace), and the snippet, link and metadata errors;
  - boundary or cluster: an empty name or ID, the ID of another item of the same kind (node, line and other-kind IDs are separate namespaces), and metadata that `metadataError` blocks.
- A refused save moves focus to the first field with an error, in field order, and an ID error opens the ID input.
- The warnings beside a field are the validation warnings whose path points at that field of the element. They come from validating the document the draft would leave. Validation gives no semantic warnings while there are structure errors, so in that validation, fields with errors keep their saved values; in the node and connection dialogs, notes, snippets, links and metadata have no warnings and always keep their saved values.
- If the element being edited is gone, the dialog does not show and closes at once.
- Node dialog:
  - A new node's ID follows the name through the core's `suggestNodeId` until the ID is edited.
  - The platform suggestions are the core's `recommendedChannelPlatforms` and `recommendedStorePlatforms`.
  - Which kinds get the boundary field and which the cluster field is the core's `joinsGroup`. The selects' values (`none`, `id:<ID>`, `new`) do not collide with IDs.
  - A new boundary or cluster takes its ID from the trimmed name through `suggestGroupId` and its color from `unusedPaletteColor`.
  - A new node is written with only the filled fields and an integer position, in the samples' property order: boundary and cluster after external, notes, snippets and links after the description, metadata after the tags, and the position last.
- Connection dialog:
  - The kinds offered are those the core's `edgeTypesBetween` allows for the two ends, and the current kind when it is already an abnormal pattern.
  - Emptying the whole event list removes `events`, because the format allows no empty array. Saving a message relationship changed to another type removes its `events` (`carriesEvents`), and the dialog counts them beforehand for the line under the kind. Events on a line that was not a message relationship to begin with (a format violation) are left alone unless it is changed to a message relationship, also when it changes between non-message types.
  - `endpoint-pattern` and `non-message-events` warnings show next to the kind.
- Boundary and cluster dialog:
  - One dialog serves both kinds. They differ only in text, which `groupText` in `components/graph/group-text.ts` picks per kind.
  - The color preselected for an item without one comes from `paletteColorOf`, as on the canvas. A color outside the palette stays as the first option.

### Document dialog

`document-modal.tsx` and `document-form.ts` are the document dialog. Like the element dialogs it works on a draft: of the shown document's own fields, of a new document, or of a copy (duplicating the document or making a new document from a snapshot), whose dialog title and initial name the caller gives ([Document info](./design-guide.md#document-info), [Snapshots](./design-guide.md#snapshots)).

- Every field is optional: changed text is trimmed, an emptied field is removed, and notes, links and metadata follow the rules of their fields above. Only the link and metadata errors block saving and creating.
- The name and description limits are `DOCUMENT_NAME_MAX_LENGTH` and `DOCUMENT_DESCRIPTION_MAX_LENGTH` in `document-form.ts`. They are the inputs' `maxLength`, not format rules, and the form is `noValidate`, so a longer value does not block saving.
- A new document is written in the order format, version, name, description, environment, asOf, status (only when planned), notes, links, metadata, nodes, edges.
- A copy applies the draft's changes to the source document through the core's `updateDocumentInfo`, so it keeps the source's graph, positions and properties outside the format.
- When storage refuses a new document, `onSave` returns `false`, and the dialog stays open and shows that creating failed.
- Every place that shows a document's name shows it through `documentTitle` in `document-title.ts`, which turns a missing, empty or blank name into the untitled name. The format allows an empty name, so an imported file can have one, even though the dialog does not save an emptied name.

### Save failure warning

`save-warning.tsx` is the save failure warning above the dock ([The save-failure warning](./design-guide.md#the-save-failure-warning)).

### Document deletion

`DeleteButton` in `delete-document.tsx` is the trash button and the confirmation dialog of an irreversible deletion; the caller gives the button's name and tooltip and the dialog's question and description. `DeleteDocument` is the document's, and the snapshot list's trash buttons are `DeleteButton`s too ([The delete confirmation](./design-guide.md#the-delete-confirmation), [Creating, importing and deleting documents](./design-guide.md#creating-importing-and-deleting-documents)).

- Several confirmations can be on the page at once (the document's on the list's selected item and on the stacked layout's bar, and one per snapshot), so each dialog's title id is generated.
- The dialog is portaled to the end of `document.body` for the reason given under Form dialogs. The workspace draws documents only on the client, after reading storage, so this component never renders on the server.
- A `<form method="dialog">` closes the dialog with the pressed button's value. `onDelete` runs only for `delete`; any other close returns focus to the trash button, and when a layout change has hidden that button, focus stays in the body. `returnValue` is cleared every time the dialog opens, so Escape means cancel.

### File import

`useFileImport(onImport)` in `file-import.tsx` imports one JSON file as a new document, and the same file has the import failure dialog ([The import failure dialog](./design-guide.md#the-import-failure-dialog), [Creating, importing and deleting documents](./design-guide.md#creating-importing-and-deleting-documents)).

- The file picker is a hidden input that offers JSON files (`accept=".json,application/json"`) and takes one file. Its value is cleared on every choice, so the same file can be chosen again.
- The file is read as UTF-8 with `file.text()` (the browser strips a BOM) and judged by the core's `readDocumentFile`; the extension is not checked. `onImport` adds the accepted document and returns `false` when storage refuses. The workspace can change while the file is being read, so the `onImport` of the last render is called.
- The workspace draws the hidden input and the failure dialog (`elements`) in the canvas box, outside the drawer, because in the stacked layout the closed list drawer is `inert`.
- The failure reasons (`ImportFailure`) are six: the four of `readDocumentFile`, a file that cannot be read (`unreadable`) and a document that storage refuses (`storage`). `describeImportFailure` turns a reason into the dialog's text.
- The failure dialog opens when it mounts and is portaled like the form dialogs. On close it returns focus to the element that had focus when it opened: the import button, or, when the import came from the stacked layout's drawer, the bar, which took focus as the drawer closed.

### Panel drawer and views

The document panel's code is in `app/components/workspace`. The design guide describes [the drawer](./design-guide.md#the-panel-drawer), [the head bar and body](./design-guide.md#the-panels-head-bar-and-body) and [keyboard and focus in the panel](./design-guide.md#the-document-panel-and-the-list-drawer); below is what the implementation adds.

- `document-drawer.tsx` owns the drawer over the canvas, its handle and the panel box. It does not use the graph store and keeps its content while closed.
  - Escape in the open drawer is consumed with `preventDefault`, so the workspace's own Escape, which cancels a relationship tool's start, does not act on the same key.
  - The dock area, on a layer above the drawer, carries `data-above-drawer`, and the drawer's check for keyboard focus that the panel would cover skips it.
  - `inert` is set only on the client, so the static HTML has none. The drawer's layout effect removes it before the panel's passive effect moves focus to the details heading in the same update, so focus waits for no timer or animation.
  - The handle flash restarts by removing `data-flashing`, reading the layout and setting it again, so the animation plays from the start. The attribute is removed when the drawer opens or the animation ends.
- The panel box is a two-row grid of head and body. Each view (the info views of `DocumentPanel` in `document-panel.tsx`, the code view, the snapshot view and the comparison view) draws its own head and scrolling body, and the body takes focus on a click.
- `DocumentPanel` owns which view shows and the focus moves between views. The views do not read the graph store; the panel passes them what they need of the selection. The code, snapshot and comparison views give their title only programmatic focus, and their headers take the element header's look ([Ownership](./design-guide.md#ownership)).
- `panel.module.css` holds the head, the body and the header parts that every view shares, and each view imports it directly.

### Info views

- `document-header.tsx` is the document view's head content, header and body. Its notes, links and metadata are the element details' sections. The environment and "As of" line is a definition list with an accessible name saying it is about the document.
- The head's buttons ([which ones, in what order](./design-guide.md#the-panels-head-bar-and-body)) each appear only when the page passes them to the panel. Only the workspace does, and it passes the document info edit button only in editing mode, so the samples and share pages have none. While comparing, the head is not shown, so none of them can be used. A status line at the top of the document info body announces the result of copying the share link ([Copy share link](./design-guide.md#copy-share-link)).
- `flow-summary.tsx` is the text summary ([what it shows and why](./design-guide.md#the-document-info-view)). It is part of the static HTML, so it reads without JavaScript. Its kind marks use the graph vocabulary's components, and it shares `document-summary.module.css` with the document header.
- The element details are split by part: `element-header.tsx` (the header), `element-relationships.tsx` (relationships by direction, or both end nodes), `element-extras.tsx` (events, notes, snippets, links, tags and metadata), `element-detail.tsx` (warnings first, then the rest in reading order) and `element-facts.tsx` (the kind, platform and external marks that the header and the end nodes share). `group-detail.tsx` draws the boundary and cluster views in the same shape. Their content and order are under [Element info views](./design-guide.md#element-info-views), and their styles are in `element-detail.module.css`.
- The details render without React Flow's provider and neither read nor write the graph store. They do not copy the shared selection state or add focus effects of their own; a pick goes through the `onSelect` the panel passes.
- `group-detail.tsx` also holds lookups that other parts use: `findGroup` (an item with its array place and the color the canvas draws it in), `groupOfNode` (the boundary or cluster a node belongs to) and `groupMembers` (a boundary's applications and data stores, or a cluster's channels, in document order).
- A snippet or link title without visible characters counts as none (`shownTitle`, the same rule as the dialogs' folded-row summaries): the snippet shows its numbered name and the link its address. The app does not save such titles, so they come from imported files.
- The warning and section glyphs are placed through the glyphs' own `className` ([Ownership](./design-guide.md#ownership)).

### Code view

- `code-view.tsx` is the code view, the read-only JSON of what the info view showed ([The code view](./design-guide.md#the-code-view)).
- Its edit button is only on the document's code view in editing mode ([Code editing](./design-guide.md#code-editing)): `DocumentPanel` passes `onEditCode` only to the document's code view, and the workspace passes it only in editing mode.
- `copyable-code.tsx` adds "Copy the JSON" ([Copy](./design-guide.md#copy), [Copy results and alerts](./design-guide.md#copy-results-and-alerts)). It copies the code plus a final newline, and pressing again while a result shows restarts the result's time.

### Snapshot and comparison views

`snapshot-views.tsx` holds the snapshot view and the comparison view, and `compare-bar.tsx` the bar above the dock. The design guide describes them under [Snapshots](./design-guide.md#snapshots), [The comparison view](./design-guide.md#the-comparison-view), [The compare bar](./design-guide.md#the-compare-bar) and [Snapshots and comparison](./design-guide.md#snapshots-and-comparison).

- `snapshot-views.tsx` also holds what the views, the bar and the snapshot dialog share. `comparisonTitle` names a comparison in the view and on the bar. `countChanges` counts the changes for both: one per element, and one for all of the document's own field changes. `useTimeFormat` writes snapshot times in the screen language, in the list peek's format.
- The other documents to compare with are passed as edited so far.
- Groups follow the text summary's order, and empty groups are left out. A card's mark is the canvas's `ChangeGlyph` with the change word. Added and changed elements take their names from the later side, removed ones from the earlier side.
- A changed value reads the way the panel reads that property elsewhere. Besides what the design guide lists, `external` reads as yes or no, tags and events as comma lists without duplicates, empty text and an empty list as JSON (`""`, `[]`), unlike a missing value, and a property outside the format as its key in mono with text or JSON.
- Snippets and links show as JSON on both sides when any item on either side has a property outside the format, so that a change to that property alone still shows.
- Property names come from `propertyLabels` in `components/graph/change-text.ts`.
- The list is tied to the canvas through the union document the canvas draws (`drawn`), the selection and `onSelect`. A name is a button only for what that canvas draws: every node, edges with both ends, and boundaries and clusters with members. Each card carries `data-change`, by which the selected element's card is found and scrolled into view.

### Snapshot dialog

- `snapshot-modal.tsx` is the `FormDialog` for taking and renaming a snapshot ([Snapshots](./design-guide.md#snapshots)).
- The placeholder is the time taken when renaming and, when taking, the time the dialog opened, which stands in for the time the snapshot will be taken.
- The name takes up to `DOCUMENT_NAME_MAX_LENGTH` characters, the document name's limit. It is trimmed, and an empty name saves the snapshot without a name.
- The dialog asks for the [discard confirmation](./design-guide.md#the-discard-confirmation) only when the name differs from the initial one, which is empty when taking.
- When `onSave` returns `false` (storage refused), the dialog stays open and shows the failure text for taking or renaming.

### Code dialog

`code-form.ts` checks the text and `code-modal.tsx` is the dialog, which edits the whole document as JSON text. Typing never changes the document; the text is checked when saving. The design guide describes the dialog under [Code editing](./design-guide.md#code-editing) and its names and descriptions under [Fields in dialogs](./design-guide.md#fields-in-dialogs).

- `documentCode` is the initial text, the same 2-space JSON as the code view.
- `checkCode` reads the text after `withoutFence` with `parseDocument` and accepts what file import accepts: structure and reference errors are refused, semantic warnings are allowed. Only the code dialog reads past a fence; file import and share links refuse such text as not JSON.
- There is nothing to save when the text equals the initial text or the parsed document equals the current one, as with text that differs only in indentation. Reordered properties are a change, because the saved document is the parsed value itself and keeps its order.
- `withoutFence` blanks out one Markdown code fence around the whole text, because copying a model's whole answer or a terminal's output brings the fence along.
  - It acts only when the first and the last non-blank lines are both fences of three or more backticks; the opening one may carry a language name. Explanatory text before or after the fence is not filtered out.
  - The fence lines become blanks of the same length, and the `\r` of CRLF lines stays, so a problem's offset, line and column match the text in the field.
- A problem's place comes from the core's JSON positions (`readJsonSpans`, `spanAt`): a property's value from its key, a missing property's object, and for text that is not JSON the place where reading stopped, with what had to come there. Its text is `issueText`, or for text that is not JSON the text for that stop. Its path is `formatIssuePath`, cut at the object for a missing property, and text that is not JSON has none.
- With errors, the dialog goes to the first error once the problem list is drawn.
- Neither the selection nor focus scrolls the field, so to bring a problem's line to the middle, the line's top is measured on a hidden copy of the text before it with the field's font, wrapping and width (`lineTop`).
- The discard confirmation asks when the text differs from the initial text ([The discard confirmation](./design-guide.md#the-discard-confirmation)).
- `firstAddedNode` is the first node in the saved document's `nodes` that the current document does not have, a node whose ID changed included. After saving, the workspace brings it into view.
- "Copy rules for AI" is in `rules-copy.ts`.
  - `specPath` is the address where the site serves the format specification (`/flowbraid-format.md`). `useRulesCopy` fetches it when the dialog opens, and pressing writes `rulesText(spec, location)` to the clipboard. The other views of the workspace do not fetch the specification.
  - The copied text is one line with the site's address and the share page's address in the language of the page where it was pressed, an empty line, and the specification as it is, because a model that gets only the pasted text has no page to read those addresses from.
  - Safari refuses a clipboard write that comes after waiting, so when the specification is there, nothing is awaited before the write. If it is not there yet, pressing fetches it again. The same quirk can make "Copy share link", which waits for compression, fail ([Copy share link](./design-guide.md#copy-share-link)).
  - A hidden status text announces a success or a refusal. The feedback lasts as long as the code view's JSON copy feedback, and pressing again restarts it.

### Guide components

`app/components/guide` holds the guide page's presentation.

- `example.ts` holds the example documents: the flow at the top, the JSON section's example and `levelsExample`, the document of the information levels figures. The guide's example document, the flow at the top, is a chain that validates without warnings in both languages: each relationship joins a node to the next one.
- `flow-example.tsx` draws the chain as cards and arrows alternating in an ordered list and uses `NodeCardContent` only inside the cards, so it needs no React Flow provider.
- `information-levels.tsx` draws the information levels figures ([The guide's drawings](./design-guide.md#the-guides-drawings)) from the graph vocabulary's components and global classes, without the React Flow provider or the canvas model.
  - The example values come from validating `levelsExample`'s document, so the warnings in the figures are real validation warnings. The boundary's color comes from `paletteColorOf`, as on the canvas, and its member count from `groupMembers`, as in the panel.
  - The pins and the list are numbered in the key order of each level's `parts` (`GuideLevel`).
- `inline.tsx` parses and renders the inline markup of the guide's text.

### UI text and editing mode

- A document's names, descriptions and notes show in the language they were written in, and only UI text is translated.
- Adding and editing nodes (with boundary and cluster membership and new boundaries and clusters, and notes, snippets, links and metadata), connecting relationships and editing lines, editing boundaries and clusters, deleting nodes, lines, boundaries and clusters, editing the document's own fields, and changing the whole document in the code dialog are possible only in editing mode.
- Creating, duplicating, importing and deleting documents, and taking, renaming, making new documents from and deleting snapshots, are list management rather than content editing, and exporting and copying are reading, so they work in reading mode too.
- Comparison happens only in reading mode, because the comparing canvas draws not the document being viewed but the comparison's graph, which also holds the elements that only the earlier side has ([Comparison and supported sizes](./design-guide.md#comparison-and-supported-sizes)).

## Pages

The pages in `app/routes` are registered in `pages` in `app/routing/manifest.ts`. `root.tsx` wraps the home, guide, workspace, samples, share, import and 404 pages in `PageFrame` (`components/ui/page-frame.tsx`); only the root error boundary renders outside it.

### Page frame and header

- `PageFrame` owns the skip link, the shared header and the content scroll area that holds the page's `main`. The header's height and the placement of the scroll area follow the [design guide](./design-guide.md#page-layout). On the share page, which goes into other sites' iframes, there is no shared header: the content area fills the whole screen, and the page draws its own one-line bar.
- `data-page` on `<html>` is the current page id (`none` if there is none). The stylesheet uses it to reserve the scrollbar area of `html` on the workspace and samples pages without scripts.
- Without scripts the whole document scrolls, with the header in the normal flow, which keeps keyboard navigation, anchor jumps and reading to the end working. Printing uses the same document-flow rules, so the long guide text prints across several pages ([design guide](./design-guide.md#the-page-frame-and-the-header)).
- The shared header is `components/ui/app-header.tsx` ([design guide](./design-guide.md#the-page-frame-and-the-header)). The page links' text keys equal the page ids, and the current page's link, or the wordmark on the home page, has `aria-current`.

### Scroll restoration and focus

- `components/ui/use-content-scroll.ts` restores the content position in in-app navigation with React Router's public `useLocation` and `useNavigationType` and the browser's History API. While the content area is mounted, the browser's automatic restoration is switched to manual, and `ScrollRestoration` for window scrolling is not used.
- A navigation to a new path starts at the top, and a hash link goes to its target section. A navigation to a `#` without a target element, such as picking a sample, also goes to the top: the hook does not honor React Router's `preventScrollReset`. Back and forward first restore the position saved for that history entry.
- Each history entry gets its own identifier in `flowbraidContentScrollKey` in `history.state`, keeping the other state, so that positions do not mix when the same URL is visited several times. Positions are recorded in memory and saved to `flowbraid-content-scroll-positions` in `sessionStorage` on every navigation, on leaving the page and when it goes to the background. When storage cannot be used, only in-memory restoration within the current app remains. In in-app navigation the position is corrected once after fonts finish loading, but not again after user input.
- On an initial document entry from prerendered HTML, such as a reload, an inline script right after the content element applies the position saved for the current history entry once. It shares the reading function and the storage key of `scroll-positions.ts`, and changes nothing when there is no saved position or storage cannot be used.
- The hook's first mount neither changes scroll or focus nor schedules a font correction, so user actions before hydration and the browser's hash and text fragment navigation are left alone. This holds through StrictMode's effect re-runs, and a navigation that returns to the first visit after an actual path change is a normal restoration.
- Accepted limit: an exact re-correction after the initial restoration for later font or layout changes, and the priority between the saved position and the browser's hash navigation, are not enforced.
- Restoring a position does not move focus. `components/ui/fragment-link.tsx`, the router link for tables of contents and skipping, gives focus to its target. Direct hash entries are left to the browser's default focus handling. On the share, import and samples pages, where the part after `#` is state, the skip link (`keepHash`) only gives focus and does not navigate: going to `#main` would leave the share and import pages reading an address without a link, and would take the samples page back to the first sample.
- The keys that scroll the content while focus is outside it or in the shared header are in the [design guide](./design-guide.md#skip-link-and-page-scrolling). Of the Ctrl combinations, only Home and End without Shift, Alt or Meta are passed on, and other browser shortcuts and the keys of input controls are not intercepted.

### Home page

- Home (`/`, `/ko`) is `routes/home.tsx`. Its parts and layout are in the [design guide](./design-guide.md#the-home-page).
- The canvas figure, `components/home/canvas-figure.tsx`, statically draws `homeFlow` from `components/home/example.ts` in a wide and a narrow layout, with the canvas's global classes for cards, chips and the boundary. `figure-layout.ts` places lines, arrowheads, chips and the boundary region from card boxes measured in the default font, without measuring the cards. As on the canvas, a line is the straight line between the centers of two boxes, cut at the boxes, and the region is the canvas's `boundaryBox`, so lines touch the cards in the built HTML too.
- The figure's document validates without warnings. The figure's padding is equal on all sides, and its CSS scale steps and layout switch breakpoint match the stage width. The figure is one `role="img"` with one description sentence shared by both layouts, and the drawing inside is hidden from the accessibility tree.
- The sample cards show the public samples of `components/workspace/samples.ts` and go to `/samples#<id>`. Their thumbnail, `components/graph/document-thumbnail.tsx`, draws only shapes, with the canvas's layout (`placedPositions`) and boundary colors (`paletteColorOf`), and is hidden from the accessibility tree; so the home page loads dagre and the core package's code from the start. The thumbnail fits every node and boundary within its 16:10 frame, and leaves out self-relationships and relationships to missing nodes ([design guide](./design-guide.md#the-document-thumbnail)).

### Guide page

- Guide (`/guide`, `/ko/guide`) is `routes/guide.tsx`. It explains the document's core grammar and how to use the canvas, with the example flow at the top, ten numbered sections (section 10 is writing documents with an AI) and a link to the workspace at the end. Its layout is in the [design guide](./design-guide.md#the-guide-page).
- The text comes from `app/i18n/guide.ts`, and the canvas usage sentences use the same `resources.ts` keys as the workspace's canvas. The iframe and Python example code of the sharing and embedding section, and the AI section's links to the files for models, are in the route; those links are plain `<a>`, since they are static files.
- A change to the document format or the canvas behavior updates this page in the same change.

### Workspace page

- Workspace (`/app`, `/ko/app`) is `routes/workspace.tsx`, drawn in `WorkspaceFrame`. Its layouts are in the [design guide](./design-guide.md#the-workspace-frame). Below the [supported size](./design-guide.md#supported-sizes), only the unsupported-size notice shows, as on the samples page.
- The page title (`h1`) is the selected document's name, or the page's name when there is no document, and is visually hidden. The document title inside the panel is an `h2`.
- The documents are saved in this browser; the storage keys and functions are in `document-store.ts` (see [Browser storage](#browser-storage)). The outer `Workspace` draws the frame without documents in the static HTML and the first client render. After mounting, it reads storage and shows the inner `DocumentWorkspace` with the last opened document (or the first one), the empty-workspace message, or the storage-unavailable notice. Where scripts are off, the frame shows the message that JavaScript is required. Broken stored entries are left out of the list and reported only through `console.warn`.
- Picking a document remembers it as the last opened document, and the selection is not reflected in the URL. The list shows each document's name and description as edited so far (`presentOf`).

### Workspace saving and export

- `useDocumentHistory` keeps each document's edits and undo history for the session, so switching to another document and back keeps both. The hidden page title, the canvas and the document panel derive from the shown document's current version, whose validation issues are computed again whenever it changes.
- Whenever the shown document's current version changes (edit, undo, redo), the document is saved. The last successfully saved version is remembered per document, so undoing back to the version as it was right after loading saves it again. The undo history is not saved: after a reload the edits remain, the history is empty and the workspace starts in reading mode.
- When storage refuses, the document is marked as not saved and the save failure warning appears. The mark is per document; when it clears is in [The save-failure warning](./design-guide.md#the-save-failure-warning).
- Changes are not synchronized between tabs, so when two tabs edit the same document, the one that saves last wins; this limit is accepted. Documents imported and snapshots taken in another tab show only after a reload.
- Export (`downloadDocumentFile`) writes the shown document's current version in memory, even after a failed save: edits are included, temporary moves in reading mode and snapshots are not. A file that was imported and exported without edits may differ from the original only in indentation ([Export](./design-guide.md#export)).

### Adding and deleting workspace documents

- Creating, importing, duplicating and making a document from a snapshot all go through the outer `Workspace`'s `addDocument`: `importDocument` saves the document and remembers it as the last opened document, and it is appended to the end of the list and opened. Adding is outside the per-document undo history. The buttons are in [The document list](./design-guide.md#the-document-list) and [The empty workspace](./design-guide.md#the-empty-workspace), and focus afterwards in [Creating, importing and deleting documents](./design-guide.md#creating-importing-and-deleting-documents).
- "Create" in the document dialog makes an empty document with `newDocument`, and every field is optional. When storage refuses, nothing is created and the dialog keeps the failure text. The new document opens in editing mode, unless the window was narrowed below the supported size while the dialog was open; created from the empty workspace, `DocumentWorkspace` starts in editing mode (`added="create"`) by the same rule.
- The empty workspace's dialog turns its state off as soon as saving succeeds, because the inner workspace replaces that screen and the dialog leaves the document without a close event. Left on, the dialog would open again later, when all documents are deleted.
- Import (`useFileImport`) does not change the mode; imported from the empty workspace, the document starts in reading mode (`added="import"`). The document format has no document ID, so the same document cannot be recognized, and importing the same file again adds another copy. A name that is missing, empty or only spaces shows as the untitled name. When the file is refused or cannot be saved, the failure dialog shows the reason. Import refuses structure and reference errors before it saves, and loading opens everything without structure errors, so it never creates stored entries that cannot be opened.
- Duplicating starts the document dialog from the shown document's current version, and making a new document from a snapshot starts it from that snapshot's document (`copyDraft`); "Create" adds the document that `copiedDocument` makes, and the mode does not change. As with export, edits are included and temporary moves in reading mode are not. The new document has no snapshots, because snapshots are tied to the document they were taken of ([Snapshots](./design-guide.md#snapshots)).
- Deleting (`DeleteDocument`, [The delete confirmation](./design-guide.md#the-delete-confirmation)) removes the document from storage and from the session's history, and deletes all of its snapshots from storage, unreadable ones included (`removeAll`). The next document (or the previous one if there is none) opens and is remembered as the last opened document. Deleting the last one makes the outer `Workspace` show the empty-workspace message and moves focus to its heading; the empty screen at the first load moves no focus. When storage refuses the deletion, the document stays, marked as not saved.

### Workspace snapshots and comparison

- Snapshots are saved apart from documents with `snapshot-store.ts`, and a document's snapshots are loaded the first time it shows (`useSnapshots`). Unreadable entries are left out of the list and reported with `console.warn`. Taking a snapshot saves the shown document's current version, with edits and without temporary moves in reading mode; it does not change the document, so it works in both modes and is outside the undo history ([Snapshots](./design-guide.md#snapshots)).
- "Compare with current" compares a snapshot, and another document's "Compare" that document as edited so far, with the shown document's current version. `comparisonSides` in `comparison-sides.ts` decides the earlier and later sides, with `comparisonOrder` between two documents; the rule is in [The comparison view](./design-guide.md#the-comparison-view).
- The workspace compares once (`compareDocuments`) and shares the result with the canvas, the compare bar and the panel. The canvas draws the union document (`comparisonDocument`) with the mark table (`changeMarks`) and the validation issues of the later side's document. When the document changes, the workspace compares again.
- Comparison happens only in reading mode. How it starts and ends is in [Comparison and supported sizes](./design-guide.md#comparison-and-supported-sizes) and [The compare bar](./design-guide.md#the-compare-bar); the snapshot or document being compared disappearing also ends it. When the window passes below the supported size and the canvas comes back, the comparison continues, and the returning canvas fits the whole union.
- During a comparison, `CanvasProvider` gets the union document's boundaries and clusters, so removed boundaries can be selected too, and the empty canvas hint ([An empty document](./design-guide.md#an-empty-document)) shows only when the union has no nodes.
- The panel leaves the snapshot view when a comparison starts, so when the comparison ends other than through the panel's back button, the panel shows what is selected (or the document info if nothing is). Focus after the end is in [Snapshots and comparison](./design-guide.md#snapshots-and-comparison).

### Workspace canvas and tools

- The canvas and the document panel are inside a per-document `CanvasProvider`, so they share the node and line selection (the React Flow store) and the boundary and cluster selection, both read and changed with `useCanvasSelection`. Changing documents remounts the provider through its `key`, which resets coordinates and selection and fits the new document to a full view. The edits and the undo history live in the workspace outside the provider, so they survive the remount. The canvas's usage sentences and the legend are under [Accessible names and descriptions](./design-guide.md#accessible-names-and-descriptions) and [Legend](./design-guide.md#legend).
- Modes, the dock and the tools follow [Reading and editing modes](./design-guide.md#reading-and-editing-modes). The mode is the workspace's screen state. The dock (`ModeDock`) is rendered inside the same provider as the canvas, after it, and shows while the canvas column is visible (`useCanvasShown`).
- Deleting a boundary or cluster is handled by `removeGroup`, which the canvas (the boundary toolbar, Delete) and the document panel's delete button share: one step of `deleteGroup` wrapped in `keepLayout`, which removes the members' `boundary` or `cluster`, while the nodes stay.
- The undo toast belongs to the version the deletion left: it stays only while the previous step of the history is the document before the deletion ([Deleting and the undo notice](./design-guide.md#deleting-and-the-undo-notice)).
- The workspace holds, together with the document id, either the relationship tool in use and its picked start node (`ConnectState`) or the type of node a node tool places, never both, and passes them to the dock, the canvas and the hint. A node becomes the start when `canStartRelation` allows it. Joining adds an edge with the type that `relationTypeBetween` decides and an ID from `suggestEdgeId`, as one step wrapped in `keepLayout`; then the select tool comes back and `selectRequest` selects the new line.
- Escape clears only the start once one is picked, and the tool otherwise, except for keys that inputs and dialogs, an open drawer or a slot's list take first. Undo, redo and saving the code dialog can remove the picked start node or change its ID, so they clear the start first. The rest of the tools' behavior is in [Adding nodes](./design-guide.md#adding-nodes), [Connecting](./design-guide.md#connecting) and [Keyboard in the dock](./design-guide.md#keyboard-in-the-dock).

### Workspace dialogs

- The workspace holds the state of the node, connection, boundary, cluster, document and code dialogs and draws them at the end of `body`, because the canvas goes away below the supported size but the drafts must stay. The mode after a dialog closes is in [Dialogs and the window size](./design-guide.md#dialogs-and-the-window-size), and where focus returns in [Dialogs](./design-guide.md#dialogs).
- Saving in the node, connection, boundary and cluster dialogs is one step wrapped in `keepLayout`. A new node and a renamed line are selected with `selectRequest`, because line selection follows the ID; `CanvasProvider` carries the selection over for a renamed boundary or cluster. Document info is one step of `updateDocumentInfo` and `documentChanges`; it has nothing to do with the layout, so positions are not frozen.
- Saving the code dialog is one step that replaces the shown document with the document the text holds, and `keepCodeLayout` records places for its nodes without a position. When that result equals the current document down to the characters (text that only removed positions), the current version stays and no step is left. When the text added nodes, the first new node (`firstAddedNode`) goes to the panel as a `revealRequest`, so it is brought into view beside the open drawer ([Code editing](./design-guide.md#code-editing)).
- Accepted limits: shrinking the window below the supported size and back resets the canvas's zoom, pan and selection; and a dialog opened by a node tool fixes the node's place when it opens, so narrowing the window while it is open can put the new node outside the visible area.

### Workspace panel

- The drawer, its views and its keyboard handling are in [The panel drawer](./design-guide.md#the-panel-drawer), [Three levels of information](./design-guide.md#three-levels-of-information) and [The document panel and the list drawer](./design-guide.md#the-document-panel-and-the-list-drawer). The explanation for users is the guide's "Where information appears" section.
- The handle and the panel are absolutely positioned inside `.workspace-canvas` and move together, so opening and closing does not change the graph's size, position or zoom.
- `inert` on the folded panel is set only on the client and is not in the static HTML, so it does not affect the panel where scripts are off. There the `scripting: none` media query shows the panel expanded without the handle, so the info view's summary can be read. "View code" does not respond there; this limit is accepted.
- The open state is screen state: it stays when the document changes, and the panel folds on reload. Selecting a new element scrolls the panel body to the top. "Back to the document", Escape on the canvas and a click on an empty canvas area clear the selection.
- A changed selection, details opened on the canvas or a changed document return the panel from the code and snapshot views to the info view, while folding and opening with the handle keeps the view; the comparison view stays until the comparison ends. Opening the code view moves focus to its title, and "Back to info" returns focus to "View code".
- After "Back to the document", focus stays on the panel, so the arrow keys do not scroll the body until focus goes into it; this limit is accepted.

### Samples page

- Samples (`/samples`, `/ko/samples`) is `routes/samples.tsx`: a read-only page with the sample list, the canvas and the drawer in the same frame as the workspace.
- The samples are the public sample list in `components/workspace/samples.ts`. A planned sample sits right after its current document, and copying is one at a time, as with the other samples. Only on the dev server (`import.meta.env.DEV`) does the route add the two peek check documents, so they are not in the build output or among the home page's cards.
- The part of the address after `#` is the shown sample (`addressedSample`); when it is not a sample id, or there is no `#`, the first sample shows. Picking a sample changes only the address's `#` and adds no history entry (`replace`), so a reload, a copied address and the language switch open the same sample, and Back goes to the previous page. Picking a sample moves the content to the top. The page title (`h1`) is the shown sample's name.
- The built HTML and the hydration render show the first sample, and the renders after that read the address (`useHydrated`), so an in-app navigation from a home card shows that sample from the start. Loading the document anew with another sample's `#` (direct entry, reload, new tab) shows the first sample briefly before it changes; this limit is accepted. Without scripts, only the first sample shows.
- The canvas is not edited, and the dock is `ModeDock` without `modes` ([The dock](./design-guide.md#the-dock)). Samples are not exported; they are exported from the workspace after copying.
- "Copy to my workspace" ([The document list](./design-guide.md#the-document-list)) saves a copy with `importDocument`, remembers it as the last opened document and moves to the workspace, which opens that copy. Copying the same sample again adds another copy. When storage refuses, a failure text (`role="alert"`) appears below the button and the page stays; picking another sample clears it. Where scripts are off, copying is hidden.

### Share page

- Share (`/share`, `/ko/share`) is `routes/share.tsx`: it shows the document carried after `#` in the address, read-only, and can be embedded in other sites' iframes. Its bar and messages are in [The share and import pages](./design-guide.md#the-share-and-import-pages) and [Structure of the share and import pages](./design-guide.md#structure-of-the-share-and-import-pages). The bar's language switch appends the address from `#` on (`keepHash`).
- The frame is a `WorkspaceFrame` for small screens (`smallScreens`) without a list. The area below the bar is a size container (`frame-area`), so the frame's `100cqh` does not overflow by the bar's height, and the frame judges the [supported size](./design-guide.md#supported-sizes) by this area's height.
- After mounting, the page reads the document with `readDocumentLink(location.hash)`, and when the part after `#` changes, it reads again and fits the canvas anew. The four link failures and `not-json` use the share page's own text, and the other failures (not a Flowbraid document, an unknown version, places that break the format) use file import's `describeImportFailure`. These texts are parts of `components/workspace/share-message.tsx`, which the import page shares.
- A document that was read shows as on the samples page, with a read-only canvas, the reading dock and the document drawer. The canvas's minimum zoom is lower than elsewhere (`GraphCanvas`'s `minZoom`), for the reason in [Graph layout](./design-guide.md#graph-layout). Nothing is saved. Only the drag lock is the same browser setting as in the workspace, kept only on that page when storage cannot be used. The document title (`<title>`) is the shared-document title in the built frame and the document's name once it is read.
- Copying is a link button that opens the import page in the same language, carrying the part after `#` that the document was read from. Even in the same tab, it is a navigation that loads the whole document again (`reloadDocument`), so it shows in the server's access log.
- The conditions for the copy button are in [The share and import pages](./design-guide.md#the-share-and-import-pages); outside an iframe, the button appears or hides as the window size changes (`WORKSPACE_SIZE` with `matchMedia`). Pressing it in an iframe on a phone opens a new tab whose workspace shows only the size notice; this limit is accepted.
- Whether the page is inside an iframe (`window.self !== window.top`) is judged after mounting; inside one, the wordmark and the copy button open in a new tab. Storage used inside an iframe on another site is partitioned under that site, so a document saved there would not show in the workspace the user opens directly. So the share page does not save when copying; the import page in the new tab does.

### Import page

- Import (`/app/new`, `/ko/app/new`) is `routes/import.tsx`: it saves the document received from the share page as a new document in the user's workspace. Its messages are in [The share and import pages](./design-guide.md#the-share-and-import-pages).
- After mounting, it opens storage and runs `importSharedDocument` (`share-import.ts`), which reads the link after `#` and saves the document with `importDocument`, as when copying a sample: it is a new document even when a document with the same name exists, and it is remembered as the last opened document. After saving, the page moves to the workspace (`replace`), which opens that document; without a link, it moves to the workspace at once. When the effect runs again (`StrictMode` on the dev server), the earlier run stops before saving through an `AbortSignal`.
- When storage cannot be used, the page shows the workspace's storage-unavailable notice. When the link gives no document or storage refuses, the reasons are the same parts as on the share page, and a save failure uses file import's text. The address stays as it is, so a reload tries again.
- The header's language switch appends the address from `#` on (`keepHash`). The document title and the hidden `h1` are the page's name.
- The workspace code knows nothing about this page; it just loads the saved documents and the last opened document as usual.

### 404 and error pages

- The 404 page and the root error boundary share `ErrorPage` in `components/ui/error-page.tsx`. The caller passes its `kind` and the `locale` it decided from the path, and `ErrorPage` renders the text and a plain anchor to the home page in the same language, without router or translation hooks; so even on the 404 page, going home is a full reload. In both cases `main` has `id="main"` and `tabIndex={-1}`.
- The root `ErrorBoundary` renders outside `PageFrame`: it uses normal document scrolling and shows the wordmark in the content, without the shared header. The normal pages' skip link is not rendered there, and no separate skip link is added.
- The 404's plain home anchor and the full document reload on runtime errors stay as they are. The static fallback HTML has no body content and is generated on the client, so the inline initial restoration does not run. As the first mount makes no correction, the saved position is not restored after a reload of the static 404, or when returning to the full document after leaving through the home link; this limit is accepted. Router navigation within the same app after that follows the normal restoration.

## Verification

`npm run check` runs the type checks, Biome, the color check, the CSS Modules reference check, the tests, the build and the static output checks, in that order. What they cannot see, such as layout, pointer and keyboard behavior, focus, and real browser storage, the clipboard and the language move, is checked in a browser: [Browser checks](./browser-checks.md) lists what to look at.

### Check scripts

- `scripts/check-colors.mjs` checks that the design guide's token table matches the CSS tokens, and the contrast of text and line colors.
- `scripts/check-ssg.mjs` reads the prerendered HTML without running scripts. It checks each page's language, title, headings, hreflang and links, the `describedby` link to `llms.txt`, and the content each page must show without JavaScript ([Static rendering](#static-rendering)), such as the home page's link to the guide's AI section (`/guide#ai`). In the `<head>` of every page and of the fallback, the script that moves to the remembered language must be the first script and come before the stylesheets. It also checks that the build output has `llms.txt` and `flowbraid-format.md`, and that the linked stylesheets carry the root font variables and the guide's card rule. It finds missing content and assets; the cascade, computed values and layout are checked in the browser.
- `scripts/check-css-modules.mjs` checks the CSS Modules references, so import a module as a relative default import and read its keys statically (`styles.name` or `styles["name"]`). Dynamic access, aliases, destructuring and other import forms fail, as does a missing key, which is reported with its source position. The keys are compared with the exports that Vite's `preprocessCSS` returns under the web app's CSS and resolve options, so `composes` and `:global` mean what they mean in Vite. The check is needed because type declarations and the CSS proxy in tests do not guarantee that a key exists. It does not parse selectors or generate type declarations, and it does not cover property values, state precedence, layout or HMR, which are checked on the dev server and in the static preview. `preprocessCSS` is an experimental Vite API, so review this check and its tests whenever Vite is updated.

### Tests

`npm run test` runs one Vitest run over the projects in the root `vitest.config.ts`, then the Node tests of the CSS Modules and static output check scripts. Each project (`packages/core`, `apps/web`) runs in Node with its own `vitest.config.ts`, without the React Router plugin.

| Folder | Covers |
|---|---|
| `packages/core/test` | validation, editing, comparison, JSON positions, the file format and share links, on frozen copies of the samples in `packages/core/test/fixtures/` |
| `apps/web/test/samples` | the sample documents |
| `apps/web/test/routing` | routes, languages and pages, `keepsHash`, the static generation list and the script that moves to the remembered language |
| `apps/web/test/ui` | the 404 and error pages, and the language switch's links in the server render |
| `apps/web/test/graph` | the canvas model: layout and positions, lines and chips, card and peek content, boundaries and clusters, issue texts, accessible text, the comparison canvas and the document thumbnail |
| `apps/web/test/workspace` | the public sample list, browser storage and snapshots, the dialog drafts and the code dialog's check, import failures, the undo history, share links and copying a shared document, and the panel and comparison views by static rendering |
| `apps/web/test/guide` | the guide's example and figures, and the two languages' guide text |
| `apps/web/test/home` | the home figure |
| `apps/web/test/public` | the two files models read, against the core |

The tests do not cover the following, which are checked in the browser or by review.

- Component tests render statically and replace React Flow's measuring, portals and store, and what renders into `document.body` through portals (the snapshot list, the dialogs, the delete confirmation and the code dialog) is not rendered. Label overlaps, peek placement, card sizes, CSS and keyboard focus are checked in the browser.
- Whether the language switch's links get the part after `#` after hydration
- The home figure's card heights, offsets at line ends and fit at each scale step
- Statements in the files models read, such as whether a property is required, defaults, and the meaning and direction of relationships. Review them with every change to the format.
