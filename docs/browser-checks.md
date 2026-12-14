# Browser checks

The type checks, the tests and the static output checks ([Verification](./architecture.md#verification)) do not cover layout, pointer and keyboard behavior, focus, or how browser storage, the clipboard and the move to the remembered language behave in a real browser. Check those in a browser, in the groups below that a change touches. The [design guide](./design-guide.md) and the [architecture](./architecture.md) describe the expected behavior; the items say what to look at.

## How to check

- Clipboard: open the app in a secure context (localhost and the like). The Windows clipboard turns line breaks into CR LF, so normalize them before comparing copied text.
- Storage: the workspace saves the document to browser storage after every change, so check saved documents and snapshots as JSON there. The edit history does not show on screen; read it from the workspace's state in a development build.
- Dev server or static preview: the check documents show only on the dev server. Check the languages on the static preview, not on the dev server.
- Chrome DevTools Protocol (CDP): change the browser's default font size with `Page.setFontSizes`, and simulate Korean input composition. When checking repeated Esc presses on a dialog, read the screen state with `Runtime.evaluate`, which grants no user activation, because Chrome's close rule for dialogs depends on user activation.
- Back-forward cache: check the cases that load the HTML again in Chrome with the back-forward cache turned off (`--disable-back-forward-cache`).
- The language move: after the original document starts moving to the remembered language, DevTools evaluation and screenshots do not answer until the new document arrives, and the original document's console logs do not arrive either. Have the original document write its state directly to storage.
- Touch: use a tablet in portrait (for example 834×1194); phones in portrait and landscape can be emulated.
- Deployment: check the response headers in the nginx container.

## Pages and navigation

### Every page

- Switching between Korean and English, direct URL entry and reload
- Moving to the workspace, the samples page and the guide from the home page and from the header

### The shared page frame

On every page that uses the shared frame, the share page included:

- Enter on the skip link moves focus to `main`, and the next Tab goes into the content. On the share, import and samples pages, the part after `#` and the shown document, sample or failure message stay as they are.

On the pages with the shared header, that is every page that uses the shared frame except the share page, which draws its own bar:

- The scrollbar starts below the actual header, and the header stays at the top while the content scrolls.
- A freshly opened page scrolls with Space, PageDown and the arrow keys. From the initial screen and after following a header link, Ctrl+Home and Ctrl+End reach the start and the end of the content, and other Ctrl combinations are not intercepted.
- After scrolling the guide, going home, reloading and going Back restores the reading position.
- The header takes two lines below a 480px viewport, and with a default font of 20 and 24px its links wrap instead of being cut off.
- The GitHub mark opens the repository in a new tab.

### The guide

- The text in both languages
- The table of contents and direct URL anchors scrolling to their sections and focusing them
- The example flow stacking below 840px, and tables scrolling horizontally below 640px
- Printing in both languages, with the last canvas section and the workspace link included

### The home page

- In both languages and at each window size, the first group and the columns of the sample card grid
- The Tab order: the two buttons, the sample cards and the card to the samples page, then the two links below
- The supported-size line showing only below a width of 640px or a height of 480px
- The figure switching to its narrow layout when its inside is narrower than 40rem, and cards and chips staying inside the figure at each scale step, also with a default font of 20 and 24px
- The sample picked on a card opening from the start

### The samples page

- Direct entry with `#`, and reload
- Picking in the list changing the address without a history entry, and Back
- The language switch, an unknown `#`, and an address without a language with Korean remembered

## Workspace layout

### Supported size and layouts

- At a graph area 639px wide or a viewport 479px tall only the notice shows; at 640px and 480px the canvas appears and the whole flow fits the screen. Also check size changes that cross the boundary. The width boundary is measured on the shell, which equals the viewport width when the body does not scroll.
- The switch between the stacked layout and two columns, between viewport widths of 863px and 864px
- In both layouts, no empty space on the right and no body scroll, and on low screens the canvas's minimum height

### The stacked layout

- The bar keeping the same height whatever the document count, with or without a description, and in an empty workspace
- The list drawer opening, closing and sliding, and when closed, `inert` and out of the Tab order
- Opening it focusing the selected item, and Escape and picking a document returning focus to the bar
- The drawer closing when focus goes to the canvas it covers, and closed after widening to two columns and narrowing again
- The bar's delete and copy, and the copy failure message
- The list shown expanded without scripts and in print
- The arrow keys on a locked node not scrolling the body

### The document list and the panel

- Switching documents in the list
- The list peek: its opening delay, position, ellipsis, closing and keyboard focus, and that it does not open in the stacked layout's drawer or with touch
- Opening and closing the panel while the canvas keeps its size and position
- A folded panel leaving the Tab order, and Escape returning focus
- The panel closing when keyboard focus goes to an element it covers
- Switching between "View code" and "Back to info", with focus, and returning to the info view when the selection changes
- Moving through the panel's relationship list, and back to the document
- The closed panel handle's selection flash: restarting on every new selection; none for the same selection, a cleared selection, an open panel or a comparison; stopping when the panel opens; kept with reduced motion

### The dock

- Moving with the drawer, also with reduced motion
- Its width in both languages
- With the drawer open, centered when it fits and otherwise held to the left margin, overlapping the panel: check a window where it overlaps the panel and one where it does not
- Messages above the dock coming out over the panel from above the dock's center, with buttons that can be pressed
- The drawer staying open when Tab or Shift+Tab enters the dock after the drawer has opened and while it opens
- The stacked layout's list drawer covering the dock
- Below the supported size, the dock hidden and the switch to reading mode
- With a browser default font of 20 and 24px (a 640px canvas, both languages, the drawer open), the dock and its messages (the tool hint, the save warning, the undo notice) staying inside the canvas
- Where the dock overlaps the panel, scrolling the info and code views to the end bringing the last content above the dock, and moving down the panel with Tab leaving no focused element or focus ring under the dock (the document view, and an element view with many relationships)

## The canvas

### Display, hover and selection

- Graph display, dragging, wheel and pinch zoom (there are no zoom buttons), and the keyboard
- The peek on hovering a node or a label chip, highlighting only on hovering a line, and the peek and its pending timer cleared when moving between a line and its chip
- The peek and neighbor highlighting on keyboard focus
- Escape closing a peek opened by keyboard focus and, with the pointer still, one opened by hovering while focus is on the page body, a document in the list, a dock button or the canvas area after a click on an empty spot; a peek waiting to open staying closed; and, with focus outside the graph, the highlight staying until the pointer leaves
- Escape closing an open peek together with the document panel, the list drawer or a slot's list, and no peek appearing under the pointer when it drops a tool
- Dimming and panel switching on click selection, and opening the panel with a double click and Enter

### Boundaries

- The name tab on top, at its place
- Hover highlighting and the delayed peek; click selection and dimming; the panel details
- Moving the selection with the member buttons, the boundary line of applications and data stores, and the summary's boundary buttons
- A click on an empty spot inside the region clearing the selection, and dragging there panning
- A double click opening the details and focusing the title
- Tab reaching the name tab with the focus peek, Enter selecting, and Enter again opening the details
- The name tab following a dragged member, staying on top and pressable when a node that overlaps its place is selected, and inactive while a node or relationship tool is in use
- Escape clearing the selection of name tabs and chips (the second chip of parallel lines included) with focus staying; Escape on an unselected name tab leaving other selections; and in editing mode, Delete after Escape deleting nothing

### Clusters

- The topic card's cluster line (a color square and the name) inside the card without widening it, the ellipsis of long names, and the card's accessible name
- The channel peek's cluster line
- The document summary's order: boundaries, clusters, then components
- Selecting with the summary's button, which leaves only the member channels and their neighbors undimmed
- The panel details, and moving the selection with the member buttons and the channel header's cluster line
- A click on an empty area clearing the selection

## Reading and editing modes

- Switching modes, the mode after switching documents and after a reload, and the editing mode border
- Reading mode: temporary moves and "Restore layout" (keeping the selection, the view position and focus); the drag lock blocking dragging and arrow keys and lasting through a reload; double-clicking a locked node opening the details without zooming, and a slightly moved click still selecting; storage that cannot be used
- Editing mode: positions recorded rounded to integers; drag and arrow-key steps merging and breaking; freezing positions in a document without positions, and undoing it; the buttons and the Ctrl/Cmd shortcuts (not in inputs, also with the Korean input method on)
- A saved document keeping its property order when it is loaded
- Deleting: deleting and cascading deletion with the node toolbar and Delete/Backspace; the undo notice's message and timing, and when it stays and ends; canvas region focus and the drawer staying after a deletion; and with a dialog open and focus on the body, Delete, Backspace and Ctrl+Z not reaching the selection and the document behind it

## Editing

### Nodes

- Opening the dialog with the toolbar, a double click and Enter, and focus in the name input, also in windows where the fields area scrolls
- Trimming on save, and a one-step undo
- Closing with Esc and "Cancel" without changes, and focus returning
- Errors after "Save", with focus on the first field with an error, and warnings that show at once and do not block saving
- ID changes and lines; the spaces of an untouched ID kept, and that ID left out of the duplicate check
- Changing between topic and queue
- Freezing positions in a document without positions
- Tag chips: the add and remove keys, Enter during Korean composition, and focus after removing a chip going to the next chip's remove button or to the input (with the mouse, with the keyboard, and with chips of the same value)

### Adding nodes

- The dock's node tools and channel slot: the ▾ list with the pointer and the keyboard, and Esc; the list closing when the window size changes; the shown channel type remembered
- When the tool is turned on with the pointer, the dashed card that follows it (with zoom, hidden outside the canvas, with a crosshair pointer) and the node placed where the pointer is pressed, on a node too; nothing placed on a press that panned; the card staying while the dialog is open
- When the tool is pressed with the keyboard, the node placed in the middle beside the drawer, moving aside
- IDs following the name, with numbering
- Esc, pressing the same tool again and canceling the dialog; undo; and focus when adding after narrowing the window

### Connecting

- The dock's tool order and pressed state, and picking a tool clearing the selection
- The marks and dimming of start and end candidates; the five types the flow tool decides from the two ends, and the end candidates for each start; the request tool's application candidates and the list of the request and influence slot
- The hint, in both languages and on one line on a low canvas
- Clicking a node that is not a candidate; Esc in two steps, a click on an empty area and pressing the same tool again
- Making a line: its ID (from, type and to, with a suffix for the same connection), its selection and toolbar, and a one-step undo
- No self-connection for routes and requests, and a quick double click with influence making only a self-loop without opening a dialog
- While a tool is in use, no dragging, chip selection, Delete or peek; double-clicking and dragging a node neither zooming nor panning; and a slightly moved click still picking the node
- The keyboard: Shift+Tab from the dock reaching only candidates; Enter for the start and the end; focus staying after picking the start; focus on the new line, Enter opening its dialog, and focus returning to the line on close
- Esc in an open drawer closing only the drawer
- Reading mode, switching documents and going below the supported size returning to the select tool, and another tool switching to that tool

### Lines

- The toolbar right of the chip, its position after panning, and its delete and undo
- The dialog's ends, type (with relationship icons) and mono event chips, and first focus in the label input, also in windows where the fields area scrolls
- Adding and removing events: focus after a removal, duplicates left out, and Enter during Korean composition
- Saving only changed fields with a one-step undo, and the selection and focus on the toolbar after saving
- When a message relationship becomes a request or an influence, the events hidden, the notice and the events removed on save, and switching back
- ID duplicate errors (node IDs are allowed), and the selection after a change
- Two applications allowing only request and influence, and ends that allow only influence
- Opening with a double click on the chip or the line and with Enter (the details panel in reading mode)
- The types and the warning of abnormal patterns
- Saving and reading mode in a narrowed window

### Boundaries and clusters

- The boundary options and their place in the application and data store dialogs, moving to another boundary and undoing it, and no boundary field in the channel dialog
- A new boundary's name error, its creation in an unused color, and undo in one step
- The toolbar's place next to the name tab; opening the dialog with a double click and Enter, and its first focus; the discard confirmation; ID duplicate errors
- After saving the name, color and ID, the kept selection and name tab focus; undo and redo of an ID change
- The panel head's edit and delete; Delete and the toolbar's delete, with the undo notice
- Picking a boundary without members in the summary to edit and delete it
- Undoing the save that created the selected boundary clearing the selection
- In reading mode, a double click opening the details panel
- Clusters: the panel head's edit and delete in editing mode; the cluster dialog's first focus, color and ID hint; after saving the name, color and ID, the card line, the kept selection and a one-step undo; the panel's delete and the notice's undo; Delete while selected
- The channel dialog's cluster field (its options and place, and no boundary field); a new cluster's name error, its creation in a color no boundary or cluster uses, and undo in one step; no cluster field in the application and data store dialogs
- The height and field scrolling of the application and channel dialogs, in a tall window and a shorter one

### Notes, snippets, links and metadata

In the node and connection dialogs:

- All sections folded on opening, and the folded rows' summaries
- The initial values when expanded being the document's as they are, and saving without changes leaving the document as it is
- Saving notes, with the details panel and a one-step undo
- Code keeping its indentation and final newline; empty items dropped; unknown properties inside items kept (with a document put into storage)
- Metadata keeping list values, its three errors (not JSON, not an object, values that are neither strings nor lists of strings), and its removal when emptied
- Link URLs trimmed, and the note for URLs that will not open
- Focus after adding and removing
- When saving is blocked, the sections with errors expanding and the first error field coming to the middle of the fields area (in a large window and in one where the fields area scrolls)
- A new node's property order, and a line's events staying when its metadata changes
- The draft surviving narrowing and widening while the dialog is open
- Enter (a line break in the notes field, saving in one-line fields) and the Tab order

### The discard confirmation

In the three dialogs, when adding nodes and for new documents:

- Closing at once without changes or after returning to the initial values, and Esc and "Cancel" asking after changes
- Esc in a tag or event input that holds only text not yet added asking, and that text becoming a chip (closing at once when there is nothing to add)
- Esc still asking after a chip is removed
- The question's name, description, first focus and Tab
- The question's Esc and "Keep editing" returning focus to where it was; after "Discard", the document unchanged and focus on the opener
- The dialog staying when Esc is pressed twice quickly after one input, several times over (read the screen state as [How to check](#how-to-check) says)
- Delete during the question, and narrowing the window with the question open

### Dialogs and the window size

- Narrowing below the supported size keeping the dialog, the draft and editing mode and still saving; closing then giving reading mode, and closing after widening again giving editing mode
- Switching to the stacked layout
- The drawer staying open on Tab inside a dialog that overlaps it

### New documents and document info

- The button order in the empty workspace
- Creating documents, documents without names, and refused storage
- Editing mode after creating, with focus on the list item or the bar
- Editing document info, with the list, drawer and title updating, and undo
- The document dialog's field order, folded notes, links and metadata, first focus, as-of hint and planned checkbox
- Saving environment, as of, planned, links and metadata (trimming, the order of existing properties kept, fields written for the first time in the format's place before nodes and edges), with the panel updating and one undo step
- Metadata of the wrong type and links without URLs expanding their section and taking focus
- The discard question; a new document's fields and property order; saving after narrowing, and focus in the drawer's panel
- The two messages of the empty document hint
- The list in the same place as on the samples page

### Code editing

- The edit button (a pencil) only in the document's code view in editing mode: not in an element's code view, in reading mode or on the samples page
- The dialog's size following the window, and in a small window the input and the list shrinking together with the list scrolling inside
- The opened text equal to the code view, with the cursor at the start
- No changes: text differing only in indentation closing without an undo step
- Errors blocking saving, with the first error selected in the middle of the input; the button's text with only warnings, and the second press saving
- The list changing with every fix, and pressing an item selecting its place in the middle
- The reasons for text that is not JSON (a missing comma, a trailing comma), in both languages
- Structure errors hiding reference errors and warnings, which show after fixing
- `aria-invalid`, and `aria-describedby` pointing at the list
- The discard confirmation; the name in the list and undo after saving; focus returning to the edit button
- Saving with added nodes without positions, in documents without positions and in documents where every node has a position: existing nodes do not move, new nodes do not overlap, and every saved node has a position
- After saving, when the drawer covers the first new node, the canvas moving at the same zoom to put it in the middle beside the drawer, and staying when the node is already visible or there is no new node (in a large and a small window)
- The document dialog's "Edit document code": only when editing document info (not for new documents or duplicates); the title line keeping its height; an unchanged draft going straight to the code dialog; a changed draft getting the discard confirmation, with keep editing and discard; Escape after keeping editing, and discarding, closing without the code dialog; focus returning to the drawer's edit button when the code dialog closes; Shift+Tab and Enter; both languages; a large and a small window
- With a relationship tool's start picked, saving code that changes that node's ID clearing the start, so the changed node can connect again
- "Copy rules for AI": the specification fetched only when the dialog opens; the copied text being the heading line and the specification; the check and the message of a refused copy; pressing after the fetch on opening failed; Shift+Tab, Enter and Space; both languages; no overlap with the title in a small window and with a 24px font
- Code fences: saving `` ```json `` fences, fences without a language and CRLF; no changes inside a fence; the line numbers and places of errors inside a fence; files with a fence refused on import

### Touch

On a tablet in portrait:

- The dock showing, and switching to editing mode with a tap
- Adding a node by tapping a node tool and then the canvas (the hint says what to do even without the dashed card following), and with the slot's list
- Dragging nodes, the relationship tool's two taps, and editing from the node and line toolbars

## Storage and the samples page

In a new profile with empty browser storage:

- First visit: the empty workspace message with "New document" (primary), "Import a file" and "Browse samples" (secondary), the icons of the first two buttons and the line counts in both languages and both layouts, and the JavaScript message hiding when scripts run
- The samples page: read-only; the dock without a mode switch, and the width at which it shows (a canvas of 640px or more); the same drag lock as the workspace; the check documents shown only on the dev server
- Copying a sample: saving and recording the last document, moving to the workspace and opening the copy, two copies when the same sample is copied twice, and the drawer head telling the user's document from an example
- Saving: saving right after an edit; after a reload, the edits kept, the history empty, reading mode and the last document; saving the version reached by undo; and the list in creation order
- Deleting documents: the trash button only on the selected item, and its Tab order; the dialog's centered placement, first focus, Escape, cancel and focus returning; Delete and Ctrl+Z inside the dialog not reaching the canvas; selecting the next or previous document, with focus; and the empty workspace and heading focus after deleting the last document
- Failures: broken entries left out of the list, kept in storage and warned about in the console; refused writes and deletions, and the save failure warning showing and clearing (it stays when another document saves, and disappears when the unsaved document is opened again and saved); blocked storage (the workspace notice, the sample copy failure message); and editing the same document in two tabs
- Without scripts (the build output): the workspace's JavaScript message and samples link (no file import), and the samples page's summary and hidden copy button

## Snapshots, duplication and comparison

With several documents, a planned one included, and snapshots in storage:

### The head and the views

- The head keeping its height with the snapshot button added, and the title staying on one line in both languages and both modes; Enter on the button; the button absent on the samples page and while an element is selected
- Title focus in the snapshot and comparison views, and focus on going back (to the snapshot button, or to its "Compare with current" or "Compare")
- The view surviving folding and unfolding the drawer, and Escape in the snapshot view closing the drawer
- Switching to another document showing the info view and only that document's snapshots

### Snapshots

- Taking: the dialog's first focus and placeholder; snapshots without a name (no `label`, with the time as the name in the list); reading mode's temporary moves left out (equal to the saved document) and editing mode's edits included; the top of the list and focus; the refused-storage message
- Renaming and deleting: the initial name; Esc without changes, and the discard confirmation after changes; entering only spaces removing the name; the refused-storage message; the delete confirmation's first focus, trash focus after cancel and "Take snapshot" focus after deletion; the empty list message
- Deleting documents: the snapshot count in the confirmation sentence (both languages, singular) and the sentence without snapshots; deleting removing that document's snapshots only, unreadable ones included
- Failures: unreadable snapshots left out of the list, kept in storage and warned about in the console with their keys

### Comparison

- Comparing with a snapshot: edited fields appearing in the count line and as changed properties, the no-differences message for a document equal to its snapshot, and how long values and properties outside the format look
- Comparing with another document: the section's documents and badges; the direction (the planned side is the later one; with the same status, the picked document is the earlier one) and the titles of the bar and the comparison view; the later side's canvas warnings; focus on going back; and a bar whose long title wraps to two lines
- Turning a comparison on giving reading mode, and the view fitting removed elements too
- The outlines, discs, lines and chips of added, removed and changed elements, at two zoom levels
- Renamed IDs moved aside, and deleted boundaries; deleted nodes of a document that had no positions coming to their auto layout places without overlap
- The bar's counts (the same as the panel's), both languages and the stacked layout
- The peek's marks and changed properties, in both languages
- Selecting on the canvas marking that card in the list and showing it; selecting in the list moving the view so that an element under the drawer shows, and leaving it when it already shows (nodes, line chips, boundary name tabs)
- The pill of a wrapped name sitting on the first line
- Enter on a selected element opening the drawer and moving focus to its name button in the list (to the comparison's title for an unchanged element), and Escape clearing only the selection
- Ending through editing mode, another document, "End comparison" and going back, and where focus goes; going back with a removed or remaining element selected clearing the selection and going to the snapshot view and its "Compare with current"; and the comparison not turning on again in the document returned to
- Continuing and fitting again after passing below the supported size
- The boundary name tabs on the normal canvas and in the guide figures staying unchanged

### Duplication and the planned badge

- Duplicating and making a new document: the snapshot view's button order; the dialog's title, the name field with the copy's default name, the planned checkbox following the duplicated document, and the snapshot's fields; the created document opening at the end of the list with focus on its list item (the bar in the stacked layout); the mode kept; and the badge on a copy made as planned
- The planned badge: in the list (the selected item included), the list's peek, the stacked bar's height, the panel's environment and as-of line (in English, only the badge on the first line) and the samples page

## Files and copying

- Export: file names (an ordinary name, no name in both languages, forbidden characters); the contents (2-space indentation, a final newline, no BOM, the property order, edits included, reading mode's temporary moves left out); the save failure state; the button's place left of the edit button in editing mode; its absence while an element is selected and on the samples page; and the stacked layout's drawer
- Import: a normal file (at the end of the list, opened, focus on the list item or the bar, the mode kept, the last document remembered, still there after a reload); exporting it giving the same text; the same file twice; a file with only warnings; closing the picker without choosing; the empty workspace (two columns and stacked); the stacked layout's drawer; and the button's position and the line height on the list's title line
- The failure dialog: refused files (structure errors, reference errors, the next version, other JSON, not JSON), refused storage, unreadable files, the three places and the count of the rest, first focus and focus after closing (the import button, or the bar in the stacked layout), Escape, and narrowing the window below the supported size
- Copying JSON: the clipboard contents for documents and elements; the check icon and its duration; pressing again; the button staying while scrolling sideways; the keyboard; the bubbles for a refusal and for no clipboard; the `role="status"` text; and the samples page

## Share links and the share page

- Copying share links: the place and glyph in the head; links from the five samples opening the same document on the share page (with the planned badge); the check and its duration; the messages for a long link, a too-large document and a refused clipboard, which stay longer than the check; the `role="status"` text; and the button absent during comparisons and while an element shows
- The share page: both languages; direct entry; the screens for reading, for no link and for each failure kind, with the hint on the last line; no scripts; the document title; the same document after the language switch; back and forward; changing only the part after `#`; and the address and the document staying after the skip link (the import page's failure message too)
- In an iframe: in a cross-origin iframe, the wordmark and the copy button opening new tabs, and their accessible names; the drag lock in an iframe with blocked storage; and combinations of `sandbox` permissions
- Copying to the workspace: in the same tab and in an iframe's new tab, one document saved and opened by the workspace (with `StrictMode` on the dev server); Back; no duplicate after a reload; no link; the failure kinds; refused and blocked storage; the same link after the language switch; no scripts; and a hand-written `#json=` link with Korean text
- Deployment: in the nginx container, `Cache-Control: no-store`, `X-Robots-Tag: noindex` and `X-Content-Type-Options: nosniff` on `/share`, `/ko/share`, `/app/new` and `/ko/app/new`, with a trailing slash too

### Small screens

- The boundary of a 360×240px graph area and the notice below it, also with a 24px font that wraps the bar to two or three lines without body scrolling
- Phones in portrait and landscape (emulated) and low iframes
- The view-only label in a narrow bar, and the bar on one line around 640px
- "Copy to my workspace" in a window opened directly on a phone (absent), on tablets and in iframes (present), and when the window size changes
- The initial fit holding the whole flow
- Touch: tap to select, double-tap a node for details, double-tap an empty area to zoom, two-finger zoom, dragging empty areas, dragging nodes and the drag lock, and the handle
- The peek staying inside the canvas with a 24px font
- Rotating a phone across the thresholds, also with the drawer open
- The workspace's and samples page's supported size (640×480) not regressing

## Languages

On the static preview:

- After direct entry to `/ko/unknown` and `/ko/unknown/deep` and a reload, the Korean 404 title and `document.documentElement.lang === "ko"`
- With no remembered language, `/unknown` and `/korea/unknown` in English
- Direct entry to `/ko/app` and `/ko/samples` giving Korean pages, and the language switch going to the same page in the other language
- Navigation through the 404's home link and the home page's language switch link keeping the title, the content and `html lang` consistent
- On `/unknown`, `/ko/unknown` and `/ko/unknown/deep`: direct entry or reload, then home, then Back, and the limited restoration of the initial position. The static 404 behaves at different moments than on the dev server.

### The remembered language

In a new profile:

- Direct entry and reload of addresses without a language and of `/ko` addresses, with no memory, `en`, `ko` and other values: home, workspace, samples, guide (`#edges`), share (`#deflate=` and `#json=`), import, and unknown paths (`/unknown`, `/ko/unknown`, `/korea/x`)
- The query string and the part after `#` kept; the moved page's `html lang`, title and hreflang; and Back returning to the original address without a loop that moves again
- In-app navigation, back and forward within one document, and pages restored from the back-forward cache following the address, while reloads, new tabs and back and forward that load the HTML again follow the memory
- The language switch's click, Ctrl+click and middle click remembering the language, and the switches in the share page bar and on the 404 page
- On an import with a slow response, the original document saving nothing and the arriving document saving once, and reloading after the move is stopped or fails
- Blocked storage and refused writes, a share page in a cross-origin iframe, and no scripts
