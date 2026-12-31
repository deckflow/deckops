# Contributing to DeckOps

Use Node.js 22.18 or later and pnpm 9.15.0. The private workspace builds both public packages from `src/`. The CLI builds into `packages/cli/dist/` and the TypeScript SDK builds into `packages/sdk/dist/`.

## Documentation

Edit the [root README](README.md) for GitHub and the npm CLI page. Keep links absolute so they work on both sites. The CLI prepack step copies this file into `packages/cli/` temporarily. The SDK has a separate [README](packages/sdk/README.md). Do not maintain a second CLI copy.

The packer refuses to overwrite existing files. If packing is interrupted, use `node scripts/stage-package.mjs cli --clean` or `node scripts/stage-package.mjs sdk --clean` to remove unchanged generated copies. Review any local edits before retrying.

## Build and test

```sh
pnpm install --frozen-lockfile
pnpm check
pnpm check:package
pnpm browser:smoke
```

- `pnpm check` verifies the skill, type checks both interfaces, builds the packages and checks exports, dependencies, architecture and the CLI contract. The HTTP tests use [a local fixture](tests/browser/fake-cloud.mjs).
- `pnpm check:package` verifies the CLI and SDK archives against their respective README sources and installs them in temporary projects. Each tarball is limited to 1 MiB. The CLI install without optional dependencies is limited to 12 MiB, with a 300 ms budget for the 95th percentile of cold starts. Both default installations must probe the local sample PDF.
- `pnpm browser:smoke` prints a localhost address for manual browser checks.
- `pnpm conformance` sends a file to a real backend. Only run it with an authorized `CONFORMANCE_PDF` sample, `DECKOPS_API_BASE` and protected `DECKOPS_TOKEN`.

## Architecture

Only `src/ops/probe.ts` may import the optional DeckProbe engine. Keep this module independent of cloud, authentication and configuration code. Use a declarative route table and keep Node-specific imports out of shared browser modules. The built distributions exclude worker threads and WebAssembly. See the [source guide](src/README.md) and [cloud transport notes](src/cloud/README.md).

The CLI exposes a command with no library entry. The SDK exposes Node.js and browser imports with no command. Their versions match. Keep dependencies consistent with the imports in each build.

## Releases

**5.1.0 is on hold.** Keep the SDK source-only and the CLI examples on the public 5.0.2 release. When publishing resumes, review both README files and the changelog before tagging. Restore the SDK npm link and registry installation instructions only after verifying public installs of both packages, the Node.js and browser imports, and the local probe.

Both packages share one version. Run `pnpm check` and `pnpm check:package` before tagging a release. Keep the skill’s `npm-cli-version` and fallback examples pinned to a verified public CLI while `tested-cli-version` follows the source tree. A matching `vMAJOR.MINOR.PATCH` tag starts [npm publishing](.github/workflows/npm-publish.yml). Both `@deckflow/deckops-sdk` and `deckops` must trust `deckflow/deckops` and the workflow filename `npm-publish.yml` for direct publishing via OIDC. The workflow publishes the tested SDK tarball first, followed by the CLI, then verifies both public installs. A retry skips a published version only if its bytes match the tested archive.

Use [Check public DeckOps packages](.github/workflows/registry-probe.yml) or run the following commands. For 5.0.2 the check covers the CLI only. New releases must pass both package checks. The test uses a local PDF without calling DeckOps Cloud.

```sh
node scripts/generate-fixtures.mjs
node scripts/check-registry-probe.mjs latest
```
