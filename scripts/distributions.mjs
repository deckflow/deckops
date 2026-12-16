import fs from 'node:fs';
import path from 'node:path';

/**
 * The two npm distributions built from the one source tree in src/. Each package directory holds
 * only its manifest and README in git; dist/ is built into it, and the repository files in
 * `staged` are copied in for `npm pack` (scripts/stage-package.mjs) and removed afterwards.
 */
export const root = path.resolve(import.meta.dirname, '..');

export const DISTRIBUTIONS = {
  cli: { name: 'deckops', directory: 'packages/cli', staged: ['LICENSE', 'THIRD_PARTY_NOTICES', 'CHANGELOG.md', 'skills'] },
  sdk: { name: '@deckops/sdk', directory: 'packages/sdk', staged: ['LICENSE', 'THIRD_PARTY_NOTICES', 'CHANGELOG.md'] },
};

export const directoryOf = (key) => path.join(root, DISTRIBUTIONS[key].directory);
export const readJson = (file) => JSON.parse(fs.readFileSync(file, 'utf8'));
export const manifestOf = (key) => readJson(path.join(directoryOf(key), 'package.json'));

/** Copy the shared repository files into a package directory so `npm pack` can include them. */
export function stage(key) {
  unstage(key);
  for (const entry of DISTRIBUTIONS[key].staged) {
    fs.cpSync(path.join(root, entry), path.join(directoryOf(key), entry), { recursive: true });
  }
}

export function unstage(key) {
  for (const entry of DISTRIBUTIONS[key].staged) {
    fs.rmSync(path.join(directoryOf(key), entry), { recursive: true, force: true });
  }
}
