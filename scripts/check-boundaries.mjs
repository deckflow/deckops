import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

/**
 * The SDK moves bytes and never interprets documents. These gates keep document parsing,
 * local engines and Node-only code out of the layers that must stay portable.
 */
const root = path.resolve(import.meta.dirname, '..');
/** Built output of the two distributions: the `deckops` CLI and the `@deckflow/deckops-sdk` library. */
const DIST = ['packages/cli/dist', 'packages/sdk/dist'];
for (const directory of DIST) {
  if (!fs.existsSync(path.join(root, directory))) {
    console.error(`check-boundaries: ${directory}/ is missing; run pnpm build first.`);
    process.exit(1);
  }
}
const readManifest = (relative) => JSON.parse(fs.readFileSync(path.join(root, relative), 'utf8'));
/** The private workspace manifest and the two published ones; scripts/check-distributions.mjs checks their shape. */
const manifests = ['package.json', 'packages/cli/package.json', 'packages/sdk/package.json'].map((file) => ({ file, manifest: readManifest(file) }));
/**
 * Registry SDKs this code must never be built on. `@deckflow/deckops-sdk` is this repository's own
 * library: it is built from src/, so neither a manifest nor a source file may pull a published
 * copy of it (or of DeckTools) back in.
 */
const sdkPackages = /@(?:deckops|decktools)\/sdk|@deckflow\/(?:cloud-client|deckops-sdk|decktools-sdk)/;
const parsingPackages = /deckprobe|pdf-lite-parse|pdfjs|^parse5$|^saxes$|^canvas$|@napi-rs\/canvas/;
/** The local probe engine: optional, and loaded only by src/ops/probe.ts. */
const PROBE_ENGINE = 'deckprobe';

for (const { file, manifest } of manifests) {
  for (const section of ['dependencies', 'devDependencies', 'peerDependencies', 'optionalDependencies']) {
    for (const [name, spec] of Object.entries(manifest[section] ?? {})) {
      assert.ok(!['decktools', 'deckops'].includes(name), `${file}: nothing here depends on a CLI package`);
      assert.doesNotMatch(`${name} ${spec}`, sdkPackages, `Forbidden SDK dependency in ${file} ${section}: ${name}`);
      if (name === PROBE_ENGINE) assert.equal(section, 'optionalDependencies', `${file}: ${PROBE_ENGINE} must stay an optional dependency`);
      else assert.doesNotMatch(name, parsingPackages, `Document parsing dependency in ${file} ${section}: ${name}`);
      if (section !== 'devDependencies') assert.notEqual(name, 'fflate', `fflate is a runtime dependency in ${file} ${section}`);
      assert.doesNotMatch(spec, /^(?:file:|link:|workspace:)|deckflow\/(?:decktools|deckops)(?:\W|$)/,
        `${file}: builds must not depend on a sibling checkout, a workspace link or a tool repository`);
    }
  }
}
assert.doesNotMatch(fs.readFileSync(path.join(root, 'pnpm-lock.yaml'), 'utf8'), sdkPackages);

for (const directory of ['local', 'engine', 'quality', 'ir', 'views']) {
  assert.ok(!fs.existsSync(path.join(root, 'src', directory)), `src/${directory}/ must not exist: the client does not interpret documents`);
}

const importOf = (specifier) => new RegExp(`(?:from\\s*|import\\s*\\(\\s*|require\\s*\\(\\s*|import\\s+)['"]${specifier}`);
const sourceFiles = (directory) => fs.readdirSync(path.join(root, directory), { recursive: true })
  .filter((relative) => /\.(?:ts|js|mjs)$/.test(relative))
  .map((relative) => ({ name: `${directory}/${relative}`, content: fs.readFileSync(path.join(root, directory, relative), 'utf8') }));

for (const { name, content } of sourceFiles('src')) {
  assert.doesNotMatch(content, importOf('(?:node:)?worker_threads'), `${name} imports worker_threads`);
  if (/^src\/(?:client|cloud|shared|errors|ops)\//.test(name)) assert.doesNotMatch(content, importOf('node:'), `${name} imports a node: module`);
  if (name !== 'src/ops/probe.ts') assert.doesNotMatch(content, importOf(PROBE_ENGINE), `${name} imports ${PROBE_ENGINE}; only src/ops/probe.ts may`);
}

// Probe is local and free: its module cannot reach the cloud, credentials or configuration.
const probe = fs.readFileSync(path.join(root, 'src/ops/probe.ts'), 'utf8');
for (const layer of ['cloud', 'auth', 'config', 'client', 'node']) {
  assert.doesNotMatch(probe, importOf(`\\.\\.?/(?:\\.\\./)*${layer}/`), `src/ops/probe.ts imports ${layer}/`);
}

// The route table is data: rows of plain objects naming mapping functions, nothing that runs.
const routes = fs.readFileSync(path.join(root, 'src/ops/routes.ts'), 'utf8').replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '');
const routeImports = [...routes.matchAll(/^import\s+(type\s+)?.*?from\s+['"]([^'"]+)['"]/gm)];
for (const [, type, source] of routeImports) {
  assert.ok(source === './params.js' || (type && source === './types.js'), `src/ops/routes.ts may import only ./params.js and types: ${source}`);
}
for (const [label, pattern] of [
  ['functions', /=>|\bfunction\b/], ['classes', /\bclass\b/], ['control flow', /\b(?:if|for|while|switch|try)\s*[({]/],
  ['awaits', /\bawait\b/], ['constructors', /\bnew\s/], ['network or filesystem', /\b(?:fetch|require|process|globalThis)\b/],
]) assert.doesNotMatch(routes, pattern, `src/ops/routes.ts must be declarative; found ${label}`);
for (const { name, content } of [...sourceFiles('src'), ...DIST.flatMap(sourceFiles)]) {
  assert.doesNotMatch(content, importOf('(?:@(?:deckops|decktools)\\/sdk|@deckflow\\/(?:cloud-client|deckops-sdk|decktools-sdk))'), `Forbidden SDK import in ${name}`);
}
const wasm = DIST.flatMap((directory) => fs.readdirSync(path.join(root, directory), { recursive: true })
  .filter((relative) => relative.endsWith('.wasm')).map((relative) => `${directory}/${relative}`));
assert.deepEqual(wasm, [], 'dist/ must not ship WebAssembly');
assert.doesNotMatch(fs.readFileSync(path.join(root, 'packages/sdk/dist/browser/index.js'), 'utf8'), /deckprobe/, 'The browser entry must not carry the probe engine');

console.log('Boundaries: dependencies, source layers, worker/node imports, probe isolation, declarative routes and both dist/ trees passed.');
