import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { DISTRIBUTIONS, readJson, root } from './distributions.mjs';

// A missing optional engine can leave npm install green. Exercise both published entry
// points in separate, clean directories so neither can borrow the other's dependencies.
const version = process.argv[2] ?? 'latest';
if (!/^(latest|\d+\.\d+\.\d+)$/.test(version)) throw new Error('Expected latest or an exact release version.');
// The former 5.0.2 SDK is no longer published. New releases must pass both checks.
let cliOnly = false;
const pdf = path.join(root, 'tests/generated/test.pdf');
const workspace = fs.mkdtempSync(path.join(os.tmpdir(), 'deckops-registry-'));
const sdkProbe = `
  import { probe } from '@deckflow/deckops-sdk';
  import { createClient } from '@deckflow/deckops-sdk/browser';
  if (typeof createClient !== 'function') throw new Error('Missing SDK browser export.');
  console.log(JSON.stringify(await probe(process.argv[1], { targets: ['page_count'] })));
`;

try {
  for (const [key, { name }] of Object.entries(DISTRIBUTIONS)) {
    if (cliOnly && key === 'sdk') {
      console.log('Checking the 5.0.2 CLI only. Its SDK was removed from npm.');
      continue;
    }
    const cwd = path.join(workspace, key);
    fs.mkdirSync(cwd);
    fs.writeFileSync(path.join(cwd, 'package.json'), '{"private":true}');
    try {
      execFileSync('npm', [
        'install', '--registry=https://registry.npmjs.org/', '--ignore-scripts',
        '--no-audit', '--no-fund', '--prefer-online', '--include=optional', `${name}@${version}`,
      ], { cwd, stdio: 'inherit' });
      const installed = readJson(path.join(cwd, 'node_modules', name, 'package.json'));
      assert.equal(installed.name, name);
      if (version !== 'latest') assert.equal(installed.version, version);
      if (key === 'cli') cliOnly = installed.version === '5.0.2';
      assert.equal(installed.license, cliOnly ? 'Apache-2.0' : 'MIT');
      const cli = path.join(cwd, 'node_modules/.bin/deckops');
      const output = key === 'cli'
        ? execFileSync(cli, ['probe', pdf, '--targets', 'page_count', '--json'], { cwd, encoding: 'utf8' })
        : execFileSync(process.execPath, ['--input-type=module', '-e', sdkProbe, pdf], { cwd, encoding: 'utf8' });
      const report = JSON.parse(output);
      assert.equal(report.schema_version, 2);
      assert.equal(report.status, 'ok');
      assert.equal(report.results['pdf.page_count']?.status, 'resolved');
      assert.equal(report.results['pdf.page_count']?.value, 1);
      console.log(`${name}@${installed.version} with DeckProbe ${report.tool_version} resolved one PDF page locally.`);
    } catch (error) {
      console.error(`${name}@${version} probe failed`, error.message, error.stdout?.toString() ?? '');
      process.exitCode = 1;
    }
  }
} finally {
  fs.rmSync(workspace, { recursive: true, force: true });
}
