# Flowbraid

Flowbraid is a web app that draws the flow between services, message channels and data stores as a graph.

Read the sample documents on the samples page (`/samples`) as a canvas and a text summary, then copy a sample into your workspace (`/app`) or create a new, empty document and edit it. Documents in the workspace are saved in the browser's `localStorage`.

- **Canvas**: drag nodes, move them with the keyboard, and zoom with the mouse wheel or a pinch.
- **Editing mode**: add, edit (notes, code snippets, links and metadata included), move and delete nodes; connect relationships and edit or delete lines; edit the document's name, description, environment, point in time ("as of"), planned status, notes, links and metadata; undo.
- **Code editing**: edit the whole document as JSON. Saving checks the JSON and the document format and shows the errors and warnings with their line numbers. You can copy the format rules for an AI, and a code fence around pasted JSON is ignored.
- **Documents**: create, duplicate and delete documents.
- **Snapshots and comparison**: take snapshots of a document, and compare the document with a snapshot or with another document. The canvas marks what was added, removed and changed, and the panel lists it. To draw a plan, duplicate a document as a planned document and compare it with the current one.
- **Files**: export one document as a JSON file and import it, and copy the JSON from the code view.
- **Share links**: copy a share link that carries the document in the address. The link opens the view-only share page (`/share`), which other sites can embed in an iframe.
- **Guide**: the guide page (`/guide`) explains the document format and the canvas.

The page text of both languages (English and Korean) is generated as static HTML, and the graph interaction and storage run in the browser.

The workspace and the samples page are supported with a graph area at least 640px wide and a window at least 480px tall. The share page, so that it can be read on phones too, is supported with a graph area at least 360px wide and 240px tall. Smaller screens show only a notice that the size is not supported.

The model of the document format (`"format": "flowbraid"`) and its validator are in the core package (`packages/core`), and the web app draws documents of this model with React Flow.

## Sharing and embedding

In the workspace, the link button at the top of the document panel copies the address of the share page to the clipboard. The document travels compressed after the `#` in the address, so it never reaches the server, and anyone who has the link can read the document. Editing the document after making the link does not change the link. Whoever opens the link can copy the document into the workspace of their own browser as a new document with "Copy to my workspace" on the share page. Other sites, such as a wiki, can embed the share page in an iframe.

```html
<iframe src="https://…/share#deflate=…" title="Payment Settlement Flow" width="100%" height="600" style="border: 0"></iframe>
```

- With the `sandbox` attribute, allow `allow-scripts allow-same-origin` so that the page works, and `allow-popups allow-popups-to-escape-sandbox` so that the wordmark and "Copy to my workspace" open a new tab from inside the iframe.
- The canvas shows in an iframe whose area below the share page's bar is at least 360px wide and 240px tall.
- Outside an iframe, a window smaller than the workspace's supported size (a phone, for example) has no copy button, because the workspace at that size shows only the notice.
- How to make a link outside the app (`#json=`, or `#deflate=` from a script) is in the "Sharing and embedding" section of the guide.

## Writing documents with AI

So that LLMs can write documents themselves, the site serves `/llms.txt` and the English specification for models, `/flowbraid-format.md`, as static files. The `<head>` of every page points to `llms.txt` with `<link rel="describedby" href="/llms.txt">`.

- For a chat that does not read the web, copy the specification with "Copy rules for AI" in the code dialog and give it with the request. The copied text starts with the addresses of the site and its share page.
- The model gives the document as JSON. For a new document, a model that can run code also gives a share link (`#deflate=`). When the model changes a document it was given, it gives the JSON alone, without a link, to paste into that document's code dialog and save.
- How to write documents is in the "Writing documents with an AI" section of the guide. The specification is a published document derived from the [document format](./docs/document-format.md); when the format changes, update it in the same change.

## Getting started

Use Node.js 24 and npm 11 or newer.

```sh
npm ci
npm run dev
```

- Development server: `http://127.0.0.1:5184`
- English: `/`, `/app`, `/samples`, `/guide`, `/share`
- Korean: `/ko`, `/ko/app`, `/ko/samples`, `/ko/guide`, `/ko/share`

```sh
npm run check
npm run preview
```

`check` runs the type checks, Biome, the color contrast check, the CSS Modules reference check, the tests, the production build and the checks of the static HTML. `test` runs, in one Vitest run, the tests of the core package (document model, validation, editing, comparison, file and link formats) and of the web app (graph presentation, workspace, guide, home, model-facing files), and then the Node tests of the check scripts. `preview` is a local static file server for the build output at `http://127.0.0.1:4184`.

## Repository layout

