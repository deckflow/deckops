import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { DISTRIBUTIONS, directoryOf, manifestOf, readmeOf, root, stage, unstage } from './distributions.mjs';

/**
 * Release budget for the two tarballs, packed and installed the way a user gets them.
 *
 * `deckops`: tarball ≤ 1 MiB; `--omit=optional` production install ≤ 12 MiB with no native
 * binaries and no install scripts; `formats --json` cold start P95 ≤ 300 ms. The default install
 * adds the optional probe engine (WebAssembly plus one native platform package): its size is
 * recorded and `deckops probe` must work from it. The package is a command only: importing it fails.
 *
 * `@deckflow/deckops-sdk`: tarball ≤ 1 MiB; installs without the CLI's dependencies and without a command;
 * both entries import, and `probe` works in the default install.
 */
const MiB = 1024 * 1024;
const workspace = fs.mkdtempSync(path.join(os.tmpdir(), 'deckops-package-check-'));
const tarballs = [];
/** Stage the shared files, pack without lifecycle scripts (the caller has built), and unstage. */
const pack = (key) => {
  stage(key);
  try {
    const item = JSON.parse(execFileSync('npm', ['pack', '--json', '--ignore-scripts', '--pack-destination', workspace], { cwd: directoryOf(key), encoding: 'utf8' }))[0];
    if (!item?.filename) throw new Error('npm pack returned no tarball.');
    const archive = path.join(workspace, item.filename);
    tarballs.push(archive);
    const packedReadme = execFileSync('tar', ['-xOzf', archive, 'package/README.md']);
    if (!packedReadme.equals(fs.readFileSync(readmeOf(key)))) throw new Error(`${item.name} README differs from ${readmeOf(key)}.`);
    for (const entry of ['LICENSE', 'THIRD_PARTY_NOTICES']) {
      const packed = execFileSync('tar', ['-xOzf', archive, `package/${entry}`]);
      if (!packed.equals(fs.readFileSync(path.join(root, entry)))) throw new Error(`${item.name} changed ${entry} during packaging.`);
    }
    console.log(`${item.name} README matches ${path.relative(root, readmeOf(key))} byte for byte.`);
    if (item.version !== manifestOf(key).version) throw new Error(`Packed the wrong version of ${item.name}.`);
    if (item.name !== DISTRIBUTIONS[key].name) throw new Error(`Packed ${item.name}; expected ${DISTRIBUTIONS[key].name}.`);
    if (item.size > MiB) throw new Error(`${item.name} tarball is ${(item.size / MiB).toFixed(2)} MiB; limit is 1 MiB.`);
    const files = item.files.map((file) => file.path);
    if (files.includes('.deckops-staged.json')) throw new Error('Staging receipt must stay out of the package.');
    for (const expected of ['package.json', 'README.md', 'LICENSE', 'THIRD_PARTY_NOTICES', 'CHANGELOG.md']) {
      if (!files.includes(expected)) throw new Error(`${item.name} tarball is missing ${expected}.`);
    }
    return { ...item, files, tarball: tarballs.at(-1) };
  } finally {
    unstage(key);
  }
};
const importIn = (directory, code) => execFileSync(process.execPath, ['--input-type=module', '-e', code], { cwd: directory, encoding: 'utf8' }).trim();

