import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { gzipSync } from 'node:zlib';
import { build } from 'esbuild';
import { directoryOf } from './distributions.mjs';

// Measured 39,239 bytes (minified + gzip) at 4.0.1 with render, extract and the route table
// (3.0.0 was 34,049), plus 10 %. axios stays in the bundle; the probe engine never does.
const GZIP_BUDGET = 43_163;

// Bundle the *public package export*, not an internal source path: resolved from inside
// packages/sdk, `@deckflow/deckops-sdk/browser` goes through that package's own `exports`. No aliases,
// externals, polyfills, Node types, or browser globals may hide a broken build.
const result = await build({
  stdin: {
    contents: 'export * from "@deckflow/deckops-sdk/browser";',
    resolveDir: directoryOf('sdk'),
    sourcefile: 'consumer.js',
  },
  bundle: true,
  platform: 'browser',
  // The published browser contract is native ESM.
  format: 'esm',
  write: false,
  metafile: true,
  minify: true,
});
for (const output of Object.values(result.metafile.outputs)) {
  assert.deepEqual(output.imports, [], 'Browser consumer must have no external runtime dependencies.');
}

const code = result.outputFiles[0].text;
const bundled = await import(`data:text/javascript;base64,${Buffer.from(code).toString('base64')}`);
assert.equal(typeof bundled.createClient, 'function');
assert.equal(typeof bundled.isDeckOpsError, 'function');
assert.equal(typeof bundled.DeckOpsError, 'function');
for (const name of ['resolveCredentials', 'probe', 'BrowserParsedDocument', 'openArtifact']) assert.equal(name in bundled, false, `${name} is not browser API`);
const client = bundled.createClient({ apiBase: 'https://api.example.test/v1' });
assert.deepEqual(Object.keys(client).sort(), ['convert', 'extract', 'files', 'render', 'tasks']);

const declaration = await fs.readFile(new URL('../packages/sdk/dist/browser/index.d.ts', import.meta.url), 'utf8');
assert.doesNotMatch(declaration, /(?:from\s*|import\s*\()['"](?:node:|@deckflow\/deckops-sdk|@deckops\/sdk)/);
assert.doesNotMatch(declaration, /\b(?:Buffer|NodeJS)\b/);
const gzipBytes = gzipSync(code).byteLength;
assert.ok(gzipBytes <= GZIP_BUDGET, `Browser bundle is ${gzipBytes} bytes gzip; budget is ${GZIP_BUDGET}.`);
console.log(`Browser export: ESM bundle/import OK, standalone types OK (${gzipBytes} bytes gzip, budget ${GZIP_BUDGET}).`);
