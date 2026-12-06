# Contributing to Flowbraid

Thank you for helping improve Flowbraid.

## Scope

Flowbraid is a web app that records the flow between services, message channels and data stores as a JSON document and draws it as a graph. The repository holds two packages:

- `packages/core` (`flowbraid`): the types, schema, validation, editing and comparison of the document format, the JSON file format and the share-link encoding. It runs in browsers and in Node.js, and it never imports the web app.
- `apps/web` (`flowbraid-web`): the canvas, the editing screens, the pages and browser storage. It imports the core by its package name.

There is no server and no account: documents stay in the user's browser. The [architecture](docs/architecture.md) explains how the parts fit together.

Before you start a substantial change, especially one to the document format, open an issue that explains the problem and the change you intend. Small, self-contained fixes may go straight to a focused pull request.

If you work with an AI coding agent, [AGENTS.md](AGENTS.md) holds the working instructions it should follow.

## Development setup

Flowbraid uses Node.js 24 and npm 11 or newer (`engines` in the root `package.json`). Use npm: the root `package-lock.json` is the only lockfile, for all workspaces.

```sh
npm ci
npm run dev
```

The development server runs at `http://127.0.0.1:5184`. After a build, `npm run preview` serves the build output at `http://127.0.0.1:4184`.

Declare a dependency in the workspace that uses it: the core's runtime dependency in `packages/core`, the tools that check the whole repository (Biome, TypeScript, Vitest and Vite, `@types/node`) in the root, and everything else in `apps/web`. Keep Vite at the same version in the root and in `apps/web`.

## Changes that go together

Some changes have to update several places in the same pull request.

- **Document format**: [docs/document-format.md](docs/document-format.md) holds the canonical rules. Change it together with the core package and its tests, the model-facing specification (`apps/web/public/flowbraid-format.md`) and `llms.txt`, and the guide page text (`apps/web/app/i18n/guide.ts`, in English and Korean). Vitest checks the specification's lists, endpoint table and examples against the core package; statements such as whether a property is required, defaults and directions need review.
- **Compatibility**: until there is a released version or document format to support, do not add legacy readers, migrations or compatibility aliases.
- **UI text**: add every string to both the English and the Korean messages in `apps/web/app/i18n/resources.ts`; types check that the two key sets match. When canvas behavior or the legend changes, update the guide too.
- **Design**: follow the [design guide](docs/design-guide.md). Colors are CSS variable tokens in `apps/web/app/app.css` that the guide's token table lists, and `npm run check:colors` checks that the two agree and that text and lines keep their contrast.
- **Pages**: register routes in `apps/web/app/routing/manifest.ts`; language links and static generation derive from it.
- **Documentation**: when a shared behavior, structure or UI interaction rule changes, update the related documents in the same change. Developer documentation and code comments are in English.

## Validation

Before you submit a pull request, run the complete local check if you can:

```sh
npm run check
```

It runs the type checks (React Router type generation, then TypeScript for the web app, the core and the root config files), Biome, the color token and contrast check, the CSS Modules reference check, the tests (Vitest for the core and the web app, then the Node tests of the check scripts), the production build and the checks of the prerendered HTML. CI (`.github/workflows/ci.yml`) runs `npm ci` and `npm run check` for every pull request and every push to `main`.

`npm run test:watch` runs Vitest in watch mode for both packages; add `-- --project flowbraid` or `-- --project flowbraid-web` to watch one. Layout, pointer and keyboard behavior also need a check in a browser: [browser checks](docs/browser-checks.md) lists what to look at.

## Issues, pull requests and commits

- Questions, ideas, opinions and bug reports are all welcome as issues, in any form. For a bug, the steps that reproduce it, what you expected and what happened instead help the most.
- English is preferred, but you may write in any language.
- Keep each change focused, and avoid unrelated formatting or churn in generated files.
- Add or update the tests that cover the change.
- In the pull request, describe the behavior after the change and the checks you ran. The [template](.github/PULL_REQUEST_TEMPLATE.md) shows what else helps a review.
- If you can, write commit subjects in English as concise imperative phrases, without Conventional Commit prefixes and without a final period.

## Contribution license

This project is licensed under the [Apache License, Version 2.0](LICENSE). Unless you explicitly state otherwise, any contribution intentionally submitted for inclusion in this project is submitted under that license, without additional terms or conditions.

By submitting a contribution, you represent that you are its copyright owner or are authorized by its copyright owner to submit it under this license. You also represent that you have obtained any approval required from an employer or other third-party rights holder. Disclose any known third-party license or other restriction associated with the contribution.
