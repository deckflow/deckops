import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import { builtinModules } from 'node:module';
import path from 'node:path';
import { build } from 'esbuild';
import { DISTRIBUTIONS, directoryOf, manifestOf, readJson, readmeOf, root } from './distributions.mjs';

/**
 * The shape of the two published packages. `deckops` is a pure CLI: a `bin` and no library entry
 * of any kind. `@deckflow/deckops-sdk` is the library: the Node entry and `./browser`, and no `bin`. Both
 * are built from the same source and released at the same version, and neither depends on the
 * other. Each manifest declares exactly the packages its built files import.
 */
const workspace = readJson(path.join(root, 'package.json'));
const cli = manifestOf('cli');
const sdk = manifestOf('sdk');
const LIBRARY_FIELDS = ['exports', 'main', 'module', 'types', 'typings', 'browser', 'imports'];

assert.equal(workspace.private, true, 'The repository root is not a package: publish packages/cli and packages/sdk');
for (const key of Object.keys(DISTRIBUTIONS)) {
  const manifest = manifestOf(key);
  assert.equal(manifest.name, DISTRIBUTIONS[key].name);
  assert.equal(manifest.version, workspace.version, `${manifest.name} and the workspace version have drifted`);
  assert.equal(manifest.type, 'module');
  assert.equal(manifest.license, workspace.license);
  assert.deepEqual(manifest.engines, workspace.engines, `${manifest.name} engines differ from the workspace`);
  assert.equal(manifest.repository?.directory, DISTRIBUTIONS[key].directory);
  assert.ok(fs.statSync(readmeOf(key)).isFile(), `Missing README source for ${manifest.name}`);
  assert.equal(DISTRIBUTIONS[key].staged.includes('README.md'), key === 'cli');
  for (const entry of new Set(['dist', 'README.md', ...DISTRIBUTIONS[key].staged])) {
    assert.ok(manifest.files.includes(entry), `${manifest.name} files must include ${entry}`);
  }
  for (const script of ['preinstall', 'install', 'postinstall', 'prepare']) {
    assert.equal(manifest.scripts?.[script], undefined, `${manifest.name} must not run ${script} on install`);
  }
  assert.equal(manifest.devDependencies, undefined, `${manifest.name} is built at the root; it has no devDependencies`);
  assert.equal(manifest.peerDependencies, undefined);
}

// deckops: pure CLI.
assert.deepEqual(cli.bin, { deckops: 'dist/cli.js' }, 'deckops exposes one command');
for (const field of LIBRARY_FIELDS) assert.equal(cli[field], undefined, `deckops is a pure CLI: remove "${field}" (the library is @deckflow/deckops-sdk)`);

// @deckflow/deckops-sdk: the library.
assert.equal(sdk.bin, undefined, '@deckflow/deckops-sdk has no command; the CLI is the deckops package');
assert.deepEqual(Object.keys(sdk.exports), ['.', './browser', './package.json']);
assert.deepEqual(sdk.exports['.'], { types: './dist/index.d.ts', import: './dist/index.js' });
assert.deepEqual(sdk.exports['./browser'], { types: './dist/browser/index.d.ts', import: './dist/browser/index.js', default: './dist/browser/index.js' });
assert.equal(sdk.main, './dist/index.js'); assert.equal(sdk.types, './dist/index.d.ts');

