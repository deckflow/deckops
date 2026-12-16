import { defineConfig, type Options } from 'tsup';

/**
 * One source tree, two distributions. The CLI is bundled whole into the `deckops` package, which
 * has a `bin` and no library entry; the Node entry goes to `@deckops/sdk`, whose browser entry is
 * built by tsup.browser.config.ts.
 */
const node: Options = {
  format: ['esm'],
  target: 'node22',
  sourcemap: true,
  clean: true,
  // The optional probe engine (with its WebAssembly) is loaded from node_modules at run time.
  external: ['@deckflow/deckprobe'],
};

export default defineConfig([
  { ...node, entry: { cli: 'src/cli.ts' }, outDir: 'packages/cli/dist', dts: false },
  { ...node, entry: { index: 'src/index.ts' }, outDir: 'packages/sdk/dist', dts: { entry: { index: 'src/index.ts' } } },
]);
