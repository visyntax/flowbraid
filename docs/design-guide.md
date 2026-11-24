# Design guide

## Direction

Flowbraid is a work tool for reading and handling flows. It uses stone surfaces and ink typography. Hierarchy comes from size, weight and spacing, and the graph sits at the center of the screen. Meaning is carried first by shape, wording and line style; color is a secondary cue.

## Color tokens

The source of truth is `:root` in `apps/web/app/app.css`. Components and React Flow's `--xy-*` variables refer to the same tokens.

| Token | Value | Use |
| --- | --- | --- |
| `--surface-page` | `#fafaf9` | Page |
| `--surface-canvas` | `#f5f5f4` | Graph background, external node background |
| `--surface-raised` | `#ffffff` | Panels, nodes, relationship label chips |
| `--border-hairline` | `#e7e5e4` | Secondary borders, label chip borders, dividers between peek groups |
| `--border-strong` | `#d6d3d1` | Card borders and background dots, the border of the warning glyph's disc |
| `--ink` | `#292524` | Body text, selection, focus, relationship kinds |
| `--ink-secondary` | `#57534e` | Descriptions, control hints, kind labels, application card borders, external spine text |
| `--ink-muted` | `#78716c` | Secondary marks, default lines, names of removed elements in the comparison list |
| `--stroke-muted` | `#a8a29e` | Glyphs of unavailable dock buttons |
| `--change-added` | `#1d4ed8` | Borders, marks and lines of added elements when comparing |
| `--change-removed` | `#b45309` | Borders, marks and lines of removed elements when comparing |
| `--palette-teal` | `#0f766e` | Boundary and cluster palette `teal` |
| `--palette-purple` | `#7e22ce` | Boundary and cluster palette `purple` |
| `--palette-olive` | `#4d7c0f` | Boundary and cluster palette `olive` |
| `--palette-pink` | `#be185d` | Boundary and cluster palette `pink` |
| `--palette-green` | `#15803d` | Boundary and cluster palette `green` |
| `--palette-slate` | `#475569` | Boundary and cluster palette `slate` |

The contrast rules are these. Text colors reach 4.5:1 on the page and card surfaces, and line and border colors that carry meaning reach 3:1 on the canvas surface. `--stroke-muted` never draws a meaningful line; it is only for the glyphs of unavailable dock buttons. External node cards draw their text on the canvas color, so the text tokens used there (`--ink`, `--ink-secondary`) reach 4.5:1 on the canvas surface too. Card text never uses `--ink-muted`. The boundary and cluster palette reaches 4.5:1 against white (`--surface-raised`), because a boundary's name tab writes the name in white on the color, and 3:1 on the canvas surface, because the color becomes a boundary member's band and the square of a cluster line. Blue and orange are left out of the palette so they cannot be confused with the comparison marks. `npm run check:colors` checks that the table above matches the CSS tokens and that the contrast rules hold. There is no dark mode.

## Style files and ownership

### Where styles live

