import { readdir, readFile } from "node:fs/promises";
import { dirname, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import ts from "typescript";
import { loadConfigFromFile, preprocessCSS, resolveConfig } from "vite";

const projectRoot = fileURLToPath(new URL("../", import.meta.url));
const webRoot = resolve(projectRoot, "apps/web");

/** Only direct default imports and literal key reads are supported; other uses fail explicitly. */
export function moduleReferences(file, code) {
  const source = ts.createSourceFile(file, code, ts.ScriptTarget.Latest, true);
  const imports = new Map();
  const references = [];
  const errors = [];
  function report(node, message) {
    const { line, character } = source.getLineAndCharacterOfPosition(node.getStart(source));
    errors.push(`${relative(projectRoot, file)}:${line + 1}:${character + 1}: ${message}`);
  }
  for (const statement of source.statements) {
    if (!ts.isImportDeclaration(statement) && !ts.isExportDeclaration(statement)) continue;
    const specifier = statement.moduleSpecifier;
    if (!specifier || !ts.isStringLiteral(specifier) || !specifier.text.includes(".module.css")) {
      continue;
    }
    const clause = ts.isImportDeclaration(statement) ? statement.importClause : undefined;
    if (
      !specifier.text.startsWith(".") ||
      !specifier.text.endsWith(".module.css") ||
      !clause?.name ||
      clause.namedBindings ||
      clause.isTypeOnly
    ) {
      report(statement, "Use a direct default import from a relative .module.css path.");
      continue;
    }
    imports.set(clause.name.text, {
      declaration: clause.name,
      file: resolve(dirname(file), specifier.text),
    });
  }
  function visit(node) {
    if (
      ts.isCallExpression(node) &&
      node.expression.kind === ts.SyntaxKind.ImportKeyword &&
      node.arguments.some(
        (argument) => ts.isStringLiteral(argument) && argument.text.includes(".module.css"),
      )
    )
      report(node, "Use a direct default import from a relative .module.css path.");
    if (ts.isIdentifier(node) && imports.has(node.text)) {
      // A member name is not a reference to the imported binding (object.styles or styles.styles).
      if (ts.isPropertyAccessExpression(node.parent) && node.parent.name === node) return;
      const imported = imports.get(node.text);
      if (node !== imported.declaration) {
        const parent = node.parent;
        let key;
        if (ts.isPropertyAccessExpression(parent) && parent.expression === node) {
          key = parent.name.text;
        } else if (
          ts.isElementAccessExpression(parent) &&
          parent.expression === node &&
          ts.isStringLiteral(parent.argumentExpression)
        ) {
          key = parent.argumentExpression.text;
        }
        if (key === undefined) {
          report(node, 'Use the CSS module import directly as styles.name or styles["name"].');
        } else {
          const { line, character } = source.getLineAndCharacterOfPosition(parent.getStart(source));
          references.push({
            module: imported.file,
            key,
            location: `${relative(projectRoot, file)}:${line + 1}:${character + 1}`,
          });
        }
      }
    }
    ts.forEachChild(node, visit);
  }
  visit(source);
  return { references, errors };
}

export function missingExports(references, modules) {
  return references
    .filter(({ key }) => !Object.hasOwn(modules, key))
    .map(
      ({ key, location, module }) =>
        `${location}: ${relative(projectRoot, module)} has no local export "${key}".`,
    );
}

async function sourceFiles(directory) {
  const files = [];
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const file = resolve(directory, entry.name);
    if (entry.isDirectory()) files.push(...(await sourceFiles(file)));
    else if (/\.tsx?$/.test(entry.name)) files.push(file);
  }
  return files.sort();
}

async function main() {
  const references = [];
  const errors = [];
  for (const file of await sourceFiles(resolve(webRoot, "app"))) {
    const result = moduleReferences(file, await readFile(file, "utf8"));
    references.push(...result.references);
    errors.push(...result.errors);
  }
  const loaded = await loadConfigFromFile(
    { command: "serve", mode: "development" },
    resolve(webRoot, "vite.config.ts"),
  );
  if (!loaded) throw new Error("Could not load the project's Vite configuration.");
  // Keep the project's CSS/resolve options. App plugin hooks are unnecessary for preprocessCSS
  // and React Router's config hook would start a route watcher in this one-shot command.
  const config = await resolveConfig(
    { ...loaded.config, root: webRoot, configFile: false, plugins: [] },
    "serve",
  );
  const moduleFiles = [...new Set(references.map((reference) => reference.module))];
  for (const file of moduleFiles) {
    const { modules } = await preprocessCSS(await readFile(file, "utf8"), file, config);
    if (!modules) throw new Error(`Vite returned no CSS Modules exports for ${file}.`);
    errors.push(
      ...missingExports(
        references.filter((reference) => reference.module === file),
        modules,
      ),
    );
  }
  if (errors.length) throw new Error(errors.join("\n"));
  console.log(
    `CSS Modules OK: ${references.length} static references in ${moduleFiles.length} modules.`,
  );
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
}
