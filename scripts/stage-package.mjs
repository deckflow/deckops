import { DISTRIBUTIONS, stage, unstage } from './distributions.mjs';

/**
 * `node scripts/stage-package.mjs <cli|sdk> [--clean]`: the prepack / postpack step of each
 * distribution. Both receive the license, notices and changelog. Only the CLI receives
 * the root README and skills. --clean removes only the unchanged generated copies.
 */
const [key, flag] = process.argv.slice(2);
if (!Object.hasOwn(DISTRIBUTIONS, key ?? '') || (flag !== undefined && flag !== '--clean')) {
  console.error(`Usage: node scripts/stage-package.mjs <${Object.keys(DISTRIBUTIONS).join('|')}> [--clean]`);
  process.exit(2);
}
if (flag === '--clean') unstage(key); else stage(key);
console.log(`${DISTRIBUTIONS[key].name}: ${flag === '--clean' ? 'removed' : 'staged'} ${DISTRIBUTIONS[key].staged.join(', ')}`);
