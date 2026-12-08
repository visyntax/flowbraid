# Flowbraid working instructions

## Scope

- Flowbraid is a web app that draws the flow between services, message channels and data stores as a graph.
- The repository is an npm workspace with two packages. `packages/core` is the core package `flowbraid`: the document types, schema, validation, editing, comparison, the JSON file format and the share-link encoding. `apps/web` is the web app `flowbraid-web`: the canvas, the editing screens, the pages and browser storage.
- Keep the document model separate from presentation. The document format follows `docs/document-format.md`, and its model and validation live in `packages/core`. Code that a server or a command-line tool would also need belongs in the core; UI, React, React Flow and browser-only code stay in the web app.
- The core runs in both modern browsers and Node.js and never imports the web app. The web app imports the core by its package name (`flowbraid`), never by a relative path into `packages/core`.
- Until there is a released version or document format to support, do not add legacy readers, migrations or compatibility aliases in advance.

## Complexity and exceptions

- Avoid over-engineering. Prefer the simple implementation that meets the current requirement, and do not add state, branches or abstractions for rare, low-impact exceptions.
- Judge an exception by its confirmed conditions, its impact on users and the maintenance cost a fix adds. Consider the complexity that accumulates even when each fix is small. Do not ignore a high-impact problem only because it is rare.
- The user decides whether to handle an exception. When you propose a fix, also offer the option of accepting the current behavior.

## Spec changes

- When a spec changes, the result must look as if it had been built for the current spec from the start. Do not leave "it used to be X, now it is Y" history in code, comments or documents.
- Remove the conditions, branches, parameters, state and names that the changed spec makes meaningless, together with sentences that deny or contrast the removed rule. Search for the old rule's names, numbers and concepts to find what is left.
- Change history belongs in Git.

## Writing

- Instructions, documents, code comments, issue and pull request bodies, and commit messages are complete final versions, written as if their content had been intended from the start. Do not mention earlier drafts or rejected alternatives, or why they were dropped.

## Shared and personal instructions

- Shared working instructions live in this file. `CLAUDE.md` points to this file and does not repeat its rules.
- Before working, read `.local/AGENTS.md` if it exists. It holds per-developer instructions that Git does not track. Do not ask for it to be created when it is missing.
- Personal instructions add personal environment settings and extra working rules to the shared ones. They cannot relax or replace the user's explicit instructions or the deletion-approval rule below.
- Do not move rules the whole team depends on into `.local/`. When a personal rule becomes useful to everyone, propose adding it to this file or to the relevant `docs/` document.

## Following instructions

- Applicable explicit instructions are requirements. Do not change a task's scope, inputs, outputs or document structure to avoid an approval, a user choice, a check or a threshold.
- Plans, summaries, assumptions or efficiency criteria you make during the work cannot relax explicit instructions. When they conflict, drop the derived judgment and follow the original instruction.
- When an instruction does not seem to fit the situation, or a better approach needs an exception, tell the user the reason and the alternative before acting, and wait for the answer. Do not deviate silently.

## Deletion approval

- Before deleting any file, directory, build output, cache, temporary file, Git data, or local or remote resource, state the exact target, the reason, what it contains and whether it can be recovered, and get separate explicit approval.
- Do not take a request to move, replace, reset or regenerate, an earlier broad instruction, approval of related work, or a tool permission as approval to delete. When the target or scope of an approval is unclear, do not delete, and keep the original.
- Personal instructions and project documents cannot relax or bypass this rule.

## Node.js and package management

- Use the Node.js and npm versions that the `engines` field of the root `package.json` allows.
- npm is the package manager. Keep the single root `package-lock.json` for all workspaces, and do not install dependencies with another package manager or create another lockfile.
- Declare each dependency in the workspace that uses it: the core's runtime dependency (zod) in `packages/core`, the tools that check the whole repository (Biome, TypeScript, Vitest and the Vite it runs on, `@types/node`) in the root, and everything else in `apps/web`. Keep Vite at the same version in the root and in `apps/web` so that npm installs one copy.
- Do not install or reinstall dependencies only to run a build, lint or type check. If the existing `node_modules` works, use the project's npm scripts first.
- If dependencies are missing or unusable, first find the cause and the install scope needed. The deletion-approval rule also applies to anything an install deletes.

