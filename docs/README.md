# Documentation

These documents describe the current implementation and the working instructions. People and LLMs alike should be able to understand the structure and the constraints from the documents alone.

- [architecture.md](./architecture.md): how the app runs, languages, the core package, the presentation layer and verification
- [document-format.md](./document-format.md): the structure, properties and validation rules of the document format, and the principles for reading it
- [design-guide.md](./design-guide.md): design tokens, typography, graph presentation and accessibility
- [browser-checks.md](./browser-checks.md): what to check in a browser after a change, grouped by feature, and how
- [apps/web/public/flowbraid-format.md](../apps/web/public/flowbraid-format.md): a published document derived from document-format.md. It is the English specification for models that write documents, and the site serves it at `/flowbraid-format.md`. document-format.md holds the canonical rules; when the format changes, update both in the same change. Vitest checks its lists, endpoint table and examples against the core package, while its prose is kept in line by review. The same goes for `apps/web/public/llms.txt`, which models read first.

In the repository root, [README.md](../README.md) gives the overview, getting started and deployment, [CONTRIBUTING.md](../CONTRIBUTING.md) explains how to contribute, and [AGENTS.md](../AGENTS.md) holds the working instructions.

The documents do not ask readers to read notes outside the repository; they explain the reasons a reader needs in their own text.

## Principles

- Keep the detailed explanation of a rule in one document and link to it from the others. The shared working rules and the entry points to the documents live in the root `AGENTS.md`, and the design and usage of each area live in the related `docs/` document.
- Record approved requirements and adopted designs as the current standard. Do not write ideas under discussion or discarded experiments as if they were current rules.
- Write down the rules a change must keep and the reasons for them: the document format, behavior that users and other parts of the app rely on, accessibility requirements, design decisions and accepted limits. Leave out what the code and the tests already say (which file, function, prop or class does what, and what each test checks) and layout results measured in one window. Screen text lives in `apps/web/app/i18n/resources.ts`: name controls by their labels, and give the meaning of other text rather than quoting it.
- Give a value only when it is a design decision or a reader needs it to judge behavior, and call it by its token or size name when it has one. A value marked “currently” is the present choice: it may change as long as the goal stated with it still holds, and the document changes with it.
- When code and documents disagree, find the cause and keep code and documents consistent with the approved requirements. Do not change a specification to match an implementation error only because the code exists.
- When a shared behavior, structure or UI interaction rule changes, update the related documents in the same change. The text of the app's guide page (`/guide`) also describes the current implementation by the same standard.
- When you add a new documentation area, also check this document and the entry points in `AGENTS.md`.
