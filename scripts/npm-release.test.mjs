import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import test from 'node:test';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { manifestOf, root } from './distributions.mjs';
import { needsPublish, releasePlan, validateTag } from './npm-release.mjs';

const pkg = manifestOf('sdk');
const integrity = 'sha512-example';

test('release tag must match both packages and use a stable version', () => {
  validateTag(`v${pkg.version}`);
  for (const tag of [pkg.version, 'v0.0.0', `v${pkg.version}-rc.1`]) assert.throws(() => validateTag(tag));
});

test('publish only when the exact version returns HTTP 404', async () => {
  assert.equal(await needsPublish(pkg, integrity, (url) => {
    assert.equal(url, `https://registry.npmjs.org/@deckflow%2fdeckops-sdk/${pkg.version}`);
    return new Response(null, { status: 404 });
  }), true);
  for (const status of [401, 403, 429, 500]) {
    await assert.rejects(needsPublish(pkg, integrity, () => new Response(null, { status })), /Registry lookup/);
  }
  await assert.rejects(needsPublish(pkg, integrity, () => Promise.reject(new Error('offline'))), /offline/);
});

test('a retry skips identical bytes and stops on mismatched artifacts', async () => {
  const existing = () => Response.json({ name: pkg.name, version: pkg.version, dist: { integrity } });
  assert.equal(await needsPublish(pkg, integrity, existing), false);
  await assert.rejects(needsPublish(pkg, 'sha512-other', existing), /different bytes/);
});

test('publish SDK first and resume with the CLI after the new SDK name is registered', async (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'deckops-plan-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  fs.mkdirSync(path.join(dir, 'package'));
  const archive = (key, basename) => {
    const file = path.join(dir, `${basename}-${pkg.version}.tgz`);
    fs.writeFileSync(path.join(dir, 'package/package.json'), JSON.stringify(manifestOf(key)));
    execFileSync('tar', ['-czf', file, '-C', dir, 'package/package.json']);
    return file;
  };
  const sdk = archive('sdk', 'deckflow-deckops-sdk');
  const cli = archive('cli', 'deckops');
  const missing = () => new Response(null, { status: 404 });
  assert.deepEqual(await releasePlan(dir, missing), [sdk, cli]);
  const dist = { integrity: 'sha512-' + createHash('sha512').update(fs.readFileSync(sdk)).digest('base64') };
  const registered = (url) => url === `https://registry.npmjs.org/@deckflow%2fdeckops-sdk/${pkg.version}`
    ? Response.json({ name: pkg.name, version: pkg.version, dist }) : missing();
  assert.deepEqual(await releasePlan(dir, registered), [cli]);
});

test('CLI staging uses the root README and protects files it does not own', async (t) => {
  // Exercise the actual helper in a disposable checkout without touching either real package.
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'deckops-stage-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const cli = path.join(dir, 'packages/cli');
  fs.mkdirSync(cli, { recursive: true });
  fs.mkdirSync(path.join(dir, 'scripts'));
  const helper = path.join(dir, 'scripts/distributions.mjs');
  fs.copyFileSync(path.join(root, 'scripts/distributions.mjs'), helper);
  const { stage, unstage, DISTRIBUTIONS } = await import(pathToFileURL(helper).href);
  for (const entry of DISTRIBUTIONS.cli.staged) fs.cpSync(path.join(root, entry), path.join(dir, entry), { recursive: true });

  const readme = path.join(cli, 'README.md');
  fs.writeFileSync(readme, 'local notes');
  assert.throws(() => stage('cli'), /Refusing to overwrite/);
  unstage('cli');
  assert.equal(fs.readFileSync(readme, 'utf8'), 'local notes');
  fs.unlinkSync(readme);

  stage('cli');
  assert.deepEqual(fs.readFileSync(readme), fs.readFileSync(path.join(dir, 'README.md')));
  fs.writeFileSync(readme, 'changed during pack');
  assert.throws(() => unstage('cli'), /Preserving local changes/);
  assert.equal(fs.readFileSync(readme, 'utf8'), 'changed during pack');
  fs.copyFileSync(path.join(dir, 'README.md'), readme);
  unstage('cli');
  assert.deepEqual(fs.readdirSync(cli), []);
});
