import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const skill = path.join(root, 'skills/deckops');
/** The skill drives the CLI, so it follows the `deckops` package: its version and its tarball. */
const pkg = JSON.parse(fs.readFileSync(path.join(root, 'packages/cli/package.json'), 'utf8'));
const expected = [
  'LICENSE',
  'NOTICE',
  'SKILL.md',
  'references/formats.md',
  'references/limits.md',
  'references/output.md',
  'references/probe.md',
  'references/recipes.md',
];

const catalog = path.join(root, 'skills/README.md');
const catalogText = fs.readFileSync(catalog, 'utf8');
const exportTask = 'deckops-convert-markdown';
const taskFile = fs.readFileSync(path.join(root, 'skills', exportTask, 'SKILL.md'), 'utf8');
if (
  !catalogText.includes(`](${exportTask}/SKILL.md)`) ||
  !taskFile.replaceAll('\r\n', '\n').startsWith(`---\nname: ${exportTask}\ndescription:`)
) {
  throw new Error('Check the Markdown task name, description and catalog link');
}
if (!catalogText.includes('](deckops/SKILL.md)') || !catalogText.includes('--skill deckops')) {
  throw new Error('The skill catalog needs a DeckOps entry and an install command.');
}
for (const file of [catalog, ...expected.filter((name) => name.endsWith('.md')).map((name) => path.join(skill, name))]) {
  for (const [, url] of fs.readFileSync(file, 'utf8').matchAll(/\]\(([^)]+)\)/g)) {
    const target = url.split('#')[0];
    if (target && !/^https?:/.test(target) && !fs.existsSync(path.resolve(path.dirname(file), target))) {
      throw new Error(`Missing resource in ${file}: ${target}`);
    }
  }
}

const found = filesUnder(skill);
if (JSON.stringify(found) !== JSON.stringify(expected)) {
  throw new Error(`DeckOps skill resources differ from the expected public surface:\n${found.join('\n')}`);
}

const manifest = fs.readFileSync(path.join(skill, 'SKILL.md'), 'utf8').replace(/\r\n/g, '\n');
if (!manifest.startsWith('---\n') || !manifest.includes('\n---\n')) throw new Error('SKILL.md has invalid frontmatter fences.');
const frontmatter = manifest.slice(4, manifest.indexOf('\n---\n'));
const keys = frontmatter.split('\n')
  .filter((line) => line && !/^\s/.test(line))
  .map((line) => line.split(':', 1)[0]);
const allowed = new Set(['name', 'description', 'license', 'compatibility', 'metadata', 'allowed-tools']);
for (const key of keys) if (!allowed.has(key)) throw new Error(`Unsupported SKILL.md frontmatter key: ${key}`);
for (const required of ['name', 'description']) if (!keys.includes(required)) throw new Error(`SKILL.md is missing ${required}.`);
if (!frontmatter.includes('name: deckops')) throw new Error('SKILL.md must declare name: deckops.');
if (!frontmatter.includes('deckops-skill-format: "1"')) throw new Error('SKILL.md lacks its install ownership marker.');
if (!frontmatter.includes(`tested-cli-version: "${pkg.version}"`)) throw new Error('Skill and CLI tested versions have drifted.');

const combined = expected.filter((file) => file.endsWith('.md')).map((file) => fs.readFileSync(path.join(skill, file), 'utf8')).join('\n');
for (const forbidden of ['/Volumes/workspace/', '/Users/fei/', 'TODO', 'PLACEHOLDER']) {
  if (combined.includes(forbidden)) throw new Error(`Skill resources contain a development-only value: ${forbidden}`);
}

// A checkout can be ahead of npm. Keep the fallback pinned to a verified public CLI.
const published = frontmatter.match(/^  npm-cli-version: "(\d+\.\d+\.\d+)"$/m)?.[1];
const examples = [...combined.matchAll(/npx -y deckops@([^\s`]+)/g)];
if (!published || !examples.length || examples.some((match) => match[1] !== published)) {
  throw new Error('Skill npx examples must match npm-cli-version.');
}
if (/@deckflow\/deckops|@deckops\/sdk/.test(combined)) throw new Error('The skill runs the deckops CLI; it must not name the former package or the SDK.');
if (!pkg.files?.includes('skills')) throw new Error('packages/cli/package.json files must include skills.');
const license = fs.readFileSync(path.join(skill, 'LICENSE'), 'utf8');
if (!frontmatter.includes('license: MIT') || !taskFile.includes('\nlicense: MIT\n') || !license.startsWith('MIT License\n') || license !== fs.readFileSync(path.join(root, 'LICENSE'), 'utf8')) {
  throw new Error('Both skills must declare MIT and the bundled license must match the root LICENSE.');
}

process.stdout.write(`DeckOps skill: ${found.length} files, ${Buffer.byteLength(combined)} Markdown bytes\n`);

function filesUnder(directory, prefix = '') {
  const result = [];
  for (const entry of fs.readdirSync(path.join(directory, prefix), { withFileTypes: true })) {
    if (entry.name.startsWith('.')) continue;
    const relative = prefix ? path.posix.join(prefix, entry.name) : entry.name;
    if (entry.isSymbolicLink()) throw new Error(`Skill resources cannot contain symlinks: ${relative}`);
    if (entry.isDirectory()) result.push(...filesUnder(directory, relative));
    else result.push(relative);
  }
  return result.sort();
}