## Development servers

- Stop the development and preview servers you started once the work is done, unless the user asked to keep them running.
- If you are unsure whether to stop one, check the process and its port. Do not stop a server the user started or other work uses.

## Documentation and UI

- Before working, read `docs/README.md` and the documents related to the area you change. Manage documents by the principles in `docs/README.md`.
- Documents explain the current implementation and instructions on their own, without depending on untracked files such as `.temp/` or `.local/`.
- Write developer documentation (`README.md`, `CONTRIBUTING.md`, this file and `docs/`) and code comments in English only. Korean belongs only to product content (the Korean UI text, the Korean guide and the Korean labels the model-facing spec lists) and to tests and their data.
- Add UI text to both the English and the Korean messages in `apps/web/app/i18n/resources.ts`. Types check that the two key sets match.
- The guide page (`/guide`, `/ko/guide`) explains the document format and the canvas to users. Its text lives in `apps/web/app/i18n/guide.ts` in English and Korean. When the document format, canvas behavior or legend changes, update it in the same change.
- When the document format or the ways of handing a document over change, update the model-facing format spec (`apps/web/public/flowbraid-format.md`) and `llms.txt` in the same change. Vitest checks their lists, endpoint table and examples against the core package, but statements such as whether a property is required, defaults and directions need a person's review in the same change.
- The public samples in `apps/web/app/samples/` exist in English only, and Korean pages show them in English.
- Route registration, language links and static-generation paths derive from `apps/web/app/routing/manifest.ts`. The default language is English (`/`), and Korean is `/ko`.
- Design follows `docs/design-guide.md`. The app and React Flow use the same CSS variable tokens.

## Verification

- Run `npm run check` after changes. Report only the checks you actually ran.

## Branches and GitHub

- Work on a branch and bring it into `main` through a pull request. Commit to `main` directly only when the user says so, and leave merging to the user.
- Name branches `<type>/issue-<number>`, or `<type>/<short-kebab-slug>` when there is no issue, in lowercase: `feat/issue-12`. The types are `feat` (features and UI improvements), `fix` (bug fixes), `refactor` (restructuring that keeps the behavior, including performance work), `docs` (documentation only) and `chore` (maintenance outside production code). Only branch names carry a type.
- The repository is public. Get the user's approval for each push and each change on GitHub: a pull request, an issue, a comment, a release or a setting. An approval covers that one action and not the next.
- Write issues, pull requests and comments in English. Keep each paragraph and list item on one line, so that the edit history shows only what changed.
- Write commands as the repository does (`npm run check`), without paths from your computer, and point only to what every reader can open.
- An issue describes the problem, the desired result and how to tell that it is done. Leave files, functions and steps open, unless the exact text, format or behavior is itself the requirement. When the requirement changes, update the body and give the reason in a comment.
- Start a pull request from the [template](.github/PULL_REQUEST_TEMPLATE.md), and title it like a commit subject. Describe the behavior after the change, the decisions a reviewer needs to know and the checks you actually ran, and update the description when later commits change the result.
- After a push to a pull request, check the CI result and report it.

## Commit messages

- Write the subject and the body in English. The subject is a concise imperative phrase that summarizes the change. Do not use Conventional Commit prefixes such as `feat:` or `fix:` unless the user explicitly asks for them.
- Do not end the subject with a period. When a compound subject needs a separator, follow the convention in the existing history.
- A small, self-evident change may have only a subject. For a large change or one that spans several files, add a blank line and a short `-` list of the important behavior, verification and documentation changes.
- Describe the behavior and the result after the change rather than listing the implementation steps in order. Record only the verification actually performed.
- Do not add trailers or generated-by lines, such as `Co-Authored-By` for an AI tool, to commits or pull requests, even when a tool adds them by default.