try {
  const item = pack('cli');
  const tarball = item.tarball;
  const strays = item.files.filter((file) => /\.d\.ts$|^dist\/(?:index\.|browser\/)/.test(file));
  if (strays.length) throw new Error(`deckops is a pure CLI; its tarball carries library files:\n${strays.join('\n')}`);
  const install = (name, flags) => {
    const installDir = path.join(workspace, name); fs.mkdirSync(installDir);
    fs.writeFileSync(path.join(installDir, 'package.json'), '{"private":true}');
    execFileSync('npm', ['install', '--ignore-scripts', '--no-audit', '--no-fund', '--prefer-online', ...flags, tarball], { cwd: installDir, stdio: 'inherit' });
    const modules = path.join(installDir, 'node_modules');
    const installScripts = filesUnder(modules).filter((file) => file.endsWith('package.json')).flatMap((file) => {
      const scripts = JSON.parse(fs.readFileSync(file, 'utf8')).scripts ?? {};
      const names = ['preinstall', 'install', 'postinstall'].filter((script) => typeof scripts[script] === 'string');
      return names.map((script) => `${path.relative(installDir, file)}: ${script}`);
    });
    if (installScripts.length) throw new Error(`Production install declares install scripts:\n${installScripts.join('\n')}`);
    return { installDir, modules, bytes: sizeOf(modules), cli: path.join(modules, '.bin', 'deckops') };
  };

  const strict = install('strict', ['--omit=dev', '--omit=optional']);
  if (strict.bytes > 12 * MiB) throw new Error(`Production install without optional dependencies is ${(strict.bytes / MiB).toFixed(2)} MiB; limit is 12 MiB.`);
  const native = filesUnder(strict.modules).filter((file) => file.endsWith('.node'));
  if (native.length) throw new Error(`Production install contains native binaries:\n${native.join('\n')}`);
  const missing = spawnSync(strict.cli, ['probe', path.join(root, 'package.json'), '--json'], { encoding: 'utf8' });
  if (missing.status !== 3 || JSON.parse(missing.stdout).error?.code !== 'unsupported') {
    throw new Error(`Without optional dependencies, probe must fail as unsupported:\n${missing.stdout}${missing.stderr}`);
  }

  if (!JSON.parse(missing.stdout).error?.hint?.includes(`npm install deckprobe@${manifestOf('cli').optionalDependencies.deckprobe}`)) {
    throw new Error('Missing probe engine hint must point to the declared package and version.');
  }
  const full = install('default', ['--omit=dev']);
  execFileSync(full.cli, ['--help'], { encoding: 'utf8' });
  if (execFileSync(full.cli, ['--version'], { encoding: 'utf8' }).trim() !== item.version) {
    throw new Error('The installed CLI version differs from the tarball.');
  }
  const report = JSON.parse(execFileSync(full.cli, ['probe', path.join(root, 'tests/generated/test.pdf'), '--targets', 'page_count', '--json'], { encoding: 'utf8' }));
  if (report.schema_version !== 2 || report.status !== 'ok' || report.results['pdf.page_count']?.value !== 1) {
    throw new Error(`probe failed in the default install:\n${JSON.stringify(report)}`);
  }

  const imported = importIn(strict.installDir, `try { await import('deckops'); console.log('imported'); } catch (error) { console.log(error.code); }`);
  if (imported !== 'ERR_MODULE_NOT_FOUND') throw new Error(`deckops must not be importable from an install; got ${imported}.`);
  for (const name of [DISTRIBUTIONS.sdk.name, '@deckops/sdk']) {
    if (fs.existsSync(path.join(strict.modules, name))) throw new Error(`deckops must not install ${name}.`);
  }

  const cli = strict.cli;
  const skillsContainer = path.join(workspace, 'agent-skills');
  const skillReceipt = JSON.parse(execFileSync(cli, ['install', '--skills', '--dir', skillsContainer, '--json'], { encoding: 'utf8' }));
  const installedSkill = path.join(skillsContainer, 'deckops');
  if (!skillReceipt.ok || skillReceipt.op !== 'install' || !fs.existsSync(path.join(installedSkill, 'SKILL.md'))) {
    throw new Error('The production package could not install its DeckOps agent skill.');
  }
  for (const relative of ['LICENSE', 'NOTICE', 'references/formats.md', 'references/limits.md', 'references/output.md', 'references/probe.md', 'references/recipes.md']) {
    if (!fs.existsSync(path.join(installedSkill, relative))) throw new Error(`Installed skill is missing ${relative}.`);
  }
  const coldStarts = Array.from({ length: 20 }, () => {
    const started = performance.now(); execFileSync(cli, ['formats', '--json'], { encoding: 'utf8' }); return performance.now() - started;
  }).sort((a, b) => a - b);
  const p95 = coldStarts[Math.ceil(coldStarts.length * 0.95) - 1];
  if (p95 > 300) throw new Error(`formats cold-start P95 is ${p95.toFixed(0)} ms; limit is 300 ms.`);
  process.stdout.write(`deckops: tarball ${(item.size / 1024).toFixed(0)} KiB; production install ${(strict.bytes / MiB).toFixed(2)} MiB (--omit=optional), ` +
    `${(full.bytes / MiB).toFixed(2)} MiB with the probe engine; cold-start P95 ${p95.toFixed(0)} ms\n`);

  // @deckflow/deckops-sdk: the library, installed on its own.
  const sdk = pack('sdk');
  const sdkInstall = (name, flags) => {
    const installDir = path.join(workspace, name); fs.mkdirSync(installDir);
    fs.writeFileSync(path.join(installDir, 'package.json'), '{"private":true,"type":"module"}');
    execFileSync('npm', ['install', '--ignore-scripts', '--no-audit', '--no-fund', '--prefer-online', ...flags, sdk.tarball], { cwd: installDir, stdio: 'inherit' });
    return installDir;
  };
  const lean = sdkInstall('sdk-strict', ['--omit=dev', '--omit=optional']);
  const leanModules = path.join(lean, 'node_modules');
  if (fs.existsSync(path.join(leanModules, '.bin', 'deckops'))) throw new Error('@deckflow/deckops-sdk must not install a command.');
  for (const cliOnly of ['commander', 'chalk', 'open', 'deckops']) {
    if (fs.existsSync(path.join(leanModules, cliOnly))) throw new Error(`@deckflow/deckops-sdk installed the CLI dependency ${cliOnly}.`);
  }
  if (filesUnder(leanModules).some((file) => file.endsWith('.node'))) throw new Error('@deckflow/deckops-sdk production install contains native binaries.');
  const entries = JSON.parse(importIn(lean, `
    const node = await import('@deckflow/deckops-sdk');
    const browser = await import('@deckflow/deckops-sdk/browser');
    const { default: manifest } = await import('@deckflow/deckops-sdk/package.json', { with: { type: 'json' } });
    const unsupported = await node.probe(${JSON.stringify(path.join(root, 'tests/generated/test.pdf'))}).then(() => 'ok', (error) => error.code);
    console.log(JSON.stringify({ node: Object.keys(node), browser: Object.keys(browser), name: manifest.name, bin: manifest.bin ?? null, unsupported }));`));
  for (const name of ['createClient', 'probe', 'isDeckOpsError', 'DeckOpsError', 'resolveCredentials']) {
    if (!entries.node.includes(name)) throw new Error(`Installed @deckflow/deckops-sdk does not export ${name}.`);
  }
  if (!entries.browser.includes('createClient') || entries.browser.includes('probe')) throw new Error('Installed @deckflow/deckops-sdk/browser has the wrong exports.');
  if (entries.name !== '@deckflow/deckops-sdk' || entries.bin !== null) throw new Error('Installed @deckflow/deckops-sdk manifest is not the library manifest.');
  if (entries.unsupported !== 'unsupported') throw new Error(`Without optional dependencies, SDK probe must reject as unsupported; got ${entries.unsupported}.`);
  for (const declaration of ['dist/index.d.ts', 'dist/browser/index.d.ts']) {
    if (!fs.existsSync(path.join(leanModules, '@deckflow/deckops-sdk', declaration))) throw new Error(`Installed @deckflow/deckops-sdk is missing ${declaration}.`);
  }
  const sdkDefault = sdkInstall('sdk-default', ['--omit=dev']);
  const quickStart = fs.readFileSync(path.join(sdkDefault, 'node_modules/@deckflow/deckops-sdk/README.md'), 'utf8').split('```js\n')[1]?.split('```')[0];
  if (!quickStart) throw new Error('Missing SDK quick start.');
  fs.writeFileSync(path.join(sdkDefault, 'count.mjs'), quickStart);
  const count = execFileSync(process.execPath, ['count.mjs', path.join(root, 'tests/generated/test.pdf')], { cwd: sdkDefault, encoding: 'utf8' });
  if (count.trim() !== '1') throw new Error(`SDK quick start returned ${count}.`);
  const probed = JSON.parse(importIn(sdkDefault, `
    const { probe } = await import('@deckflow/deckops-sdk');
    console.log(JSON.stringify(await probe(${JSON.stringify(path.join(root, 'tests/generated/test.pdf'))}, { targets: ['page_count'] })));`));
  if (probed.status !== 'ok' || probed.results['pdf.page_count']?.value !== 1) throw new Error(`SDK probe failed in the default install:\n${JSON.stringify(probed)}`);
  process.stdout.write(`@deckflow/deckops-sdk: tarball ${(sdk.size / 1024).toFixed(0)} KiB; production install ${(sizeOf(leanModules) / MiB).toFixed(2)} MiB (--omit=optional); ` +
    'Node and browser entries import, probe works with the engine\n');
  // Release jobs must publish the same bytes that passed the isolated installation tests.
  if (process.env.DECKOPS_RELEASE_DIR) {
    fs.mkdirSync(process.env.DECKOPS_RELEASE_DIR, { recursive: true });
    for (const tarball of tarballs) {
      fs.copyFileSync(tarball, path.join(process.env.DECKOPS_RELEASE_DIR, path.basename(tarball)));
    }
  }
} finally {
  fs.rmSync(workspace, { recursive: true, force: true });
}

function sizeOf(target) { return filesUnder(target).reduce((sum, file) => sum + fs.statSync(file).size, 0); }
function filesUnder(target) {
  if (!fs.existsSync(target)) return [];
  const result = []; const visit = (current) => {
    for (const entry of fs.readdirSync(current, { withFileTypes: true })) {
      const file = path.join(current, entry.name);
      if (entry.isSymbolicLink()) continue;
      if (entry.isDirectory()) visit(file); else result.push(file);
    }
  }; visit(target); return result;
}
