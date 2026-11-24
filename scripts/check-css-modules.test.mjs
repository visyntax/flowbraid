import assert from "node:assert/strict";
import { resolve } from "node:path";
import { test } from "node:test";
import { preprocessCSS, resolveConfig } from "vite";
import { missingExports, moduleReferences } from "./check-css-modules.mjs";

const file = resolve("apps/web/app/example.tsx");
const config = await resolveConfig({ configFile: false }, "serve");

test("keeps dot and bracket reads associated with each directly imported module", () => {
  const result = moduleReferences(
    file,
    `import styles from "./one.module.css";
import shared from "./two.module.css";
const html = <div className={styles.card + shared["is-current"]} />;`,
  );
  assert.deepEqual(result.errors, []);
  assert.deepEqual(
    result.references.map(({ module, key }) => [module, key]),
    [
      [resolve("apps/web/app/one.module.css"), "card"],
      [resolve("apps/web/app/two.module.css"), "is-current"],
    ],
  );
});

test("compares references with Vite exports, including composition and global exclusions", async () => {
  const { modules } = await preprocessCSS(
    ".base {} .card { composes: base; } :global(.external) {}",
    resolve("apps/web/app/example.module.css"),
    config,
  );
  const result = moduleReferences(
    file,
    `import styles from "./example.module.css";
styles.card; styles["base"]; styles.typo; styles.external;`,
  );
  assert.deepEqual(result.errors, []);
  assert.match(modules.card, /\S+ \S+/);
  assert.equal(missingExports(result.references.slice(0, 2), modules).length, 0);
  const errors = missingExports(result.references.slice(2), modules);
  assert.equal(errors.length, 2);
  assert.match(errors[0], /example\.tsx:2:\d+: .*has no local export "typo"/);
  assert.match(errors[1], /has no local export "external"/);
});

test("uses configured CSS Modules export names instead of selector spelling", async () => {
  const configured = await resolveConfig(
    { configFile: false, css: { modules: { localsConvention: "camelCaseOnly" } } },
    "serve",
  );
  const { modules } = await preprocessCSS(".my-card {}", resolve("example.module.css"), configured);
  const result = moduleReferences(
    file,
    'import styles from "./example.module.css"; styles.myCard; styles["my-card"];',
  );
  assert.equal(missingExports(result.references, modules).length, 1);
  assert.match(missingExports(result.references, modules)[0], /"my-card"/);
});

test("reports dynamic reads and aliases rather than silently skipping them", () => {
  for (const code of ["styles[key]", "const alias = styles", "const { card } = styles"]) {
    const result = moduleReferences(file, `import styles from "./example.module.css"; ${code};`);
    assert.equal(result.errors.length, 1);
    assert.match(result.errors[0], /Use the CSS module import directly/);
  }
});

test("reports unsupported CSS import and re-export forms", () => {
  for (const code of [
    'import { card } from "./example.module.css";',
    'import "./example.module.css";',
    'export { default } from "./example.module.css";',
    'import styles from "~/example.module.css";',
    'const styles = await import("./example.module.css");',
  ]) {
    assert.equal(moduleReferences(file, code).errors.length, 1);
  }
});