// What was built is what each package ships, and nothing of the other one.
const built = (key) => {
  const dist = path.join(directoryOf(key), 'dist');
  assert.ok(fs.existsSync(dist), `check-distributions: ${DISTRIBUTIONS[key].directory}/dist is missing; run pnpm build first.`);
  return fs.readdirSync(dist, { recursive: true }).map((file) => file.split(path.sep).join('/')).sort();
};
const cliFiles = built('cli');
const sdkFiles = built('sdk');
assert.ok(cliFiles.includes('cli.js'));
assert.deepEqual(cliFiles.filter((file) => /\.d\.ts$|^index\.|^browser(?:\/|$)/.test(file)), [], 'deckops must not ship a library entry or declarations');
for (const file of ['index.js', 'index.d.ts', 'browser/index.js', 'browser/index.d.ts']) assert.ok(sdkFiles.includes(file), `@deckflow/deckops-sdk is missing dist/${file}`);
assert.deepEqual(sdkFiles.filter((file) => /^cli\./.test(file)), [], '@deckflow/deckops-sdk must not ship the CLI');
assert.match(fs.readFileSync(path.join(directoryOf('cli'), 'dist/cli.js'), 'utf8'), /^#!\/usr\/bin\/env node\n/);
assert.ok(fs.statSync(path.join(directoryOf('cli'), 'dist/cli.js')).mode & 0o111, 'dist/cli.js must be executable');

// Declared dependencies: exactly the bare imports of the built JavaScript, at the workspace's versions.
const builtins = new Set(builtinModules);
const packageOf = (specifier) => specifier.split('/').slice(0, specifier.startsWith('@') ? 2 : 1).join('/');
/** The packages a built file needs at run time, read by a real parser (esbuild), not a text search. */
const importsOf = async (key, files) => {
  const result = await build({
    entryPoints: files.filter((name) => name.endsWith('.js')).map((name) => path.join(directoryOf(key), 'dist', name)),
    bundle: true, packages: 'external', platform: 'node', format: 'esm', write: false, metafile: true, outdir: 'out', logLevel: 'silent',
  });
  const names = Object.values(result.metafile.outputs).flatMap((output) => output.imports)
    .filter((entry) => entry.external).map((entry) => entry.path)
    .filter((specifier) => !specifier.startsWith('node:') && !builtins.has(packageOf(specifier)))
    .map(packageOf);
  return [...new Set(names)].sort();
};
for (const [key, files] of [['cli', cliFiles], ['sdk', sdkFiles.filter((file) => !file.startsWith('browser/'))]]) {
  const manifest = manifestOf(key);
  const declared = { ...manifest.dependencies, ...manifest.optionalDependencies };
  assert.deepEqual(Object.keys(declared).sort(), await importsOf(key, files), `${manifest.name} dependencies differ from what its dist/ imports`);
  for (const section of ['dependencies', 'optionalDependencies']) {
    for (const [name, spec] of Object.entries(manifest[section] ?? {})) {
      assert.equal(spec, workspace[section]?.[name], `${manifest.name} ${section}.${name} differs from the workspace (${workspace[section]?.[name]})`);
    }
  }
  for (const name of Object.keys(declared)) assert.notEqual(name, DISTRIBUTIONS[key === 'cli' ? 'sdk' : 'cli'].name, 'The two distributions do not depend on each other');
}
// The browser entry is self-contained: a bundler or a <script type="module"> needs nothing else.
assert.deepEqual(await importsOf('sdk', ['browser/index.js']), [], '@deckflow/deckops-sdk/browser must not import a package at run time');

// Each package resolves by its own name, through its own manifest, the way a consumer resolves it.
const importFrom = (key, specifier) => {
  const code = `try { console.log(Object.keys(await import(${JSON.stringify(specifier)})).join(',')); } catch (error) { console.log('!' + error.code); }`;
  return execFileSync(process.execPath, ['--input-type=module', '-e', code], { cwd: directoryOf(key), encoding: 'utf8' }).trim();
};
const nodeEntry = importFrom('sdk', '@deckflow/deckops-sdk').split(',');
for (const name of ['createClient', 'probe', 'isDeckOpsError', 'DeckOpsError', 'resolveCredentials']) assert.ok(nodeEntry.includes(name), `@deckflow/deckops-sdk does not export ${name}`);
const browserEntry = importFrom('sdk', '@deckflow/deckops-sdk/browser').split(',');
assert.ok(browserEntry.includes('createClient') && !browserEntry.includes('probe') && !browserEntry.includes('resolveCredentials'));
assert.equal(importFrom('cli', 'deckops'), '!ERR_MODULE_NOT_FOUND', 'deckops must not be importable');

console.log(`Distributions: deckops@${cli.version} is a pure CLI (bin only), @deckflow/deckops-sdk@${sdk.version} is the library (., ./browser); dependencies match the built files.`);