```text
packages/core/    core package `flowbraid`: document types, validation, editing, comparison,
                  JSON source positions, file format, share-link encoding
  src/            source; the package exports src/index.ts directly, without a build step
  test/           Vitest tests, with frozen copies of the public samples in test/fixtures/
apps/web/         web app `flowbraid-web`: React Router + Vite
  app/routes/     pages
  app/routing/    routes, language links, static generation targets
  app/i18n/       English and Korean UI text, the guide text, the provider
  app/samples/    the sample documents of the samples page and the home page
  app/components/ui/         shared UI
  app/components/graph/      document → React Flow presentation layer, summaries, legend, document thumbnails
  app/components/guide/      the guide's example flows and inline markup
  app/components/home/       the home page's canvas figure and its document
  app/components/workspace/  frame, list, panels and dock of the workspace, samples and share pages;
                             the public sample list; browser storage; share links and import;
                             copying the rules for AI
  public/         static files copied as is into the build: llms.txt and the model-facing format spec
  test/           Vitest tests: graph/, guide/, home/, public/, routing/, samples/, ui/, workspace/
.github/          CI workflow (npm ci and npm run check), pull request template, sponsor button
docker/           Docker image for deployment and the nginx configuration
docs/             architecture, document format, design guide, browser checks
scripts/          checks of the static output, color contrast and CSS Modules; local preview
```

The app uses React 19, React Router 8, TypeScript, React Flow 12, dagre, i18next and Tailwind CSS 4, with Vitest and Biome for checks. The repository is an npm workspace (`packages/*`, `apps/*`) with one lockfile at the root, and the npm scripts run from the root. The core has no runtime dependencies, the root holds the tools that check the whole repository, and the web app holds the rest of the dependencies. The web app imports the core by its package name, `flowbraid`, and the core never imports the web app.

## Static deployment

The files to publish are in `apps/web/build/client`; there is no server code. The repository's Docker image serves these files with nginx.

```sh
docker compose up -d --build
```

`docker-compose.yml` builds the image and runs it at `127.0.0.1:8080` with a restart policy, a `/healthz` health check and a size limit (three files of 10MB) on the container logs, where the access log collects. Without compose too, use the repository root as the build context.

```sh
docker build -f docker/Dockerfile -t flowbraid .
docker run -d -p 127.0.0.1:8080:80 flowbraid
```

The image build runs only `npm ci` and `npm run build` in a Node image and copies only the result, `apps/web/build/client`, into the nginx image. Checks are not part of the image build: run `npm run check` before committing. The container does not handle TLS or domains. A public deployment needs HTTPS, so a reverse proxy in front handles HTTPS and forwards to this port. Browser APIs such as copying to the clipboard work only in a secure context; `localhost` and loopback addresses are secure contexts even over HTTP.

The rules of `docker/nginx.conf` are as follows. Set the same rules when you deploy to another static host.

- Prerendered pages are directory indexes. `path/index.html` is looked up first, so `/ko` and `/ko/` get the same page without a redirect.
- Unknown app paths get `__spa-fallback.html` with a 404 status, and the client draws the 404 page. These responses carry `X-Robots-Tag: noindex`.
- The hashed files in `assets/` are cached for a year as `immutable`. A missing asset gets nginx's 404, not the app's screen.
- The share pages (`/share`, `/ko/share`) and the import pages (`/app/new`, `/ko/app/new`), with a trailing slash too, are served with `Cache-Control: no-store` and `X-Robots-Tag: noindex`. The document is after the `#` in the address and never reaches the server, so the page is always the same frame. Because of `no-store`, every view and every copy sends a request, and it shows in the access log.
- Other HTML is revalidated every time with `no-cache`. Every response carries `X-Content-Type-Options: nosniff`, and HTML, CSS, JavaScript, text and Markdown of 1KB or more are compressed with gzip and carry `Vary: Accept-Encoding`. The 304 responses to revalidation do not carry `Vary`.
- `llms.txt` and the Markdown files that models read (the document format specification) are served with `no-cache`. `llms.txt` is `text/plain; charset=utf-8`. `.md` is not in the default `mime.types` and `text/markdown` is not in the default `charset_types`, so both are set to serve `text/markdown; charset=utf-8`. A missing `.md` gets `__spa-fallback.html` with a 404, like other app paths.

Count share-link views and copies in the reverse proxy's access log, as requests for the two pages above. Repeated opens and presses by the same person all count, and the copy count is the number of presses of the copy button, not of successful saves. When a browser that remembers Korean opens an address without a language, it moves to the `/ko` address, so one view or copy leaves two requests. The moved request's `Referer` is the same address without `/ko` (`…/share` for `/ko/share`), so leave those requests out of the count. The container logs keep only recent requests because of their size limit (three files of 10MB), so do not use them for long-term counts.

## Limitations

There are no accounts and no server API. Documents and snapshots are saved only in each browser and do not sync between devices. To move to another browser, export a JSON file and import it there. The exported file holds the current document only, without its snapshots. The connection dialog cannot change a line's two ends, so delete the line and connect again, or change `from` and `to` in the code editor.

## Documentation

The working instructions are in [AGENTS.md](./AGENTS.md), and how to contribute is in [CONTRIBUTING.md](./CONTRIBUTING.md). The [architecture](./docs/architecture.md), the [document format](./docs/document-format.md) and the [design guide](./docs/design-guide.md) describe the current implementation.

## License

Flowbraid is licensed under the [Apache License, Version 2.0](./LICENSE).
