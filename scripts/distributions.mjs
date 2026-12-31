import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

// The CLI shares the repository README. The SDK owns its package README.
export const root = path.resolve(import.meta.dirname, '..');

export const DISTRIBUTIONS = {
  cli: { name: 'deckops', directory: 'packages/cli', staged: ['README.md', 'LICENSE', 'THIRD_PARTY_NOTICES', 'CHANGELOG.md', 'skills'] },
  sdk: { name: '@deckflow/deckops-sdk', directory: 'packages/sdk', staged: ['LICENSE', 'THIRD_PARTY_NOTICES', 'CHANGELOG.md'] },
};

export const directoryOf = (key) => path.join(root, DISTRIBUTIONS[key].directory);
export const readJson = (file) => JSON.parse(fs.readFileSync(file, 'utf8'));
export const manifestOf = (key) => readJson(path.join(directoryOf(key), 'package.json'));

export const readmeOf = (key) => path.join(key === 'cli' ? root : directoryOf(key), 'README.md');
const receiptOf = (key) => path.join(directoryOf(key), '.deckops-staged.json');

// Only clean up files this pack created. A missing receipt means the caller owns
// everything in the package directory. Include nested entries so a new skill file
// or a local edit during packing stops cleanup before anything gets deleted.
function snapshot(key) {
  const files = {};
  const visit = (entry) => {
    const file = path.join(directoryOf(key), entry);
    const stat = fs.lstatSync(file);
    if (stat.isDirectory()) {
      files[entry] = 'directory';
      for (const name of fs.readdirSync(file).sort()) visit(path.join(entry, name));
    } else if (stat.isFile()) {
      files[entry] = createHash('sha256').update(fs.readFileSync(file)).digest('hex');
    } else {
      throw new Error(`Unexpected file type in staged files: ${file}`);
    }
  };
  for (const entry of DISTRIBUTIONS[key].staged) visit(entry);
  return JSON.stringify(files);
}

export function stage(key) {
  const { staged } = DISTRIBUTIONS[key];
  const destinations = [receiptOf(key), ...staged.map((entry) => path.join(directoryOf(key), entry))];
  for (const file of destinations) {
    if (fs.lstatSync(file, { throwIfNoEntry: false })) throw new Error(`Refusing to overwrite ${file}. Check the staged files before repacking.`);
  }
  for (const entry of staged) {
    fs.cpSync(path.join(root, entry), path.join(directoryOf(key), entry), { recursive: true, force: false, errorOnExist: true });
  }
  fs.writeFileSync(receiptOf(key), snapshot(key), { flag: 'wx' });
}

export function unstage(key) {
  const receipt = receiptOf(key);
  if (!fs.existsSync(receipt)) return;
  if (!fs.lstatSync(receipt).isFile() || fs.readFileSync(receipt, 'utf8') !== snapshot(key)) {
    throw new Error(`Staged files in ${directoryOf(key)} changed during packing. Preserving local changes.`);
  }
  for (const entry of DISTRIBUTIONS[key].staged) {
    fs.rmSync(path.join(directoryOf(key), entry), { recursive: true });
  }
  fs.unlinkSync(receipt);
}