- `apps/web/app/app.css` imports Tailwind, the fonts and React Flow's base styles, then the global CSS chain, and defines the color, font, radius and header-height tokens in `:root`. Tailwind stays for its Preflight, which also resets the outer margin of `<dialog>` to 0, so `margin: auto` centers dialogs. The font tokens `--font-sans` and `--font-mono` are plain custom properties, so they do not depend on Tailwind's reference analysis.
- Paths below are relative to `apps/web/app`. The global chain holds the base rules and the graph presentation, in this order: `styles/base.css`, then `react-flow.css`, `node-appearance.css`, `palette.css`, `boundary.css`, `vocabulary.css`, `edge-labels.css`, `peek.css` and `legend.css` in `components/graph`.
- Every other style is a CSS Module that the components using it import directly, and [Verification](./architecture.md#verification) gives the rules for importing modules as default imports and reading their keys statically, and what the check covers. Modules sit in the folder of the component that owns them (see [Presentation layer](./architecture.md#presentation-layer)).
- `styles` holds what no single component owns: the base rules (body, link and focus basics, visually hidden text, the skip link, the focus ring drawn inside `main`, and the general reduced-motion rules) and the modules several pages share (the current-item states, and the page column of the home and the guide).

### Ownership

- A module styles only the elements its own component owns; it does not select a child's global classes or tags. The wordmark's module styles its letters and dot, while the link around the wordmark in the header and its wrapper on the error page belong to those consumers.
- Components keep their reading order, tags and glyphs. No DOM wrapper is added only to split style files.
- To place a shared component, a consumer passes its own class to it instead of selecting the component's inner classes. The graph vocabulary owns the glyphs' shapes and meaning, and the details place their warning and section glyphs this way.
- Where something sits and how it looks can have different owners. The frame places the document list in its column or in the list drawer, the list decides where the selected item's action goes, and the page that passes the action decides how it looks: the samples page styles its “Copy to my workspace” button, and document deletion its trash button.
- To find elements the app owns in the DOM, scripts use dedicated data attributes instead of style classes. Peek placement finds label chips, their label groups and boundary tabs this way; the selection toolbar also finds a boundary's tab by its attribute, and so does the canvas when it looks up an event's target. [Cards, lines and chips](./architecture.md#cards-lines-and-chips) names the attributes. React Flow's outer class contract stays as it is.
- The frame reaches the list's selected-item action the same way. The list marks the action's wrapper with an attribute, and in the stacked layout, where the bar carries the same action, the frame hides only that wrapper inside the list drawer, without selecting the list's button tags.
- The code, snapshot and comparison views use the element header's look.
- The guide's subheadings take their spacing and typography from the guide's own class, and the legend's heading from the legend's styles, so the legend's heading does not depend on the guide's subheading selector.
- The undo notice, the tool hint and the compare bar stay rendered while empty. An empty one takes back the gap the dock area leaves around it, so the notices above keep their place.

### Layers and order

- In `base.css`, only the body, link and focus basics belong to `@layer base`; the file's other rules stay outside layers. A file's name does not decide its layer.
- Responsive, no-script and reduced-motion rules go after the base rules, in the file that owns their target.
- State rules of equal specificity keep their relative order within one file. A card's selection ring and highlight shadows stay together in `node-appearance.css`, even when they depend on the state of a React Flow ancestor, and the wrapper's own opacity belongs to `react-flow.css`.

### Overriding another module

Single-class rules of equal specificity win by the order in which stylesheets load, so an override does not rely on that order.

- A module that overrides another module's class on its own elements uses two classes. The fields for notes, code snippets, links and metadata and the code dialog's field override the shared dialog field styles this way.
- The guide's information-levels drawings render elements with global classes, such as the peek, chips and name tabs, directly. With two classes on their own elements only, they override where a floating peek sits in the flow and how chips and tabs react to the pointer.
- The home figure turns off the pointer on cards, chips and boundary tabs with two classes, so the canvas's hover shadows and pointer shapes do not reach the figure.
- When a media condition has to override a property another module owns, such as a button's `display`, the rule goes on a wrapper the consumer owns, not on the button itself. For example, the samples page hides the group around “Copy to my workspace” when there is no script.

### Shared drawer and pane variables

- The drawer layout's variables, `--drawer-handle-width` and `--drawer-width`, are defined once on the canvas box, outside any media condition. The drawer takes its width from `--drawer-width`, and the no-script placeholder keeps that width free on its right, beside the expanded panel. Both uses resolve the variable's percentage against the same canvas width, and no literal fallback repeats the values. [Page layout](#page-layout) gives the handle and drawer widths.
- The peek's placement script keeps the same handle width as a number, and the comments at both places point at each other.
- The height of the list header and the panel head bar is one variable, `--pane-header-height`, defined once on the workspace and used by both, so that their lines sit at the same height (see [Page layout](#page-layout)).

### Variables set where they are used

A shared style that varies with the place of use reads a custom property, which the consumer sets there; the shared value is the fallback.

- Card width: canvas cards read `--flow-node-width`, whose fallbacks are the canvas card widths (see [Nodes](#nodes)). The guide sets it to `auto` on its root, so example and kind cards follow the column width. The information-levels drawings set it back to `initial`, so their cards keep the canvas widths. The home figure sets each card to its canvas width in rem, the box its lines are computed for.
- Code blocks: a code block's code inherits the block's font and size, and the block takes its size and corner radius from `--code-block-font-size` and `--code-block-radius`, whose fallbacks give the panel's code display (see [Page layout](#page-layout)). The guide's JSON sets only these two variables, for a larger size and square top corners under the head that names the code.
- Inline code: other code in the guide takes its font and size from the guide's shared inline style, and kind code adds its own background and padding.
- Emphasis color: inline emphasis in the guide takes its color from `--guide-strong-color`, which inherits by default. The example flows' descriptions and the guide's notes, supplements and closings set it to ink.

## Buttons and current items

### Buttons

Action buttons and router links styled as buttons share one look, with size and color chosen separately. The document and relationship lists and the drawer handle keep their own information structure instead.

| Size | Minimum height | Padding (vertical / horizontal) | Radius | Text |
| --- | --- | --- | --- | --- |
| `lg` | 3.5rem (56px) | 0.875rem / 1.75rem | 0.625rem | 1.125rem, weight 600 |
| `md` | 44px | 0.625rem / 1.375rem | 0.5rem | Inherited size, weight 600 |
| `sm` | 36px | 0.25rem / 0.625rem | 0.375rem | 0.875rem, inherited weight |

- Every size has a 1px border, transparent in `primary` and `quiet`, and a line height of 1.25.
- `primary` has an ink background and white text, with a secondary-ink background on hover. `secondary` has a white background, ink text and a strong border, with the canvas background on hover. `quiet` has no background and secondary text, with the canvas background and ink text on hover. Color variants never change geometry or typography.
- `lg` is only for the home's link to the workspace (see [Page layout](#page-layout)). Page content and the messages shown in place of a document use `md`, and the panel, bars, lists and dialogs use `sm`.
- The consumer owns the outer margins. A button may grow as tall as larger text or wrapping needs.

### Current items

- A current item is marked with `aria-current="page"` or `"true"`, or with `aria-selected="true"`, and a shared style gives it a white background, a strong border and ink text. Hover gives any item the canvas background, and a hovered current item keeps its border and text color.
- The shared style has no defaults: each consumer sets its base background, border, text color and geometry with a single class. The state rules, including the combined current-and-hover rule, are written out to be more specific, so they do not depend on the order in which files load. Consumers do not redefine these three color states.
- Weight is not part of the shared states. The header's current text keeps weight 600 in the header's own rule. A document item's name is always weight 600 and its description keeps the secondary color and normal weight, so no state-dependent weight applies to the whole item.
- The stacked layout's bar is not a current item but a button that opens the list, so it does not use `aria-current`; it gives itself the selected item's look (see [Page layout](#page-layout)).

## Typography

- Body text uses Pretendard Variable; identifiers, event names, platforms and channel (topic and queue) names use JetBrains Mono Variable. The fonts are bundled from npm packages.
- Body text is 16px, control hints 13–14px, kind labels 12–13px, secondary identifiers and badges 12px. On the canvas, hierarchy comes from 18px application names, 13px channel names (mono) and 12px label chips. CSS uses rem units.
- Korean text uses `word-break: keep-all`, and long identifiers use `overflow-wrap: anywhere`.
- The app's name is written Flowbraid; the wordmark shows it as `flowbraid.`. The trailing dot is decoration and is not part of the accessible name.

## Components and the graph

Tailwind CSS 4 is used together with meaningful CSS classes. Shared UI lives in `components/ui`, graph presentation in `components/graph`, and the workspace's document list and document panel in `components/workspace`. The language switch, the document panel's handle, and the view-code and back buttons are built from native links and buttons. shadcn/ui is not installed; when a compound UI is needed, bring in that component first.

### Nodes

- Kinds are told apart by shape, kind label and kind glyph, and visual weight decreases from applications to topics, queues and data stores, and then to label chips (the name sizes are under Typography).
  - An application is a 224px-wide card with a heavier border in secondary ink and a bold name.
  - Topics, queues and data stores are 200px-wide cards with a thin strong border and a mono name. A topic is a rounded card with thick top and bottom borders, a queue a card with thick side borders, and a data store a cylinder. The two channel kinds are told apart by the direction of the thick border and by the kind glyph.
- A name takes at most two lines. Channel and data store names break after a dot (`.`) first, and a segment longer than a line breaks inside too.
- The data store's top and bottom curve across the whole card width, and a shaded ellipse over the top draws its lid. The lid's border follows the card's border color and style, so comparison marks and selection appear on the lid too. The text sits under the lid and above the bottom curve, and the external spine runs only between the two.
- The first line holds the kind glyph and then the kind label, or the platform (mono) when there is one. With a platform the kind label is left out whatever the kind, and a visually hidden kind name keeps the kind in the accessibility tree; the peek, the document panel and the text summary always show the kind name. The first line never wraps: the glyph, the kind and the platform do not shrink, and a platform longer than the line is cut off at the end.
- An external node keeps the canvas color as its background and has no tag on its first line. Instead, “External” runs down a spine along the card's right edge, set off by a line, with Latin letters turned sideways and Korean letters kept upright. The card's text makes room for the spine.
- The warning glyph is not in the text flow. It sits on a white disc with a strong border, centered on the card's top-left corner, so it sticks out beyond the card and nothing inside the card moves because of it. On a data store the disc is centered where the side meets the lid instead of at the box's corner.
- Kind glyphs are a box for applications, a broadcast for topics, a slotted bar for queues and a cylinder for data stores. The glyph goes before the kind name wherever one appears: cards, the first line of a peek, the document panel's header and endpoint nodes, the text summary, and the guide's example cards, kind cards and legend. A connection's peek puts only the glyph, without the kind name, before each end node's name. Since the name is beside it, the glyph is hidden from the accessibility tree.
- The warning glyph is a triangle meaning that validation warned, and it has an accessible name. Kind and warning glyphs are drawn with ink lines only.
- A channel in a cluster has a cluster line under its name (see Clusters). The `id` is not on the card (see Three levels of information).
- Selection draws the card's border in ink with an ink ring around it. The hovered node, the node whose peek is open, and its neighbors are highlighted with a shadow, and a selected node keeps its selection ring together with that shadow while it is hovered, peeked from the keyboard or highlighted as related.
- Nodes, label chips and lines unrelated to the selected element fade. Highlighting and fading are short transitions, and change at once under reduced motion.

### Edges

- A line is straight, from a node's edge to a node's edge rather than from handles, with an arrowhead at its end. A node's edge is the rectangle around its card, so a line that meets a rounded corner or a data store's curved top or bottom at a slant leaves a gap between its end and the card; lines are not fitted to the curves.
- Parallel lines between the same pair of nodes spread up to 24px apart, and the spacing shrinks with their number so that they all fit within the node's height less 8px at the top and bottom. An influence relationship that points back to its own node is drawn as a curve above the node.
- Message relationships (`publish`, `subscribe`, `route`), `write`, `read` and `request` are solid lines, and `influence` is dotted. Lines are drawn in muted ink; a selected line, or one highlighted by hover or keyboard focus, is drawn thicker in ink. Hovering a line highlights only that line, its label chip and its two end nodes, at once, and opens no peek.
- A label chip takes up to two lines, and the peek shows in full whatever the chip cuts.
  - The first line holds the warning glyph (first, when there is one), the relationship kind in bold and the number of `events` in a small pill (left out without events). It does not wrap.
  - The second line is the user's `label`, on one line with an ellipsis, left out when there is none.
  - Event names are not written on the canvas; they are in the peek and the document panel.
  - The format gives `events` to message relationships only (see [events](./document-format.md#events)), so `events` on `write`, `read`, `request` or `influence` are not counted and appear nowhere: not on the chip, in the accessible name, the peek or the document panel. They show only through the warning glyph and the warning sentence in the peek and the panel.
- The chip is a button and its line's pointer target: hovering opens the peek, a click selects, and a double-click opens the details. The chip repeats its line's accessible name, so it is left out of the accessibility tree and the Tab order; the line itself takes focus and selection.
- The labels of the same pair of nodes form one group at the middle of the lines, stacked by their actual content height so that they do not cover each other.
  - With relationships in both directions, the labels are grouped by direction, each group under a one-line `source name → target name` in faded text.
  - Labels from top to bottom match lines from top to bottom, and for vertical lines, left to right. Direction groups keep the order in which they first appear in the document, and labels within a group keep document order. When nodes move, the match follows the current screen coordinates.
  - The labels of relationships that point back to their own node stack upward above the node, the top label matching the top curve.
  - Collisions between labels of different node pairs, or between nodes the user has piled on each other, are not avoided automatically.

### Boundaries

- Applications and data stores in a boundary are drawn grouped in a translucent region: the rectangle around the members' current positions and measured sizes, widened by a margin, with room at the top for the name tab. The region has a light fill and a faint border in the boundary color, and the border takes the full color when the boundary is selected.
- The region is a layer under the lines and nodes and takes no pointer input, so dragging an empty spot inside a region moves the view, and pressing it is the same as pressing the empty canvas. It follows members dragged in reading mode right away, and a boundary is not drawn until its members have been measured. Where regions overlap, the one later in the `boundaries` array is on top.
- The region is defined by position, so it also covers nodes that sit between the members without being members; membership shows by the band, not by lying inside the region.
- The name tab is a pill-shaped button inside the region's top-left corner, with the name in bold white on the boundary color and an ellipsis when it is wider than the region. It is on a layer above the nodes, so it can be pressed even where a node overlaps it, and it scales with the zoom. Hovering it or opening its peek adds a shadow, and selection or keyboard focus draws an ink ring just outside it.
- Member cards carry a band of the boundary color along the inside of their left edge, a spot that overlaps neither the border that comparison marks and selection use nor the external spine on the right. Data stores carry the band only on their straight sides, away from the curves.
- Only applications and data stores belong to boundaries (see [Boundaries](./document-format.md#boundaries) in the document format). A topic or queue with a `boundary` gets a semantic warning, no band and no part in the region. A boundary without members is not drawn on the canvas and appears only in the document panel's summary.
- The color is the palette color the `color` names (see Color tokens). Without a `color`, or with one outside the palette, boundaries take the palette colors in turn, in array order. This does not avoid the colors other boundaries name, so in a document that gives colors to only some boundaries, two boundaries can share a color; the canvas does not reassign colors to keep them apart. A boundary created in editing mode writes the color chosen when it was made into the document (see Reading and editing modes).
- So that boundaries are never told apart by color alone, the tab shows the name, and the peek, the document panel and accessible names include the name of a member's boundary.
- The name tab is the boundary's pointer target. Hovering it highlights the members with their relationships and neighbors at once and opens its peek as a node does. Pressing it selects the boundary and fades the nodes, chips and lines outside the members and their relationships and neighbors; regions and tabs do not fade. Pressing it twice opens the details. While a node or relationship tool is in use, the tab takes nothing.

### Clusters

- A channel in a cluster has a cluster line under the card's name: a small square of the cluster color and the cluster's name on one line in mono. A name wider than the card is cut with an ellipsis; the full name is in the peek and the document panel.
- Clusters draw no region: in the flow layout channels sit between applications, so a region would become a strip across the boundaries. With no tab, the card's line shows the name together with the color.
- A boundary member's band (a vertical strip along the inside of the card's left edge) and a cluster line (a small square and a name under the card's name) differ in shape, so even in the same palette color it is clear which is which.
- Only channels belong to clusters (see [Clusters](./document-format.md#clusters) in the document format). An application or data store with a `cluster` gets a semantic warning and no line. A cluster without channels appears only in the document panel's summary.
- The color comes from the same palette by the same rules as for boundaries: the palette color the `color` names, or, without one or with one outside the palette, the palette colors in turn, in array order. Neither kind avoids the colors other boundaries or clusters name, and each kind counts its turns separately. So in a document that gives only some colors, two clusters, or a boundary and a cluster, can share a color, and in a document that gives none, the first boundary and the first cluster share a color; the canvas does not reassign colors to keep them apart. A cluster created in editing mode writes the color chosen when it was made into the document.
- So that clusters are never told apart by color alone, the card shows the name, and the peek, the document panel and accessible names include the name of a channel's cluster.
- The card's line is display only and cannot be pressed, because a button inside the card would clash with the node's click, drag and keyboard focus. Clusters are selected in the document panel (the summary's cluster list, or the “Cluster” line of a channel's details). Selecting one fades the nodes, chips and lines outside its channels and their relationships and neighbors, as for a boundary, and pressing the empty canvas clears the selection.

### Comparison

“Compare with current” on a snapshot, or “Compare” beside another document, makes the canvas compare the two documents along with the panel. Which side is earlier and which later is set under [The comparison view](#the-comparison-view). While comparing, the canvas draws the later side's document together with the elements only the earlier side has, as one graph, and marks how each element differs from the earlier side. Because it is one graph, the lines between the same pair of nodes, removed ones included, split into parallel lines, and their chips stack in one group.

- Marks: added, removed and changed nodes carry a disc on the card's top-right corner, mirroring the warning disc. Inside a white border, the disc is filled with `--change-added` for added, `--change-removed` for removed and ink for changed, with a +, − or ~ drawn in white. Chips put the same disc at the very start of their first line, and boundaries inside the tab after the name. The disc is decoration; accessible names, the peek and the list say it in words.
- Borders and lines: added nodes and chips have a dashed `--change-added` border, and added lines are `--change-added` dashes. Removed nodes and chips have a `--change-removed` border with the name (for chips, the relationship kind) struck through, and removed lines are solid `--change-removed`. A change keeps its borders and lines and is shown by the disc only. Influence lines are always dotted, added or removed. Added and removed boundaries have a region border dashed in the boundary color, and a removed boundary's name is struck through.
- Fading: unchanged elements do not fade. Fading belongs to selection, so comparison only adds discs and outlines, and when zoomed out a change shows only as its corner disc.
- What is not marked: comparison leaves out presentation information, so a node that only moved and a boundary or cluster whose only change is its color are not marked. A cluster has no element of its own on the canvas, so a change to the cluster itself is only in the panel's list, and a channel whose membership changed is “Changed”. Changes to the document's own fields are only in the list and in the compare bar's count.
- Where removed elements go: the later side's elements sit where they are when that document opens, and removed elements where the earlier side drew them (at the earlier side's automatic layout when they had no position). The first edit to a graph records the automatic layout in the document, so within one document's history the two share a coordinate system, as do duplicated documents. Documents of different origins have different coordinate systems, so a removed element can land away from its neighbors; positions of unrelated documents are not reconciled. A removed node that overlaps a node placed before it moves down and to the right, as when finding a spot for a new node. Changing a node's ID shows the old ID as removed, at the same spot as the renamed node, which is where this shift applies.
- Membership: each element uses the membership of its own version (the later side when it is there, the earlier side when it was removed). A remaining boundary also wraps its removed members, and a deleted boundary is drawn only when it has removed members, around them. A boundary deleted while its members stay, and a boundary whose ID changed, are only in the list, and their remaining members are “Changed”. When a node's ID changed and its boundary was deleted as well, the deleted boundary's tab can lie over the renamed node; the tab is not moved out of the way.
- Color: the later side's boundaries and clusters use the colors they are drawn with in that document, and removed ones the colors the earlier side drew them with. So a deleted boundary and a new boundary that took over its color can share a color; colors are not reassigned to tell them apart.
- Warnings: the validation warnings on the canvas are the later side's.
- View and editing: how the view fits when comparison turns on and off is under Graph layout, and comparing happens in reading mode (see Reading and editing modes).
- The peek shows the element's own version (see What the peek shows). Removed elements appear in the comparison list without a property-by-property breakdown. For a removed node or relationship, glyphs in the peek tell whether it has notes, code snippets or links. To read the full details, open the earlier side; if it is a snapshot, make a new document from it.

### Legend

The canvas section of the guide page (`/guide`) shows, with text, the node shapes and kind glyphs, the external label, boundaries (region and member band), clusters (the colored square and name on channel cards), comparison marks (the borders and discs of added, removed and changed elements), the warning glyph and the line styles. The workspace has no legend and no visible control hints; the discs before the compare bar's counts serve as the legend of comparison marks. Meaning is never carried by color alone.

### Three levels of information

The information about nodes, lines, boundaries and clusters is split into three levels: the canvas (to recognize), the peek (to check) and the document panel (to explore). Each later level includes everything the earlier ones show.

#### The canvas

- The canvas holds only what the Nodes, Edges, Boundaries, Clusters and Comparison subsections above set out. A boundary shows its name and color; a cluster shows its name and color on the line of each member channel's card. Values of open-ended length are cut, with a sign that they were cut.
- A canvas fitted to the whole flow is usually zoomed out so far that names are too small to read and only shapes and lines stay legible. At that size the canvas must still tell what each element is, where it connects and what it belongs to, and this is why the peek is drawn at screen size.
- Cards leave out the `id`: it mostly repeats the name, cannot be read at the usual zoom, and the peek and the panel are where it is checked against the code.
- Whether `notes`, `snippets` or `links` exist is not shown on the canvas; the peek and the document panel show it with glyphs.
- A boundary's validation warnings are not drawn on the canvas; the tab's accessible name counts them, and the peek and the details show them.

#### The peek

- The peek is a read-only card that appears next to a node, label chip or boundary tab the pointer has rested on for 300ms, and at once next to a node, connection or tab focused with the keyboard. Hovering highlights the relationships of nodes, chips and tabs at once, without waiting for the peek, but never fades other elements; fading belongs to selection.
- The peek holds no links or buttons and takes no pointer events, so nothing is lost when it vanishes as the pointer moves toward it, and it never gets in the way of a drag. Outside a comparison, nothing is available only in the peek: everything it shows is also in the document panel, and the element's accessible name gives the essentials (see [Accessible names and descriptions](#accessible-names-and-descriptions)), so the peek is hidden from the accessibility tree. During a comparison, the panel shows the comparison list regardless of which element is selected. See [Comparison](#comparison) for how to read a removed element's details.
- It disappears 80ms after the pointer leaves for an empty spot, and at once on moving to another target or line, dragging, panning, Escape or a focus change. It closes when the element is selected, and opens again when the pointer rests on the selected node or chip once more.
- Touch screens have no resting pointer, so the peek never opens there: a tap only selects, and a double tap opens the document panel, which is where touch users read what a peek would show.

#### Where the peek sits

- The peek is drawn at screen size whatever the zoom, at most 18rem wide. It never leaves the canvas and keeps the drawer handle's width (`--drawer-handle-width`) free along the right edge. When 18rem does not fit, as on the share page's narrow canvas, the maximum width shrinks to the canvas width less 8px on each side and the handle's width.
- A node's peek sits above the node, moving below when there is no room. Nodes use their graph position for both hover and keyboard focus.
- A relationship's peek is centered on the actual screen position and size of its chip, for chip hover and for keyboard focus on the line alike. It is placed above, below, right or left, in that order, clear of the whole label group, including the chips of the same node pair and the direction headers. When there is no room clear of the group, it avoids only the target chip, in the same order, and when even the whole peek does not fit, it stays hidden and the details show its content.
- A boundary's peek uses the tab as its anchor the way a relationship's uses the chip, but avoids only the tab, with no group to avoid.

#### What the peek shows

- A node's peek:
  - The head group holds the first line (kind, platform, external), the full name and the `id`. An application or data store in a boundary ends the head group with a square of the boundary color and a secondary line such as “in boundary Payments”, and a channel in a cluster with a line of the same form, such as “in cluster kafka-prod-1”, which shows the whole cluster name even when the card cuts it.
  - Below come the description (two lines) with the first validation warning and the number of the rest, left out when there are neither, and at the bottom the tag group (up to three tags and the number of the rest), left out when there are none. Every group after the head has a faint divider above it.
  - The number of connections is not in the peek, since the lines on the canvas show it.
- Glyphs on a pill over the peek's bottom-right border tell that notes, code snippets or links exist: a note, code brackets and a chain link, in that order, only those that apply. The peek is hidden from the accessibility tree, so these glyphs have no names.
- A connection's peek: the head group holds its kind, both end names (each led by that node's kind glyph), its `label` and its `id`. Below come the description and warning group, the event group and the tag group, in that order, with dividers and glyphs as for nodes. The event group lists the event names as square badges under an “Events” heading, says “Events not specified” when there are none, and is left out for relationships that are not message relationships.
- A boundary's peek: the head group holds its first line (a square of the boundary color, “Boundary” and the member count), its name and its `id`, followed by the description and warning group and the tag group, as for nodes. Boundaries have no notes, code snippets or links, so they have no glyph pill either.
- A cluster has no element of its own on the canvas, so it has no peek.
- The `id` comes after the name (for connections, after the `label`), then the description and warnings, events and tags: the same order as in the document panel.
- The peek leaves out metadata, whose keys and values are free-form and have no set length; the details show it. A relationship's peek shows the description because influence relationships are meant to say there what depends on what, and it says “Events not specified” because, under the format's [reading rules](./document-format.md#interpretation-principles), leaving `events` out does not mean every event.
- While comparing, the first line starts with the comparison disc and a word (“Added”, “Removed”, “Changed”). A changed element has, right under its head group, a group with a “What changed” heading and a line of the changed properties' names joined by middle dots, with properties outside the format as mono keys. A removed element shows the earlier side's values.

#### The document panel

- The document panel shows the selected element, or the document when nothing is selected. The handle reads “Document info”, and “Selection” while the panel shows a node, connection, boundary or cluster; while comparing it stays “Document info”.
- A click or Enter only selects, and selection never opens the panel by itself: React Flow selects a node when a drag starts, and the dragged node stays selected, so opening on selection would cover the canvas on every move. The handle opens the panel; a double-click, or Enter again on the selected element, also opens it and moves focus to the element's title. There is no multi-select, since the panel follows one element.
- Switching documents clears the selection and the peek and fits the view anew; the code view goes back to the info view, and the panel stays open or closed as it was.
- While comparing, the panel shows the comparison list whatever is selected (see [The comparison view](#the-comparison-view)). Picking in the panel then moves the canvas only from the comparison list, because the panel shows no details of the picked element, which therefore has to come into view on the canvas.

#### Element info views

- An element's info view runs, in this order: “Back to the document” in the head bar; the header (title, `label`, kind, platform and external, `id`, description); a divider; validation warnings; the node's relationship lists by direction, or the connection's end nodes; events; notes; code snippets; links; tags; metadata; and the “View code” button. Empty sections are left out. The order runs from identity to warnings, connections, prose and raw data.
- A connection's `label` reads like a name, so it goes right under the title, and for both nodes and connections the kind line follows the name. An application or data store in a boundary has a “Boundary” line after the kind line, and a channel in a cluster a “Cluster” line, showing the colored square and the name as an underlined button that selects that boundary or cluster.
- Notes are plain text with their line breaks, since rendering Markdown would need a new dependency and sanitizing. A code snippet whose title has no visible characters is titled “Snippet N”. Links open in a new tab, and a link whose title has no visible characters is named by its address. Metadata shows its keys in mono as written and its values as text or bulleted lists, with empty lists left empty. The headings of notes, code snippets and links are led by the same glyphs as the peek.
- Relationship list items and end nodes are buttons that select that element. “Back to the document” clears the selection, and focus stays on the panel, so Escape still closes it.
- A boundary's info view runs: “Back to the document” in the head bar, with edit and delete buttons on the right in editing mode; the header (the eyebrow “Boundary”, the title, a square of the boundary color followed by the palette name in mono when the document names a palette color, the member count, the `id` and the description); a divider; validation warnings; the “Members” list, whose items are buttons that select the node and which says when it is empty that no application or data store belongs to the boundary; tags; metadata; and “View code”.
- A cluster's info view has the same shape, with the eyebrow “Cluster”, the count as “N channels”, and the member list titled “Channels”, which says when it is empty that no channel belongs to the cluster.

#### The document info view

- With nothing selected, the document info view runs: the head bar; the header (title, the planned badge with the environment and “As of” line, description); a divider; notes; links; metadata; the text summary; and “View code”, leaving out empty parts. Notes, links and metadata are the same sections as in element details.
- Environment and “As of” say what the document is, so they sit right under the title like the kind and `id` line of an element header, with the labels in the secondary color and the values in the body color. A long value wraps beside its label, and the label never shrinks or breaks.
- A planned document puts the same “Planned” badge as the list at the very start of this line. When the badge and the environment and “As of” do not fit on one line, the badge takes the first line alone, and without environment and “As of” only the badge is there. Applied documents have no badge.
- The text summary's first section, “Boundaries”, and its second, “Clusters”, show for each one a button with the colored square and the name, which selects it, and the number and names of its members or channels; components and relationships follow. Clusters, and boundaries without members, have no spot on the canvas to be picked from, so they are picked here (a cluster also from the line in a channel's details).

#### The code view

- “View code”, a panel-wide secondary button, switches the panel to a code view with the read-only JSON of that element, or of the document when nothing is selected, and “Back to info” in the head bar returns. A copy button sits in the code block's top-right corner (see Copy under Page layout). In editing mode, the edit button in the head bar of the document code view opens the code dialog (see Code editing under Reading and editing modes).
- JSON is the closest thing to raw data, so it is reached from the very end of the info view rather than from a tab at the top. The code view is a view of its own so that the info view keeps its length and the head bar has room for the edit button that opens the code dialog.
- A selection change, or opening details from the canvas, returns to the info view.

#### The guide's drawings

- The guide page's “Where information appears” section draws an example node, relationship, boundary and cluster, each in the order canvas, peek, details panel, and explains where each part is and what it holds in lists numbered like the drawings' pins. The boundary and the cluster are the ones the relationship's source application and target topic belong to. The example node, an external application, deliberately names a cluster (`non-channel-cluster`) to show where warnings appear.
- The details-panel drawing shows the order of the panel's sections in simplified form. The boundary drawing's region does not float over a canvas but wraps its members in the flow, with margins a little smaller than on the canvas so that it fits a 320px window.
- When what cards, chips, peeks or the panel show, or its order, changes, update these drawings and lists in the same change.

### Reading and editing modes

Documents in the workspace are viewed in reading mode and in editing mode. Changes apply to the document at once and are taken back with Undo and Redo; there is no editing session with “Done” and “Cancel”. Reading mode never changes the document. The mode stays when documents are switched, and a reload starts in reading mode.

#### The dock

The dock is a floating box at the bottom center of the canvas (white, with a strong border and the peek's shadow).

- On its left is the mode switch, two text buttons (“Read”, “Edit”); the pressed one has a white background and a strong border. After a divider come `sm` icon buttons.
- Reading mode has the drag lock and “Restore layout”. Editing mode has, in the order of the work (pick, make nodes, connect them), the select tool, the node tools (application, the topic and queue slot, data store) and the relationship tools (flow, the request and influence slot), then Undo and Redo, with dividers between the groups. A pressed tool and an engaged lock are filled with ink.
- The samples and share pages have no mode switch, only the drag lock and “Restore layout”. The drag lock is the same setting as in the workspace.
- Icon buttons are named by `aria-label` and tooltips. Undo and Redo also give their shortcuts, in the tooltip and in `aria-keyshortcuts`.
- Unavailable buttons are marked with `aria-disabled` and a muted glyph but still take focus, so that keyboard focus is not lost on “Restore layout” or Undo, which become unavailable once pressed.
- In the Tab order, the dock comes after the canvas and before the drawer handle.

#### Tools and slots

- The select, node and relationship tools form one group, so only one of them is pressed. Node and relationship tools stay pressed while in use, and pressing the pressed tool again returns to the select tool.
- Node tools add an application, a topic, a queue or a data store. Their icon is the kind glyph with a plus, and the tooltip says how to use them: press the tool, then click where the node goes.
- With the flow tool, the kinds of the two picked nodes decide the relationship (publish, subscribe, write, read or route) by the [endpoint patterns](./document-format.md#edge), which give each pair at most one flow kind. Drawing a flow goes back and forth between publishing and subscribing, and between writing and reading, so the tool does not ask for a kind. The request tool connects an application to another application. Request and influence use the connection dialog's relationship icons, and the flow tool has a dock-only icon for any two nodes. Each tooltip says what the tool makes.
- Variants that are picked once and used for a while (topic, queue) share one slot, and tools used by turns within one task (application, channel and data store; flow, and request and influence) get separate slots, because switching within a slot takes two presses. Request and influence are the relationships that are not flows, so they share a slot.
- A slot is a split button: the main part uses the variant picked last (topic and request at first), and ▾ opens the list of variants. The picked variant is remembered until the page is left, but not stored in the browser.
- An active tool and an open list look different: while a variant is in use the whole slot is filled with ink, and while the list is open only ▾ looks pressed.
- The list opens above the slot and shows each variant's kind glyph and name, with a check on the picked one. Picking an item shows that variant on the slot and turns its tool on. The list is in the top layer (a popover), so the canvas box does not clip it. A click outside or a window resize closes it, because it is placed at the slot's position when it opens.

#### Where the dock sits

- The dock and the notices above it (the undo notice, the save-failure warning, the tool hint) form one column, centered in the part of the canvas the drawer leaves uncovered, with a small margin on each side. When the column does not fit, it keeps its width and pins to the left margin. The notices sit centered above the dock.
- The column is never wider than the canvas less its margins, and the notices wrap within it. Enlarging the browser's default font grows the dock and the notices together, so a dock wider than the column stays centered and spills into the margins. At the default 16px the dock fits every supported width, and at Chrome's 20px and 24px font sizes the dock and the notices stay inside the canvas. Larger fonts are not checked.
- The dock's layer lies above the drawer, so the part of the dock that does not fit beside the open drawer lies over the panel, and the tools stay visible at all times, as in Figma. The panel's end padding lets its last line scroll up above the dock.
- The layer is inside the canvas box, so the stacked layout's list drawer and the dialogs cover the dock.
- The column moves with the drawer, with the same duration and curve, and jumps at once under reduced motion.

#### Comparison and supported sizes

- Comparing happens in reading mode, because the comparing canvas draws the comparison's graph, which the editing tools cannot handle. Pressing “Compare with current” or “Compare” in editing mode switches to reading mode, and pressing “Edit” while comparing ends the comparison and enters editing mode.
- The dock shows wherever the canvas does (see the supported sizes in [Accessibility and responsiveness](#accessibility-and-responsiveness)), and at those sizes the workspace can always be edited. Below them, the dock hides with the canvas and editing switches to reading mode, so that Ctrl+Z and Delete do nothing on a canvas that cannot be seen. Widening the window again does not return to editing mode.
- Editing mode is marked by a thin muted border drawn inside the canvas above the graph, which lets the pointer through. With the drawer open, its right side is under the drawer.

#### Moving nodes

- In reading mode, positions moved by dragging or with the arrow keys are screen state. “Restore layout”, switching modes or opening the document again returns them to the document's positions, keeping the selection and the view.
- The drag lock blocks dragging and arrow-key moves in reading mode and leaves selection as it is. Dragging a locked node moves neither the node nor the view, and a locked node's accessible description leaves out the moving instructions. The setting belongs to the user, not to the document, so the browser remembers it.
- In editing mode, the node's coordinates are rounded to whole numbers and recorded in its `position`. One drag is one undo step. Consecutive arrow-key moves of the same node merge into one step, until another element is selected, the mode switches, Undo or Redo runs, or another change is made.
- When some nodes have no position, the same step records the current layout of every node, so that the automatic layout does not reshuffle the screen. An edit that changes nothing records nothing.

#### Deleting and the undo notice

- In editing mode, the delete button of the selection's toolbar (described with each kind below), or Delete or Backspace, deletes the selected node together with its connections, or the selected connection or boundary. Clusters have no toolbar and are deleted with the drawer's delete button or with Delete or Backspace. Deleting a boundary or a cluster clears its members' `boundary` or `cluster` and keeps the nodes.
- No confirmation shows. Instead, an ink notice right above the dock says what was deleted (for a node, with the number of its connections) and offers “Undo”. It is announced with `role="status"`, and its focus rings stay visible on the ink.
- The notice disappears after a few seconds (currently 3), but stays while the pointer is over it or it has focus. A new deletion replaces it. Another change, an undo, switching to reading mode or switching documents ends it, so its Undo always takes back that deletion.
- After a deletion, keyboard focus moves to the canvas area, whose focus ring is drawn inside the editing border so that the graph layer does not hide it.

#### The save-failure warning

- When a document cannot be saved, an ink bubble like the undo notice appears right above the dock with the warning glyph, saying that the browser's storage may be full, and is announced with `role="alert"`. Shown together with the undo notice, the two stack.
- It stays until every document that failed to save has been saved or deleted, also while another document is viewed or saved. A document that failed to save tries again when it is opened again or edited.
- A document that remains because its deletion was refused also counts as unsaved. That clears when the document is opened again or edited and its current version equals the stored one, or saving it again succeeds.

#### Shortcuts and opening dialogs

- In editing mode, Ctrl+Z (undo), Ctrl+Shift+Z (redo) and Delete or Backspace (delete the selection) work anywhere in the workspace. On a Mac, Cmd works too. When the Korean input method turns the Z key into another character, the physical key decides.
- In inputs and dialogs the keys go to the input, and while a dialog is open they do nothing wherever focus is. In reading mode they do nothing.
- In editing mode, double-clicking a node, a connection (or its chip) or a boundary tab, or pressing Enter on the selected element, opens its dialog. This does not happen while a node or relationship tool is in use.

#### Editing nodes

- In editing mode, a selected node shows a toolbar above it with edit (pencil) and delete buttons, in that order, the same size at any zoom. The edit button's name and tooltip give its shortcut (Enter).
- The node dialog is a modal dialog in the middle of the screen in the style of the delete confirmation (white box, strong border, shadow, dark backdrop), with a fixed width that narrow windows reduce.
  - The title is “Edit node”, or, when adding, “Add” with the kind. Under a faint divider, “Cancel” (secondary) and “Save” or “Add” (primary) are right-aligned, in that order. In a short window the title and the buttons stay, and only the fields scroll inside the dialog.
  - The fields run: name → kind and platform → external → boundary (applications and data stores) or cluster (channels) → ID → description → tags → notes, code snippets, links and metadata (the folding rows below). Kind and platform sit side by side as in the details panel and stack when the dialog is narrow. All dialogs use the same labels and inputs.
  - Kind: a channel gets a topic or queue selector shaped like the dock's mode switch; applications and data stores show only the kind label.
  - The platform is in the mono font and suggests the recommended platforms of channels and of data stores respectively.
  - The ID is mono text with a quiet “Change” button to its right. Pressing it turns the ID into an input, with the recommended form and the number of connections that will change shown below. When adding, the ID that follows the name shows in this spot.
  - Tags are round chips like the details panel's tags, each with a remove button, added with Enter or a comma in the input after the chips.
  - Boundary (in the application and data store dialogs) and cluster (in the channel dialog) are selects with “None”, the document's boundaries or clusters by name in document order, and “New boundary…” or “New cluster…”. The new item shows a name input with help text saying that it gets a color no other boundary or cluster uses where possible and that its own dialog edits the rest; an empty name is an error. Saving creates it at the end of the document's boundaries or clusters, with `id`, `name` and `color` in that order. Its ID comes from the name as a node ID does, becoming `boundary` or `cluster` when no characters remain and getting `-2`, `-3` when it clashes within its kind. Its color is the first palette color that no boundary or cluster is drawn with, and when all are taken, the color of the spot the new item takes in its own kind. Saving the node and creating the item are one undo step.
  - A boundary or cluster whose last member leaves stays in the document.
  - Kinds that cannot belong get no field. Only a node whose document names one anyway (a channel with a `boundary`, an application or data store with a `cluster`) shows the field, offering “None” and that item, with a warning.
  - Warnings show under the field while typing, with the warning glyph, and do not block saving.
  - Errors show after pressing save, under the field in bold ink text with the warning glyph, and the input gets an ink border. The tokens have no danger color, so red is not used. With errors the dialog does not save; it moves focus to the first field with an error and scrolls that field to the middle of the field area, so the error text under it is visible.

#### Notes, code snippets, links and metadata

- Below the tags in the node and connection dialogs, the four sections stack as one folding row each, and pressing a row unfolds its section below it.
- A row holds an arrow that turns down when open, the same glyph as in the details panel (an empty spot for metadata), the section name and a one-line summary that ends with … when it overflows. The focus ring is drawn inside the row.
- All rows start folded when the dialog opens, so even a node with all four fields keeps a short dialog. The summary is the first line of the notes, the number and names of the code snippets or links, or the metadata's keys. It says when a section is empty or an object has no keys, and shows the error message for text that cannot be saved. An unfolded row has no summary.
- Notes are a multi-line input in the body font, without a Markdown preview. Every multi-line input can be resized vertically, and Enter inside it makes a line break.
- A code snippet is one row with a title, a language (mono) and a quiet trash button, with a code field below it (mono, no wrapping, horizontal scroll). A link is one row with a title and the trash, with an address field below it. The fields use placeholders instead of visible labels. Below each list are the quiet `sm` buttons “+ Add a snippet” and “+ Add a link”; an empty list shows only its button.
- When an address does not start with https:, http: or mailto:, a note under its field says that the panel will not open it as a link. It does not block saving.
- Metadata is a mono JSON field, with long strings wrapped so they can be read, and a hint that it is an object whose values are text or lists of text.
- Errors look like other fields' errors (a missing code or URL, text that is not JSON or not an object, values that are not text or lists of text), and when they block saving, the section that holds them unfolds.

#### Adding nodes

- Pressing a node tool with the pointer makes a dashed card the size of the node at the current zoom, with the kind glyph and the name, follow the pointer, centered on it. The pointer is a crosshair, and the card hides when the pointer leaves the canvas (over the dock or the drawer). Clicking the canvas opens the add dialog for a node centered on the clicked point. A click over a node, a chip or a boundary tab also places the node there, without shifting it.
- Pressed with the keyboard (Enter or Space), the tool has no pointer to follow, so the node goes in the middle of the area the drawer leaves uncovered and the dialog opens at once. When a node is already there, it shifts down and to the right. A button click that arrives with a press count (`detail`) of 0 counts as the keyboard. Picking from a slot's list with the keyboard works the same way.
- Opening the dialog returns to the select tool, and the dashed card stays at its spot while the dialog is open; the dialog's backdrop is translucent, so the card shows wherever the dialog does not cover it. The node is created when “Add” is pressed in the dialog, and the new node is selected. Canceling the dialog creates nothing.
- While the tool is in use, the selection clears, no peek shows, and nodes cannot be selected or dragged. Dragging an empty spot to pan and zooming with the wheel still work. A press that panned is not a click and places no node. Esc, pressing the same tool again, switching to reading mode or switching documents returns to the select tool.
- The hint, in the same box as the relationship hint, shows the kind and says to click where the node goes and that Esc cancels. Touch screens have no dashed card following the pointer, so this hint says what to do.

#### Connecting

- Press a relationship tool, then the start node and the end node in turn. The canvas only makes the normal endpoint patterns of the document format.
- Pressing the tool clears the selection. The nodes the tool can pick get a dashed outline around the card, and the other nodes and all lines fade as for a selection. The flow and influence tools can start at any node, the request tool at an application.
- Once the start is picked, it gets a solid ink border, and the candidates change to the nodes it can be connected to: for flows, the nodes the endpoint patterns allow from the start, never the start itself; for requests, the other applications; for influence, any node, the start included. A hovered or keyboard-focused candidate also gets a solid border.
- Picking the end creates the connection (one undo step) and returns to the select tool with the new connection selected. A connection made with the flow tool has the kind its ends decide. Its ID is `source-kind-target`, with `-2`, `-3` added on a clash. A new connection is made even when one with the same source, target and kind exists. Double-clicking the end node lets the second click arrive after the select tool is back, which selects that node instead of the new connection; the second click is not ignored.
- The hint sits right above the dock in the dock's box style, with the relationship icon, the bold kind name, the next step and a secondary note that Esc cancels. Once the start is picked, the next step names it. The kinds that can be picked show as the candidates' dashed borders instead of in words, since a short text keeps the hint on one line even on a short canvas. Shown together with the undo notice or the save-failure warning, it sits below them, closest to the dock.
- While the tool is in use, no peek shows. Nodes cannot be dragged or moved with the arrow keys, and dragging a node does not move the view. Chips and lines cannot be picked. Pressing a node that is not a candidate does nothing. A double-click opens nothing, so pressing the same node twice quickly with the influence tool only makes a relationship that points back to itself.
- Canceling: after the start is picked, Esc or a click on an empty spot cancels only the start. Esc before a start, pressing the same tool again, switching to reading mode or switching documents returns to the select tool, and pressing another tool switches to it. Undo, Redo and saving in the code dialog also drop a picked start. Esc inside the open drawer only closes the drawer.

#### Editing connections

- Selecting a connection or its chip in editing mode puts edit (pencil) and delete buttons, in a box like the node toolbar, to the right of the selected chip. Their names and tooltips give their shortcuts (Enter, Delete). They keep their size at any zoom and follow the chip when the view pans.
- The connection dialog has the node dialog's box. The title is “Edit connection”, and the buttons are “Cancel” and “Save”.
  - Under the title, the two end nodes show on one line as “source → target”, with kind glyphs and names. The ends cannot be changed.
  - The fields run: label → kind → ID → description → events → tags → notes, code snippets, links and metadata (folding rows as in the node dialog). The kind takes a whole row.
  - The kind looks like the topic or queue selector, with a relationship-kind icon on each option. The icons show the ends and the direction with node shapes (squares for applications, bars for topics and queues, cylinders for data stores), and influence is two circles joined by a dotted arrow. Route shows as two channels, which is what most routes connect, even when a data store takes part. Only the kinds that fit the ends show: the kind the endpoint patterns give the pair, and influence. When the pattern is already abnormal, the current kind stays among the options. When influence is the only choice, only its icon and name show.
  - Switching to a kind that is not a message relationship hides the events field. When the relationship was a message relationship, a warning-style line under the kind says how many events saving removes, since only publish, subscribe and route relationships carry events. Abnormal-pattern warnings also show under the kind.
  - The ID is mono text with “Change”, as in the node dialog. A clash with another connection is an error; a clash with a node ID is fine.
  - Events are square mono chips, like the events in the peek and the details panel, and tags are round chips. Both are added with Enter or a comma. An event the connection already has is not added again. Event names are not suggested.

#### Editing boundaries and clusters

- Selecting a boundary tab in editing mode puts edit (pencil) and delete buttons like the connection toolbar to the right of the tab. Their names and tooltips give their shortcuts (Enter, Delete). They keep their size at any zoom and follow the tab when the view or the members move. A boundary without a tab (one without members) has no toolbar.
- The head bar of the drawer's boundary view also has quiet `sm` edit (pencil) and delete (trash) glyph buttons on its right, named by their accessible names and tooltips, in the same spot and shape as the document view's head bar buttons. A boundary without members is picked from the document view's summary and edited or deleted with these buttons.
- Selecting a member node near the tab can let that node's toolbar cover part of the tab.
- A cluster has no spot on the canvas for a toolbar, so it is edited and deleted with the edit and delete buttons on the right of the head bar of the drawer's cluster view (in the same spot and shape as the boundary view's), and with Delete or Backspace while it is selected.
- The boundary and cluster dialog has the node dialog's box, one dialog for both kinds. The title is “Edit boundary” or “Edit cluster”, and the buttons are “Cancel” and “Save”.
  - The fields run: name → color → ID → description → tags → metadata. With few fields, the metadata is not folded; it is the same field with its hint as in the node dialog.
  - The color looks like the topic or queue selector, with one cell per palette color (a colored square and the palette name in mono), wrapping when the dialog is narrow. A boundary or cluster without a color opens with the color it is drawn with selected, and no `color` is written unless another color is picked. A value outside the palette stays as its own cell, marked as not in the palette, with a warning under the cells.
  - The ID is mono text with “Change”, as in the node dialog. Under the input the recommended form shows, and when nodes point at the item, a line says that those nodes follow the new ID. A clash with the same kind is an error. A clash with node or connection IDs, or with the other kind's IDs, is fine.
  - One save is one undo step. The boundary or cluster stays selected when its ID changes.

#### Document info

- In editing mode with nothing selected, an edit (pencil) glyph button sits at the right end of the head bar of the drawer's document view; its name and tooltip is “Edit document info”. To its left, both modes have the snapshot, copy share link and export buttons (see Page layout).
- The document dialog looks like the node dialog, with its fields in this order: name → description → environment and “As of” (side by side, stacking when narrow) → the “As of” hint → planned → notes, links and metadata (folding rows as in the node dialog, without code snippets). The name's placeholder is “Untitled document”.
- The name takes up to 80 characters and the description up to 200. These are limits of the input fields, not of the document format: a longer name or description imported from a file, and a copy's name that passes 80 characters once “Copy of” is added, stay as they are, and the input only keeps them from growing.
- The “As of” hint, one line under the two columns, says that it is the point in time the document describes, such as a date or a version, and the “As of” field points to it, because the name “As of” alone does not clearly say that it is a point in time.
- Planned is a checkbox like the node dialog's external, with help text saying that the document draws a plan not yet applied to the system. Checking it writes `planned` to the document's `status`, unchecking it removes `status`, and leaving it untouched keeps an `applied` written in the file.
- The new document, duplicate document and make-a-new-document dialogs use this dialog too (see Snapshots under Page layout).
- Only when editing document info does the title get, on its right, a quiet `sm` button with code brackets (the code snippets' glyph) and “Edit document code”, which moves on to the code dialog (see Code editing). The button does not add to the title row's height.

#### Code editing

- In editing mode, an edit (pencil) glyph button sits on the right of the head bar of the drawer's document code view; its name and tooltip is “Edit document code”. It has the same spot and shape as the boundary view's edit button. Element code views, reading mode, and the samples and share pages do not have it.
- The pencil in the document view's head bar edits the document info, so from the document view the code dialog opens through “Edit document code” in the document dialog. When the document dialog's draft differs from how it started, the discard confirmation asks first, and “Discard” closes the document dialog and then opens the code dialog. The two dialogs never show on top of each other.
- The dialog has the node dialog's box and is as large as the window allows, up to a maximum width. The title is “Edit document code”, and the buttons are “Cancel” and “Save”. The body does not scroll; the JSON field fills the remaining height.
- Copy rules for AI: a quiet `sm` button with the copy glyph and “Copy rules for AI” on the right of the title. It has the same spot and shape as “Edit document code” in the document dialog, so it takes none of the JSON field's height and does not overlap the save messages in the button row. When it does not fit on one line, in a narrow window or with a large font, it moves under the title.
  - Pressing it copies the model-facing document format specification to the clipboard, together with one line giving the site's address and the address of the share page in the current language. The flow is to give it to a model along with the request, and paste the JSON that comes back into this dialog. How to use it is in section 10 of the guide page, “Writing documents with an AI”.
  - After copying, the glyph turns into a check; when the clipboard refuses, the text says that copying failed. Both last as long as the feedback of copying JSON in the code view (currently 2 seconds), stay in the button's spot and never show on the dock or in the button row.
  - First focus stays on the JSON field; the button comes before it, so Shift+Tab reaches it.
- The JSON field opens with the same 2-space-indented JSON as the code view, with the cursor at the very start. It has the inputs' border and the mono font, and wraps long lines like the metadata field. There is no resize handle, and spell checking is off. There are no line numbers, no syntax highlighting and no auto-indent, and Tab moves to the next element as in other inputs.
- Saving: “Save” checks the JSON and the document format. It accepts what file import accepts: structure and reference errors block saving, semantic warnings do not.
  - A single code fence around the whole text (```json, ``` without a language, and so on) is ignored when reading, since copying a model's whole answer brings the fence along. The fence lines stay visible in the JSON field, and the line numbers in the problem list count them as lines of the field. File import does not accept text with fences.
  - When the document has not changed, as with text that differs only in indentation, saving changes nothing and closes the dialog.
  - With errors, it does not save: it shows the problem list under the JSON field, selects the first error, scrolls its line to the middle of the field, and says on the left of the button row that the errors must be fixed to save.
  - With warnings only, it shows the list, “Save” becomes “Save with warnings”, and the left of the button row says that the document can be saved with them. Pressing that button saves. In a document that keeps a warning on purpose, the first press shows the warning whatever was changed, and a second press saves.
  - After the first press, the list and the button update with every edit. While there are structure errors, reference errors and warnings do not show; they appear once the structure errors are fixed.
- The problem list sits under the JSON field with a limited height and scrolls inside when it overflows.
  - Under the headings “N errors” and “N warnings”, the items come errors first, and in text order within each kind.
  - Each item is a list-wide button with the warning glyph, “Line N”, a mono path and the message, in that order. When it does not fit on one line, the message moves to the next line. For a missing property the path goes up to the object where the property should be (`document` for the document itself), and text that is not JSON has none.
  - Errors are ink with a bold message, warnings secondary.
  - Pressing an item selects its part and scrolls its line to the middle of the field: a one-line value from its key to its value, a missing property's whole object, and, for text that is not JSON, the place where reading stopped.
- Text that is not JSON: the list points at the place where reading stopped and says in words what should have come there. The cases are a comma or a closing bracket, a property name in double quotes (with a note that no comma goes after the last property), a colon, a value (with notes on the double quotes of strings and on the comma after the last value), an unclosed string (with a note that a line break in a string is written `\n`), the escape after a backslash, a number's form, and text after the end of the JSON. A missing comma points at the next property's line and a trailing comma at the closing bracket's line, so the cause is at the end of the line above.
- After saving: one save is one undo step. Nodes the code gives no position get the spot they had on the canvas when saving, and new nodes (including nodes whose ID changed) get an automatic-layout spot. A new node that overlaps another moves down and to the right, as when adding a node. So saving does not lay the canvas out again, and a node whose position was deleted in the code gets its visible spot recorded again. When the document so recorded equals the current one (text that only deleted positions), no undo step is left.
- When there are new nodes and the first new node in `nodes` is under the drawer or off the canvas, the canvas moves, at the same zoom, so that the node sits in the middle of the visible part; when it is already visible, the canvas stays. This is because the drawer from which the dialog was opened is still open, and a new node can land under it. The selection does not change, so the drawer shows the view the dialog was opened from.
- On closing, focus returns to the edit button that opened the dialog, or, coming from the document dialog, to the edit button in the document view's head bar.

#### The discard confirmation

- When a node, connection, boundary, cluster, document or code dialog's draft differs from how it started, Esc or “Cancel” shows a small confirmation like the delete confirmation over the dialog. When nothing changed, or the changes were undone back to the start, the dialog closes without asking. Text typed in a tag or event input and not yet added as a chip counts as a change too, so Esc in that input asks. When the confirmation appears, that text becomes a chip, as when leaving the input. “Edit document code” in the document dialog also asks with the same confirmation when the draft differs from how it started.
- The confirmation asks whether to discard the changes and says that unsaved changes cannot be brought back. Its buttons are right-aligned “Keep editing” (secondary) and “Discard” (primary), in that order. The backdrop darkens by one more layer above the dialog.
- First focus is on “Keep editing”, and Esc in the confirmation also keeps editing. Keeping editing returns to where Esc was pressed or to the button that was pressed, and “Discard” closes the dialog. When the confirmation asked on behalf of “Edit document code”, “Discard” closes the document dialog and then opens the code dialog.

#### Dialogs and the window size

- When the window shrinks below the supported size while a dialog is open, the dialog and its draft stay above the size notice and can still be saved, and editing mode stays. If the canvas is hidden when the dialog closes, the mode switches to reading; if the canvas shows again, editing mode carries on.
- Shrinking below the supported size and coming back resets the canvas's zoom, panning and selection; the view is not kept while the canvas is hidden.
- A dialog opened with a node tool fixes the node's spot when it opens, so narrowing the window while it is open can place the new node outside the visible area; the spot is not recomputed.

#### An empty document

- When there are no nodes, a one-line secondary hint sits in the middle of the canvas, moving to the middle of the uncovered area when the drawer opens. In editing mode it points to the dock's node tools and says to click where the node goes; in reading mode it says to switch to editing to add nodes.

## Graph layout

- Nodes use the document's `position` as it is. Nodes without coordinates are filled in from left to right with dagre's layered layout, estimating each node at 224×96px. When only some nodes have coordinates, those are kept and only the rest are laid out automatically. Automatically placed nodes do not avoid the nodes with coordinates, so they can overlap them. Only saving in the code dialog moves new nodes out of the way (see Code editing under Reading and editing modes).
- The first display fits the whole flow to the screen (padding 0.15, maximum zoom 1). The zoom range is 0.2 to 1.8, and 0.1 to 1.8 on the share page, because on a phone's narrow canvas (360px) even a flow as wide as the samples has its ends outside the canvas at 0.2. This fit happens only once, on opening. Turning comparison on also fits once, the same way, with the removed elements included, and turning it off does not fit. The fit does not leave room for an open drawer, so fitting with the drawer open puts part of the graph under the drawer. Fitting before the web fonts arrive can shift positions by a few pixels, and the fit is not repeated when they arrive. The fit uses only the nodes, so when a node in the top row is a boundary member, the top of its region and its tab can be cut off outside the canvas.
- Zooming uses the mouse wheel, a trackpad pinch or a double-click on an empty spot, and panning drags an empty spot. On touch screens, spread or pinch two fingers, double-tap an empty spot to zoom in, and drag an empty spot with one finger to pan. Dragging a node moves the node. Presses and double-clicks on a node never pan or zoom, even when the node cannot be dragged (the drag lock, the relationship tools). The canvas has no zoom-in, zoom-out or fit-view buttons. There is no keyboard way to zoom or to fit the view, and after zooming and panning by touch, the way back to the initial fit is to zoom all the way out.
- Selection, zoom, and coordinates moved in reading mode are screen state and are not stored in the document. The coordinates of nodes moved in editing mode are recorded in the document's `position` (see Reading and editing modes).

## Page layout

### The page frame and the header

- The home, the guide, the workspace, the samples, the import and the 404 pages use the two rows of the shared page frame: the header and the content area. The frame is as tall as the dynamic viewport (`100dvh`). The first row takes the header's actual height rather than a fixed one, so the frame holds when the header wraps or text is enlarged, and only the content area scrolls vertically. The scrollbar starts right under the header, and the header fills the whole viewport width whether or not the content has a scrollbar.
- The root error boundary uses ordinary document scrolling, without the shared frame. In the static no-script view, the header is in the normal flow and the whole document scrolls. Print follows the same rule, lifting the fixed height, the overflow and the content's size container, and hides the skip link, which is for screens only. On screen the skip link appears at the top, in a fixed position.
- The header is the same on every page except the share page: full width and at least `--header-height` tall, holding the wordmark (a link to the home), the workspace, samples and guide links, and the language switch. Page links and the language switch share one style, with the current-item look on the current page and the current language (see [Buttons and current items](#buttons-and-current-items)). When the links do not fit beside the wordmark, the link group drops to a second line and keeps its right alignment.
  - Below a 480px viewport, letting the link group and the language switch wrap on their own would make three lines, so the language switch moves up to the right of the wordmark's line and the page links sit on the right of the second line, always two lines. The divider before the language switch goes away.
  - The Tab order then follows the DOM (wordmark → page links → language), which differs from the visible order (wordmark → language → page links). The two groups are independent navigations, so this difference is accepted.

### The share and import pages

- The share page goes into other sites' iframes, so instead of the site header it has a one-line bar, with no site links.
  - The left group holds the wordmark (a link to the home), a divider, the document name (one line with an ellipsis; “Shared document” before the document is read), the planned badge and “View only”. “View only” hides below 30em (480px at the default font size) to give the name room.
  - The right group holds “Copy to my workspace”, a text-only secondary `sm` link button, once the document is read, and the language switch. A divider like the header's comes before the language switch only while the copy button is there. While reading and after a failure there is only the language switch.
  - The copy button is there only inside an iframe or when the window has at least the workspace's supported size (see [Accessibility and responsiveness](#accessibility-and-responsiveness)), because copying in the same tab from a smaller window, such as a phone's, would land on a workspace that shows only the size notice. Inside an iframe the new tab's size is unknown, so the button shows on phones too, and pressing it there opens a workspace in the new tab that shows only the notice; the button cannot check the new tab's size.
  - When the bar does not fit on one line, the right group drops to the right of a second line, and when even that is too wide, it wraps once more between the copy button and the language switch. The left group does not shrink below 16rem, and shortens the name to the remaining width. The gap between the two groups stays small (currently 0.5rem): any wider, and the right group would drop to a second line just above 640px, where the bar's padding and the wordmark grow.
- Under the bar is the small-screen workspace frame without a list, so the canvas column fills the remaining width and height (see The workspace frame).
- In the canvas's place, a message sits in the middle instead of the document. While reading, it is one secondary line. When there is no link or the link cannot be read, it is a heading and a sentence giving the reason, the places that break the format listed as in the file-import failure dialog, and, for a broken link or one that is not JSON, a closing hint to check that the whole link was opened, with nothing cut off. With scripts off, only a centered notice that the shared document needs JavaScript shows.
- The import page uses the site header and centers, in the content under it, a message shaped like the share page's messages: one secondary line while reading, and after a failure or when storage is unavailable, the message with a primary button under it (“Open the workspace” after a failure, “Browse samples” when storage is unavailable). On success the page turns into the workspace right away, so the reading line shows only briefly. With scripts off, the share page's notice shows at the top of the content.

### The home page

- The home and the guide use the same content column, centered under the header and at most 56rem wide, so moving between them through the header keeps the content's left edge in place. Text in the column is left-aligned. When only one of the two pages scrolls and so has a scrollbar, their columns differ by half its width. This happens in windows taller than the home, where only the home does not scroll; the column does not compensate for the scrollbar.
- For people who use it often, the home is the way to the workspace, so link weight goes workspace > samples > the rest. The home runs from the top as follows.
  - The first group: a heading, a one-sentence introduction, and a link row with a `primary lg` link to the workspace (with an arrow after its text) and a `secondary md` link to the samples. Below 640px the two links form one full-width column with centered text. Under them, a line says that you start without signing up and that documents are saved in this browser. Only in windows smaller than the workspace's supported size (see [Accessibility and responsiveness](#accessibility-and-responsiveness)), one more line says at what size the workspace and the samples open, because in such windows both pages show only the size notice.
  - The canvas figure: a non-interactive flow drawn on the canvas surface inside a frame, with cards, chips and boundaries in the canvas's styles. Coordinates, card widths and the stage size are all in rem, so the whole figure grows in proportion with the default font size, and it shrinks in fixed steps to the largest scale that fits the figure's inner width. When the inside of the figure is narrower than 40rem, a narrow arrangement of four nodes and three relationships takes over. It has no boundary region; only the band on the Order Service card remains.
  - The figure with large fonts: on a narrow screen with a large font, the figure shrinks as one picture, and its text gets small too. Card borders do not grow with the font, so with large fonts a card is a little lower than the box its lines are computed for, and line ends can sit slightly off the card's border, more as the font grows. Cards and chips take no focus and no pointer.
  - The samples: a heading like the guide's section headings and one line, above a grid of sample cards in 3 columns (2 below 640px). A card has a 16:10 thumbnail at the top and, below it, the name and the node and relationship counts, followed by the badge for the planned sample. The whole card is a link; hovering strengthens its border and underlines the name. The sixth cell links to the samples page, inside a dashed border. With the five samples, it fills the 3-column and the 2-column grids without gaps.
  - The links at the bottom: “Read the guide” and “Write documents with an AI” (section 10 of the guide), each a bold title with an arrow and a short description, in two columns (one column below 640px). The arrows of the sixth cell and of the bottom links are joined to the title's last word with a non-breaking space, so they never move to the next line alone in narrow cells or with large fonts.

### The document thumbnail

- The thumbnail on the home's sample cards draws the document with the canvas's layout and boundary colors, as shapes without text. Applications are rounded rectangles with a secondary-ink outline and a bar for the name, topics have thick top and bottom lines, queues thick side lines, and data stores are cylinders. Channels and data stores have a strong-border outline like the canvas cards, drawn thicker than on the canvas to stay visible at a small size, yet still lighter than applications on the canvas surface.
- External applications have the canvas-colored fill, boundary members a left band, and boundary regions a translucent fill and border in the palette color, with a strip for the tab at the top left. Lines are straight muted lines, dotted for influence, without arrowheads or relationships that point back to their own node. Lines and outlines keep their weight at any size.

### The guide page

- The guide page uses the home's content column. The contents list, and anchors in a direct URL, bring the target section to 1.5rem under the header. Each section has two columns, a number column and the body, and one column below 640px.
- The example flow lays node cards and arrows out horizontally, and stacks them vertically below 840px, where the cards would get narrower than about 130px. The node cards use the canvas's node card style as it is, with their width fitted to the column. The relationship table scrolls horizontally inside the table on narrow screens.
- In the “Where information appears” section, each level first gives its title and where it shows, then puts a drawing column and a numbered list side by side, stacking the list under the drawing below 840px. The relationship's canvas drawing includes both end nodes, so it takes the full width with its list below it in two columns, and when the drawing is wider than the body it scrolls horizontally inside the drawing, like the relationship table. Number pins sit outside the parts they point at, joined to them by short lines. The card, peek and panel drawings fit the content column, pins included, even in a 320px window.
- The two sample codes of the sharing and embedding section (HTML, Python) are code blocks under a head that names them and their language, like the JSON samples. The last section, writing documents with an AI, lists the two model-facing files (`flowbraid-format.md`, `llms.txt`) in the shape of the JSON section's field list, with a wider name column and the names as underlined links.

### The workspace frame

- The workspace and the samples page use the same frame across the full width, and the layout rules below apply to both alike. The share page uses the same frame without the list and the bar, so at any width it has only the canvas column. It is the small-screen frame, which judges height by the area under the share page's bar (see the supported sizes in [Accessibility and responsiveness](#accessibility-and-responsiveness)).
- The shell that holds the document list and the canvas is the container for layout decisions: the layout switches use container queries on the shell's width (excluding the scrollbar gutter), not on the viewport.
- In both layouts the canvas fills the remaining height, down to the canvas minimum height (see [Accessibility and responsiveness](#accessibility-and-responsiveness)), and the content area does not scroll, so the content reserves no scrollbar gutter. Only when enlarged text, or the samples' copy-failure message, makes the bar taller and leaves the content lower than the bar plus the canvas minimum height does the content scroll; the canvas does not shrink below its minimum to prevent it.
- The static no-script document scrolls as a whole in the stacked layout, so the root element (`html`) reserves a scrollbar gutter below a viewport width of 864px. That keeps the content width, and with it the minimum-width check, from changing between the stacked layout and the supported-size notice.
- The canvas column has the top and bottom borders, and the graph fills the column's content box without borders of its own. The canvas minimum heights and the no-script height are canvas column heights including the borders.

### The two-column layout

- At a shell width of 864px or more, the area under the header splits into two columns, the 224px document list and the canvas, and fills the actual remaining height. 864px is the 224px list plus the 640px minimum graph width, so in two columns the graph area is always at least 640px.
- The document list scrolls only its items under its header, and the canvas fills the remaining height, down to the canvas minimum height. When the content is lower than that, both columns grow to the canvas column's height and the content area scrolls.
- At the 864px switch, a vertical scrollbar that appears first could narrow the shell and lock the stacked layout in. To prevent that, in a supported viewport at least 864px wide whose content area is at least the canvas minimum height tall, the two columns are set up first, which removes the outer scrollbar. Lower content uses the shell-width check and content scrolling, without cutting the canvas.

### The stacked layout

- Below 864px, the stacked layout puts the current-document bar under the header, and the canvas under it fills the content's remaining height, down to the canvas minimum height. The height does not depend on the number of documents, so the content area does not scroll.
- The bar is a button that looks like the selected document item: a white background and a strong border, with the canvas background on hover. On its left are the name (followed by the badge for a planned document) and a one-line description, each with an ellipsis, and on its right the document count and a down arrow. The description line keeps its height even without a description, so the bar's height does not change with the number of documents, with or without a description, or with the badge.
- To the right of the button is the action for the document shown: the trash in the workspace, the copy button on the samples page. When copying a sample fails, the failure message appears under the button, wrapping at the button's width, and the canvas shrinks by as much as the bar grows meanwhile. In a short window the content then scrolls (see The workspace frame).
- The list drawer: pressing the bar slides the document list down from right under the bar to cover the whole canvas box, and the arrow points up. Pressing the bar again slides it back up, and picking a document or Escape closes it too (see [Accessibility and responsiveness](#accessibility-and-responsiveness)). The motion has the document panel's duration and curve, and switches at once under reduced motion.
- Inside the drawer the list's header stays, and only the items under it scroll. The drawer's list is only for picking documents, so it hides the selected item's action. The open drawer covers the canvas, the dock and the document panel.
- The no-script view and print cannot open the drawer, so they hide the bar and show the list expanded, with the canvas under it at its no-script height (see [Accessibility and responsiveness](#accessibility-and-responsiveness)), and the whole document scrolls. This is the same rule as the document panel showing expanded, without its handle, when there is no script.

### The panel drawer

- The document panel is a drawer laid over the canvas in both layouts, and takes no layout space. By default it is folded away beyond the canvas's right edge, leaving only the 44px-wide “Document info” handle along that edge. The handle is attached to the panel's left edge, with a direction arrow and vertical text. Pressing it moves the handle and the 352px panel (the canvas width less the handle when the canvas is narrow) left together to cover the canvas, and pressing again folds them back to the right. Under reduced motion the move happens at once.
- Opening the panel changes neither the canvas size, the node positions nor the zoom, and the canvas outside the panel and the document list stay usable. The open panel meets the top, bottom and right edges inside the canvas column's borders. It has no shadow and no rounded corners, and is set off from the canvas by a strong left border. What reaches beyond the canvas is clipped, and the panel scrolls only its body under the head bar.
- Panel text wraps at the panel width even for strings with no break opportunity, such as URLs or Korean written without spaces, so text never makes the panel scroll horizontally. Platforms and tags are the exception: they are fixed to one line and neither wrapped nor cut, so when one is wider than the panel, the body scrolls horizontally.
- When a new element is selected while the drawer is folded, the handle flashes once to tell that the panel's content changed: it briefly takes its hover look with an ink border like a selected node's, then returns to normal. Picking another element right after starts the flash over. Changing the selected element's ID in a dialog carries the selection over to the new ID, so the handle flashes then too. Picking the same element again or clearing the selection does not flash, nor does selecting while the drawer is open, and opening the drawer during a flash stops it at once. While comparing, the panel shows the comparison list whatever is picked, so it does not flash. The flash has no motion, so it plays under reduced motion too.

### The panel's head bar and body

- Every panel view has a head bar of fixed height at the top, with a faint line underneath. It is as tall as the document list's header, so in two columns the two lines sit at the same height when the panel opens. The handle hangs from the panel's left edge just below its top, so the head bar's line meets the handle. The height is fixed, so the title does not move when the mode changes.
- The document view's head bar shows on the left what the document is (“My document” in the workspace, “Example document” on the samples page, “Shared document” on the share page), in the style of the list's title. On the right, only in the workspace, are the snapshot, copy share link and export buttons, in that order, followed by edit in editing mode.
- Element views have “Back to the document” on the left, the code and snapshot views “Back to info”, and the comparison view “Back to snapshots”. In editing mode, boundary and cluster views also have edit and delete on the right, and the document's code view has edit on the right.
- The back buttons and the buttons on the right are quiet `sm` buttons. Those on the right are glyph buttons, named by their accessible names and tooltips: with their names written out, the four buttons of the document view in editing mode would not fit beside the title in English. The body under the head bar starts with the element's eyebrow or the title.
- The body ends with padding equal to the dock's bottom margin and height. So even on a narrow canvas where the dock lies over the panel, scrolling to the end brings the last content (the info view's “View code”, the end of the code view) above the dock. Scroll padding adds a little more, so that a focused element and its focus ring are not left under the dock when moving down the body with the keyboard. Wide screens get a little empty space at the end of the panel.
- The padding clears only the dock, so when a notice floats above the dock, the last content can stay under the notice. On a short canvas the notices can also cover the drawer handle.
- The body takes focus when pressed, so after pressing it, the arrow keys and PageDown scroll it. Its visible focus ring is drawn inside the body, like the panel's. After “Back to the document”, focus stays on the panel, and the arrow keys do not scroll the body until focus moves into it.

### The document list

- The document list has a header at the top, with a faint line underneath, and scrolls only its items under it, so its scrollbar too starts under the line. Items show the name and the description on one line each, with an ellipsis, so items with a description have the same height whatever the length of the name.
- A planned document has the “Planned” badge, secondary text in a dashed border, at the end of its name line; the badge does not shrink, and the name is truncated first. Applied documents have no badge. The selected item has the same current-item look and hover as the language switch (see [Buttons and current items](#buttons-and-current-items)).
- On the right of the workspace list's header are the “Import a JSON file” (an arrow leaving a tray) and “New document” (+) icon buttons, with the trash's glyph and hover. The header height is fixed, so the list starts at the same spot even on the samples page, which has no buttons. In the stacked layout they are inside the list drawer, not on the bar; the bar holds only the action for the current document.
- In the samples list, an item-wide primary “Copy to my workspace” button sits right under the selected item, and when copying fails, a message appears under the button. In the stacked layout this button is on the bar, as wide as its text.
- In the workspace list, a trash button sits inside the selected item's top-right corner, and the item's right padding grows so the button does not hide the name. So the selected item's name is cut sooner than other items' names. The trash is a secondary-ink glyph that turns ink with the canvas background on hover. In the stacked layout the trash is on the bar.

### The list peek

- When the pointer rests on an item for 300ms, or an item gets keyboard focus, a read-only card that looks like the canvas peek appears to the right of the list, level with the item. When it would overflow the bottom of the screen, it moves up.
- It holds the full name (followed for a planned document by the badge) and the description, and under a faint line the time the document was added, in the date format of the page's language. Name and description show up to the document dialog's limits (see Document info under Reading and editing modes), and longer names or descriptions of imported documents or copies are cut there with an ellipsis. Samples have no time added.
- Moving to another item switches it at once. It closes 80ms after the pointer leaves the item, and at once on a click, Escape, a scroll, a window resize or a focus change. Escape also keeps a peek that is waiting to open from opening. On an item where keyboard focus scrolls the list, the peek closes as soon as it opens, because the scroll that brings the item into view closes it. It takes no pointer events, and the name and description are in the item's accessible name, so it is hidden from the accessibility tree.
- It appears only when there is room to the right of the list, so never in the stacked layout's list drawer. Touch does not open it either. The time added is only in this peek and has no other place, so touch, the stacked layout and screen readers cannot see it. On touch screens, truncated names and descriptions cannot be read before the document is picked either, since there is no touch peek.

### The empty workspace

- When the workspace has no document to show (an empty workspace, unavailable storage, the static no-script view), the list column and the stacked layout's bar hold only the title, and a centered message sits in the middle of the canvas box: a heading, a description and a button row, in that order. The bar then shows the title in the secondary color, cannot be pressed, and keeps the height it has with documents.
- The empty workspace's sentence names the three ways to start, and its buttons are the primary “New document” and the secondary “Import a file” and “Browse samples”, side by side and wrapping when narrow. The first two have the same icons as the list's title row (+, import) before their text. “Browse samples” links to another page and has no counterpart in the title row, so it has no icon. In the stacked layout's empty workspace the bar cannot open the list, so only these buttons can be reached.
- The storage-unavailable and JavaScript-required messages have only the primary “Browse samples”.
- The static view and the first render use this frame too, so when stored documents load, the layout stays and only the content changes.

### The delete confirmation

- The confirmation for deleting a document is a modal dialog in the middle of the screen: a white box with a strong border, rounded corners and a shadow, over a backdrop darkened with ink. The node, connection, boundary, cluster and document dialogs widen the same box, the code dialog widens it further as far as the window allows, and the discard confirmation uses it as it is; all three are described under Reading and editing modes.
- The title asks whether to delete the document, and the description names it and says that it will be removed from this browser and that this cannot be undone. When the document has snapshots, the description also says how many snapshots will be deleted with it. “Cancel” (secondary) and “Delete” (primary) are right-aligned.
- Deleting a snapshot uses the same box, with the same kind of title and description for the snapshot.
- The design tokens have no danger color, so the delete button is ink too.

### The import failure dialog

- A failed file import also shows a modal dialog in the middle of the screen, in the delete confirmation's box, only wider. It uses neither text under the list nor a bubble above the dock, because in the stacked layout pressing the drawer's button closes the drawer at once, text on the bar would make the bar taller and the content scroll, and the empty workspace has no dock while in the stacked layout the list drawer covers the dock.
- It holds a title saying that the file could not be imported, the file name in mono, one line with the reason, and a single right-aligned “Close” (primary).
- The reasons: not JSON; not a Flowbraid document (its `format` must be "flowbraid"); a version it cannot read (giving the version it reads); a number of places that break the format; could not be saved (storage); the file could not be read.
- The places that break the format show under the reason, up to three, indented without bullets, each a mono path and a translated message. For a missing property, the message holds the property's name, so the path is that of the object that should have it (`document` for the document itself). The rest are counted as “and N more”.

### Export

- The export glyph button (a down arrow into a tray) sits on the right of the head bar of the drawer's document view, in both modes. The spot reads as an action on this document, so the list and the bar do not change. While a node, connection, boundary or cluster is selected, the drawer shows its information, so the button does not show. The samples and share pages do not have it.
- The file name is the name shown in the list plus `.json`, with the characters that file systems refuse replaced by spaces.

### Copy share link

- “Copy share link”, the glyph button (two interlocked rings) between the snapshot and export buttons in the head bar of the workspace's document view, copies to the clipboard the address of a share page that carries the current document. The address is in the language of the page where the button was pressed, and the document it carries is the same as for export: with edits, without reading mode's temporary moves or the snapshots. There is one format, compressed (`#deflate=`).
- After copying, the glyph turns into a check for as long as the copy button's check (see Copy); after copying a long link, it stays as long as the warning below.
- When the address is longer than 16,384 characters, it copies but warns that some messengers may cut the link off, so the exported file should be sent too. Over 131,072 characters, when the link format refuses the document as too large, or in a browser without the compression API, it does not copy, says why and suggests exporting a file instead. A refused clipboard shows “Could not copy”. The figures match fieldweft's share links. Safari can refuse a clipboard write that comes after waiting for the link to be made, so copying can fail there.
- These sentences show at the top of the document info body, long enough to be read (currently 8 seconds), and stay attached under the head bar while the body scrolls. Pressing again restarts the time. A bubble beside the button is not used, because the button is in the middle of the head bar and a bubble would reach outside the panel.
- While comparing, the head bar does not show, so the button cannot be used, as with export. It is not there while an element is selected, nor on the samples and share pages.

### Copy

- The “Copy the JSON” icon button (overlapping squares) sits in the top-right corner of the code view's code block. Its glyph is secondary ink and turns ink with the canvas background on hover. The button is outside the scrolling code, so it stays in the corner when the code scrolls sideways.
- On success, it turns into a check glyph for a moment (currently 2 seconds).
- When the browser refuses (not a secure context, or no permission), a “Could not copy” bubble shows for the same time to the left of the button, in the ink look of the save-failure warning and the undo notice. Meanwhile it covers part of the code's first line. The glyph stays as it is. The failure is announced in words because, without it, pasting would bring in the old clipboard content as if the copy had worked, and changing only the icon would say too little.
- Code snippets in element details and the guide page's code blocks do not have it.
- The document panel's code display is mono 12px and scrolls horizontally inside the panel.

### Snapshots

- The snapshot glyph button (clock hands circled by a counterclockwise arrow), first on the right of the head bar of the workspace's document view, switches the panel to the snapshot view. Both modes have it; it is not there while an element is selected, nor on the samples and share pages. Duplicating the document and comparing with other documents also happen in this view.
- The snapshot view runs, like the code view: the eyebrow and the document's title; under a divider, a note that snapshots stay in this browser and that exporting saves only the current document; the panel-wide secondary “Take snapshot” and “Duplicate document”; the list; and the “Compare with another document” section. Duplicating is in this view because the other way of making a new document from a document (making one from a snapshot) and comparison are here.
- The list is newest first, with items between faint lines. An item has the name; under it, when the snapshot was taken and the document's “As of”; and on the line below, a text-wide secondary “Compare with current” on the left and the pencil, stacked sheets and trash on the right, which look like the document's trash. Without a name, the time it was taken takes the name's place and is left out of the line under it. The time uses the list peek's format, to the minute, so unnamed snapshots taken in the same minute show the same name; names are not made unique. An empty list shows a note that there are no snapshots yet.
- The “Compare with another document” section follows the list only when the workspace has other documents. Under its heading, the other documents follow in list order, as items shaped like the snapshot items: the name (followed for a planned document by the badge), the document's “As of”, and under it a text-wide secondary “Compare”.
- Taking and renaming use dialogs in the same box as the node dialog, titled “Take snapshot” and “Rename snapshot”. The only field is “Name”, whose placeholder is the time the snapshot will be or was taken, with a note under it that an empty name shows that time instead. The buttons are “Cancel” and “Take” or “Save”. When storage refuses, a failure message stays on the left of the button row.
- Duplicating (the current document) and making a new document (from a snapshot) use the document dialog (see Document info under Reading and editing modes), titled “Duplicate document” and “Make a new document”, with the buttons “Cancel” and “Create”. The fields are filled from the document being duplicated (for a snapshot, that snapshot's document), with only the name changed to “Copy of …”, and the planned checkbox follows that document too. The new document matches that document down to its graph, positions and properties outside the format, and has no snapshots. It is added to the list and opened like an imported document, and the mode stays.

### The comparison view

- “Compare with current” on a snapshot or “Compare” beside another document switches the panel to the comparison view, and the canvas compares the two documents too (see Comparison under Components and the graph).
- A snapshot is always the earlier side, and the current document the later side. With another document, the planned document is the later side; when both or neither are planned, the picked document is the earlier side and the document being viewed the later side.
- The view runs: the eyebrow; a title that names the two sides with an arrow (the snapshot's name and “Current”, or the earlier and the later document's names); for a snapshot, when it was taken (unless that time is already its name) and its “As of”; and under a divider, a count line of added, removed and changed elements and the groups (the document → boundaries → clusters → components → relationships, under element details' section headings). Without differences, only a note saying so shows.
- The document group is a list of changed properties, without a card. Elements are cards. Their first line holds the added, removed or changed mark (the canvas's disc and a word, inside a round pill) and beside it the name, with the ID in mono under it. For a node the name is the kind glyph and the name; for a connection, the relationship kind and both end names. The name wraps beside the mark, and the mark aligns with its first line. Removed elements' names are faded and struck through.
- Linking with the canvas: the names of elements drawn on the canvas (every node, connections with both ends, boundaries and clusters with members) are underlined buttons, like the names in the text summary, and pressing one selects that element on the canvas. When the selected element is under the drawer or off the canvas, the canvas moves, at the same zoom, so that the element is in the middle of the visible part, and stays when the element is already visible. A connection is brought into view by its chip and a boundary by its tab. Other picks in the panel do not move the canvas.
- The card of the element selected on the canvas is marked like a selected node, with an ink border and a shadow, and scrolled into view. Selecting an unchanged element leaves the list as it is. While comparing, the panel shows this list whatever is selected, and the handle reads “Document info”. “Back to snapshots” in the head bar clears whatever was selected while comparing, ends the comparison and goes to the snapshot view. The snapshot view belongs to the document info, so it shows without a selection.
- Changed properties are lines under a faint line inside the card: the property name and the earlier value in the secondary color, a faded arrow, and the later value in ink. A missing value is a faded “None”. The document's `status` reads as “Applied” or “Planned”, and a side where it is not written also reads “Applied”. Metadata shows a mono key after “Metadata”, and a property outside the format is named by its mono key. Boundaries, clusters and connection ends get a mono ID after their name (only the ID when that version lacks the element), so references whose only change is the ID can be told apart too.
- Notes, code snippets, links, list values of metadata, object values and text with line breaks use the panel width under the property name, stacking the two values under the faded names of the two sides (“Snapshot” and “Current” for a snapshot, “Before” and “After” between documents). Notes keep their line breaks, code snippets and links look as in element details, and objects are mono JSON. When any code snippet or link item holds a property outside the format, both values show as JSON.

### The compare bar

- While comparing, the compare bar sits right above the dock, in the same box as the tool hint. It holds the same bold title as the comparison view, the three counts in the secondary color, each led by its disc (“Added”, “Removed”, “Changed”; the document's own field changes count as one), and a quiet “End comparison”. Without differences, a note saying so takes the counts' place.
- The bar never grows wider than 40rem, so it wraps when the title is long, as with two document names, or when the canvas is narrow. It stays when the drawer closes. Like the other notices above the dock, it can cover the end of the open panel and a short canvas.
- A comparison ends with “End comparison” on the bar, “Back to snapshots” in the panel, opening another document, or editing mode. Escape does not end it (Escape closes the drawer and clears selections). Only the panel's back button goes to the snapshot view; when the comparison ends another way, the panel shows what is selected (the document info when nothing is).

## Accessibility and responsiveness

### Skip link and page scrolling

- There is a skip-to-content link, an `html lang` for each language, and `aria-current` on the current language.
- The skip link moves focus to `main`, which takes only programmatic focus, and after Enter the next Tab goes past the header to the first control in the content. It is a router link, so the history entry keeps the key that scroll restoration uses (see [Scroll restoration and focus](./architecture.md#scroll-restoration-and-focus) in the architecture document).
- On the share, import and samples pages, the part of the address after `#` is the page's state (the document, or the sample shown), so the skip link only moves focus, without changing the address or adding history.
- When focus is on a page just opened or on the shared header, Space, PageUp and PageDown, the arrow keys, Home and End, and Ctrl+Home and Ctrl+End scroll the content, without forcing focus anywhere. Inside the content, the default keyboard scrolling and each control's own keys stay as they are.
- The content area sits below the header and scrolls on its own, so no scroll padding for the header's height is used. Where the guide brings a target section is under [Page layout](#page-layout).

### Accessible names and descriptions

- A node's accessible name gives its kind and name, then its boundary or cluster and whether it is external. A connection's gives its relationship kind and both end names, then its events (message relationships only). A boundary tab's gives its name and member count.
- Each of these names also gives the number of validation warnings. While the canvas compares, the kind of change (added, removed or changed) comes right after the name, and the change disc is hidden from the accessibility tree.
- Control hints and button names are translated. A button that shows only a glyph has an accessible name, and its tooltip shows the same text. The dock's tools and the selection toolbars' buttons, whose tooltips also give a shortcut or how to use them, are under [Reading and editing modes](#reading-and-editing-modes).
- The canvas area's accessible description is the two sentences of control hints, in visually hidden text. The guide page's canvas section shows the same sentences as visible text.
- The document panel's info view summarizes the document's boundaries, clusters, components and relationships as text. The summary is in the static HTML and can be read without JavaScript; with scripts off, the panel shows expanded.

### Keyboard on the canvas

- Tab moves through nodes, connections, boundary tabs and controls, Enter selects, and the arrow keys move a node. Boundary tabs are buttons that come after the nodes, and they leave the Tab order while a node or relationship tool is in use.
- Escape on the selected element clears the selection; on a boundary tab or a clicked chip, focus stays there. Focus shows as a 2px ink ring.
- Keyboard focus also opens the element's peek, and Enter on the selected element opens the document panel (see [Three levels of information](#three-levels-of-information)). The keys of editing mode are under [Shortcuts and opening dialogs](#shortcuts-and-opening-dialogs).

### Keyboard in the dock

- A relationship tool is pressed with Enter or Space, and Shift+Tab then leads back to the canvas's nodes. The dock comes after the canvas in the Tab order, so the last node comes first.
- While a relationship tool is in use, lines and the nodes that cannot be picked leave the Tab order, so Tab cycles only through the picked start node and the nodes that can be picked at that step. Enter picks the start and then the end, and focus stays on the start node after Enter picks it. Each node's accessible description says that Enter picks it for the relationship and Escape cancels.
- A focused candidate shows the same solid border as a hovered one (see [Connecting](#connecting)), and the browser's default focus ring is removed so that the two do not overlap.
- The tool hint is `role="status"`, so each step is read out. When the connection is made, the new connection is selected and takes focus, so Enter next opens the connection dialog.
- A node tool pressed with Enter or Space places the node and opens the dialog at once (see [Adding nodes](#adding-nodes)). With a pointer it is a tool that stays on, so node tools have both `aria-pressed` and `aria-haspopup="dialog"`.
- A slot's ▾ has `aria-haspopup="menu"` and `aria-expanded`, and its list is a `menu` of `menuitemradio` items with `aria-checked`. Opening the list focuses the picked item. The Up and Down arrows move, wrapping around at the ends, Home and End go to the first and last items, and Enter or Space picks.
- Escape closes only the list and returns focus to the ▾, and the workspace does not take the same key to drop the tool in use. Tab closes the list and moves on. The items are native buttons, so Space presses them even with the canvas on the page.

### Focus and names on the guide page

- The contents list uses router links, like the skip link, that move both the scroll and the focus to the target section. Each section takes only programmatic focus and is named by its heading (`aria-labelledby`). `main` and the sections are not in the Tab order, and their focus rings are drawn inside them.
- The example flow's arrows are named by the translated relationship kind. The example cards keep the hidden kind name of canvas cards (see [Nodes](#nodes)), so they read the kind even when the platform takes the kind label's place.
- The information-levels drawings are hidden from the accessibility tree, and the lists with the same numbers carry their content.
- The horizontally scrolling relationship drawing is a named region, like the relationship table.

### Supported sizes

- The workspace and the samples page are supported with a graph area (the canvas column) at least 640px wide and a viewport at least 480px tall. The share page uses small-screen thresholds, so that it can be read on phones and in short iframes: a graph area at least 360px wide, and an area under the bar (the graph area) at least 240px tall. Device type and orientation are not used.
- Width is judged by the graph area, not by the viewport, so the same thresholds hold inside iframes. The share page judges height by the area under the bar too, not by the screen: even when the bar takes two or three lines, the notice takes over once the canvas would be lower than 240px, and the canvas never makes the content scroll. When the notice text is taller than the area under the bar, the content scrolls by that much.
- Below the supported size, the document list, the canvas and the document panel hide, and only a notice that the size is not supported shows. The notice spans every column of the grid and is not confined to the list column's width, even on short, wide screens.
- The share page's notice sits in the same spot and has the same title, and its sentence gives the share page's thresholds and suggests enlarging the window or the frame, or turning the phone. The share page's reading and failure messages also show down to its supported size.
- The notice is in the static HTML and CSS decides when it shows, so it appears without JavaScript. The canvas also measures its own width and mounts only at 640px or more (360px on the share page). The two checks never disagree, because the graph area is the shell's content width in the stacked layout and at least 640px in two columns.
- In both layouts the canvas fills the remaining height with at least 320px (240px on the share page, 560px in the no-script stacked layout). The page itself never scrolls horizontally.
- Reloading, or shrinking below the supported width and opening the canvas again, returns the node coordinates to the values recorded in the document. Changing only the window width within the supported range keeps the node positions.

### The document panel and the list drawer

- The document panel's handle is a button with `aria-expanded` and `aria-controls`, opened and closed with Enter or Space. When the panel folds, it becomes `inert` at once, leaving the Tab order and the accessibility tree, and it hides once the slide ends. The workspace's page title (`h1`) is visually hidden, so it is read even while the panel is folded.
- Escape in the handle or in the panel closes the panel and returns focus to the handle.
- When keyboard focus moves to an element the open panel covers, the panel closes, so the focused element is not hidden. Elements the panel cannot hide do not close it: elements wider than the panel (the canvas area after a deletion, the content reached through the skip link), elements inside a modal dialog, and the dock and the notices above the drawer.
- Folding the panel and opening it again with the handle keeps the code view; when the panel goes back to the info view is under [Three levels of information](#three-levels-of-information). The view-code and back-to-info buttons are native buttons, so Space presses them even with the canvas on the page.
- The stacked layout's bar is a button with `aria-expanded` and `aria-controls`. Its accessible name is the document's name (with the badge's text for a planned document), its description and the document count.
- When the list drawer closes, the list becomes `inert` at once, as the folded panel does, and hides once the slide ends. In two columns the list is a column, so it is never made `inert`, and the static HTML has no `inert` either.
- Pressing the bar moves focus to the selected document's item, and a long list scrolls so that the item is visible. Picking a document, or Escape in the bar or the drawer, closes the drawer and returns focus to the bar.
- When focus moves into the canvas box that the drawer covers (Tab from the last item, for example), the drawer closes so the focused element shows. Focus going to the header or the bar leaves the drawer as it is. When the window widens to two columns, the drawer goes back to closed.

### Dialogs

- Every dialog is a native modal named by its title: everything outside it is inert, and clicking outside does not close it. The discard confirmation is also described by its body.
- In the node, connection, boundary, cluster, document and snapshot dialogs, first focus goes to the first input (the name; for connections, the label), even in a short window where the fields scroll. The first focus of the code dialog, the discard confirmation, and the delete and import failure dialogs is under [Code editing](#code-editing), [The discard confirmation](#the-discard-confirmation) and [Creating, importing and deleting documents](#creating-importing-and-deleting-documents).
- What Escape and “Cancel” do is under [The discard confirmation](#the-discard-confirmation). Escape while an input method is composing characters does not ask, and is left to the input method. While a dialog is open, the workspace's keys do nothing (see [Shortcuts and opening dialogs](#shortcuts-and-opening-dialogs)).
- Error and warning lines describe their controls (`aria-describedby`), and inputs with errors are `aria-invalid`. A message on the left of the button row, such as a refused save, is `role="alert"`.
- Every button that opens a dialog has `aria-haspopup="dialog"`. The import buttons open a file picker, not a dialog, so they have none.
- Closing a dialog returns focus to where it was opened; for the code dialog reached from the document dialog, see [Code editing](#code-editing). When that spot is gone, the node dialog sends focus to the edited or new node (to the canvas area when creating was canceled), the connection dialog to that connection, the boundary dialog to that boundary's tab (the new tab when its ID changed) or the canvas area, the cluster dialog to the canvas area, and the document and code dialogs to the drawer's panel. On the size notice screen, focus stays in the content.

### Fields in dialogs

- Removing a tag or event chip moves focus to the next chip's remove button, or to the input after the last chip.
- The rows of notes, code snippets, links and metadata are buttons with `aria-expanded` and `aria-controls`. A row's accessible name is the section name and its description the summary, and an unfolded field uses the section name as its label. Tab passes only one row for each folded section, and Enter or Space unfolds and folds it, with focus staying on the row.
- Each code snippet and link item is a group named by its kind and number, such as “Snippet 1”, and its fields are named by their placeholder text. Each remove button's name and tooltip say which item it removes, such as “Remove snippet 1”. Adding an item moves focus to its title field; removing one moves it to the next item's title field, or to the add button when there is none.
- The color in the boundary and cluster dialog is a radio group named “Color”, each cell named by its palette name. The boundary field of the application and data store dialogs and the cluster field of the channel dialog are selects labeled “Boundary” and “Cluster”. Picking “New boundary…” or “New cluster…” keeps focus on the select, and the name input that appears comes next with Tab, so as not to break keyboard use that changes a closed select's value with the arrow keys.
- The code dialog's JSON field is named “Document JSON”. With errors it is `aria-invalid`, and while there are problems it is described by the problem list. The list's error and warning groups are named by their headings, and its items are buttons named by their visible text (line, path and message). Tab goes from the field to the list's items, then “Cancel”, then the save button.
- The code dialog's alert on the left of the button row holds no count, so it is not read out again while the text is edited, only when its meaning changes, as from errors to warnings only.

### Creating, importing and deleting documents

- Creating a new document, making one by duplicating or from a snapshot, and importing one move focus to its list item, or, in the stacked layout with the list drawer closed, to the bar. An import has no separate success notice.
- Closing the file picker without choosing does nothing, and focus stays on the button that opened it. When the picker was opened from the stacked layout's drawer, the drawer closes and focus is on the bar.
- The delete confirmation's first focus is on “Cancel”, and Escape cancels. Canceling returns focus to the trash button. Deleting moves focus to the list item of the document that opens next, or, in the stacked layout with the drawer closed, to the bar that shows that document. After the last document is deleted, focus goes to the heading of the empty-workspace message.
- The import failure dialog's first focus is on “Close”, and Escape closes it too. Closing returns focus to where it was when the dialog opened: the import button, or in the stacked layout the bar.
- Both dialogs are drawn at the end of `body`, so they stay visible and working when a layout change hides the button that opened them, as when the window shrinks below the supported size. Canceling a deletion then cannot return focus to the hidden trash, so focus goes to the content.

### Copy results and alerts

- The “Copy share link” button keeps its name whatever the result. The result is announced by the `role="status"` line at the very start of the document info body, which stays even while it is empty. When a copy simply succeeds, the result is only announced; every other result is shown and read.
- The code view's copy button keeps its name whatever the result. A hidden `role="status"` region announces whether the copy worked and clears when the feedback ends (see Copy under [Page layout](#page-layout)). The visible failure bubble has the same text, so it is `aria-hidden`.
- The samples' copy-failure message is `role="alert"`, like [the save-failure warning](#the-save-failure-warning).

### Structure of the share and import pages

- On the share page, the bar is a `header` whose document name is the `h1`, and the frame is `main`. The reading message is `role="status"`, and the failure message's heading is an `h2`.
- Inside an iframe, the wordmark and the copy button open in a new tab, and hidden text in their accessible names says so. There is no visible new-tab mark.
- The import page's `main` starts with a visually hidden `h1` and holds the reading message (`role="status"`) or a message with an `h2` heading.

### Snapshots and comparison

- Opening the snapshot view or the comparison view moves focus to its title, and going back returns focus to the button that opened the view: the snapshot button, that snapshot's “Compare with current”, or that document's “Compare”.
- The buttons of each snapshot item (“Compare with current”, the pencil, the stacked sheets and the trash) and another document's “Compare” are described by the item's name line.
- The snapshot delete confirmation works like the document's, and deleting a snapshot moves focus to “Take snapshot”.
- In the comparison view's one-line values, the arrow is hidden from the accessibility tree, and each value is read after a hidden name of its side (the side names are under [The comparison view](#the-comparison-view)). In its element cards, a node's kind is read through a hidden kind name instead of the kind glyph.
- The compare bar is an always-rendered `role="status"` region, so it is read out when a comparison starts. After “End comparison”, focus goes to the canvas area.
- In the comparison list, the name button of the element selected on the canvas is `aria-current="true"`. Enter again, or a double-click, on the selected element opens the drawer and moves focus to that name button; an unchanged element has no item, so focus goes to the comparison's title.

### Motion

- There is no needless animation, and `prefers-reduced-motion` is respected.
