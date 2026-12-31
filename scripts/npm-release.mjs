import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { DISTRIBUTIONS, manifestOf, readJson, root } from './distributions.mjs';

export function validateTag(tag) {
  const workspace = readJson(path.join(root, 'package.json'));
  assert.equal(workspace.private, true, 'The workspace must stay private.');
  assert.match(tag, /^v\d+\.\d+\.\d+$/, 'Expected a stable vMAJOR.MINOR.PATCH tag.');
  assert.equal(tag, `v${workspace.version}`, 'Tag and workspace version differ.');
  for (const [key, { name, directory }] of Object.entries(DISTRIBUTIONS)) {
    const pkg = manifestOf(key);
    assert.equal(pkg.name, name);
    assert.equal(pkg.license, 'MIT');
    assert.equal(pkg.version, workspace.version);
    assert.equal(pkg.repository.directory, directory);
    assert.equal(pkg.repository.url, 'git+https://github.com/deckflow/deckops.git');
    assert.equal(pkg.publishConfig.registry, 'https://registry.npmjs.org/');
    assert.equal(pkg.publishConfig.access, 'public');
  }
}

// A retry may skip only an identical public artifact. Permission, network and server
// failures must never be mistaken for an unpublished version.
export async function needsPublish(pkg, integrity, request = fetch) {
  const { name, version } = pkg;
  const url = `https://registry.npmjs.org/${name.replace('/', '%2f')}/${version}`;
  const response = await request(url, { redirect: 'error', signal: AbortSignal.timeout(30000) });
  if (response.status === 404) return true;
  if (response.status !== 200) throw new Error(`Registry lookup for ${name}@${version} returned HTTP ${response.status}.`);
  const published = await response.json();
  assert.equal(published.name, name);
  assert.equal(published.version, version);
  assert.equal(published.dist?.integrity, integrity, `Published ${name}@${version} has different bytes. Stop and review the release.`);
  return false;
}

// Produce the complete plan before the workflow publishes anything.
export async function releasePlan(directory, request = fetch) {
  const plan = [];
  for (const key of ['sdk', 'cli']) {
    const pkg = manifestOf(key);
    const file = path.join(directory, `${pkg.name.replace(/^@/, '').replace('/', '-')}-${pkg.version}.tgz`);
    const packed = JSON.parse(execFileSync('tar', ['-xOzf', file, 'package/package.json'], { encoding: 'utf8' }));
    assert.deepEqual(packed, pkg, `Unexpected manifest in ${file}.`);
    const integrity = 'sha512-' + createHash('sha512').update(fs.readFileSync(file)).digest('base64');
    if (await needsPublish(pkg, integrity, request)) plan.push(file);
    else console.error(`Skipping identical published package ${pkg.name}@${pkg.version}.`);
  }
  return plan;
}

if (import.meta.main) {
  const [tag, directory] = process.argv.slice(2);
  validateTag(tag);
  const [major, minor] = execFileSync('npm', ['--version'], { encoding: 'utf8' }).trim().split('.').map(Number);
  assert.ok(major > 11 || (major === 11 && minor >= 10), 'Use npm 11.10 or newer.');
  if (directory) for (const file of await releasePlan(directory)) console.log(file);
}
