import assert from 'node:assert/strict';
import test from 'node:test';
import { manifestOf } from './distributions.mjs';
import { needsPublish, validateTag } from './npm-release.mjs';

const pkg = manifestOf('sdk');
const integrity = 'sha512-example';

test('release tag must match both packages and use a stable version', () => {
  validateTag(`v${pkg.version}`);
  for (const tag of [pkg.version, 'v0.0.0', `v${pkg.version}-rc.1`]) assert.throws(() => validateTag(tag));
});

test('publish only when the exact version returns HTTP 404', async () => {
  assert.equal(await needsPublish(pkg, integrity, (url) => {
    assert.equal(url, `https://registry.npmjs.org/@deckops%2fsdk/${pkg.version}`);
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
