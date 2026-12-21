# DeckOps

Use DeckOps to check a document locally, convert it to Markdown, extract structured JSON or images, and render pages or slides. Supported inputs include PDF, PPTX, DOCX and Keynote. For web pages, use a supported URL with `extract` or `convert`.

| Task | Command | Result | Where it runs |
| --- | --- | --- | --- |
| Count pages or check encryption | `probe` | DeckProbe JSON report | Local |
| Read a document or prepare text for an agent | `convert` | Markdown and linked images | Cloud |
| Find tables, elements or embedded images | `extract` | Structured JSON or assets | Cloud |
| Review page layouts or export a presentation | `render` | Images or a PowerPoint video | Cloud |

For standalone file inspection use [DeckProbe](https://github.com/deckflow/deckprobe). For local editing use [DeckUse](https://github.com/deckflow/deckuse), for local previews see [DeckRender](https://github.com/deckflow/deckrender), and for DeckBase files and workspaces use [DeckFlow](https://github.com/deckflow/deckflow).

**Data and cost.** Once installed, `probe` reads the local file and prints a report without a login, network request or charge. Cloud operations send the document or URL to DeckOps Cloud and can consume credits in the selected workspace. The shorthand `deckops FILE` also sends the file for conversion. Get permission before uploading. Use `deckops auth login` or set `DECKOPS_API_KEY` for authenticated calls. Guests have a limited quota.

## Quick start

Use Node.js 22.18 or newer. Leave optional dependencies enabled for local probing.

```sh
npm install -g deckops@^5.0.1
deckops --version
deckops --help
deckops formats --json
```

The last command prints an array of supported operations without sending a document. Look for `"verb": "probe"` with `"runs": "local"`. To check an actual file, replace `report.pdf` with a readable PDF.

```sh
deckops probe report.pdf --targets page_count --json
```

Look for `schema_version: 2` and a `resolved` entry at `results["pdf.page_count"]`. Its `value` is the page count. For a reproducible example, run these commands from a checkout of this repository. The generated PDF has exactly one page.

```sh
node scripts/generate-fixtures.mjs
deckops probe tests/generated/test.pdf --targets page_count --json
```

If `probe` returns `unsupported` (exit 3) for a supported PDF, check the installed version and optional dependencies. Upgrade from DeckOps 5.0.0 with `npm install -g --include=optional deckops@^5.0.1`. A failed probe never justifies sending a file to the cloud.

## Cloud commands

Choose the command for your task after confirming upload access and the workspace. Use a fresh output directory to avoid replacing earlier files. Review `ok`, `outputs`, `tasks` and `warnings` before using a result.

```sh
deckops convert report.pdf -o work/report.md --json
deckops extract report.pdf --to json -o work/structure.json --json
deckops render deck.pptx --to image -o work/frames --json
```

The old local `parse` command was removed in v4. `extract` and `convert` are cloud operations. For an interrupted job, check its task ID before resubmitting.

## Packages and agent skills

| Entry | Install | Guide |
| --- | --- | --- |
| [CLI](https://www.npmjs.com/package/deckops) | `npm install -g deckops@^5.0.1` | [Formats, files and exit codes](packages/cli/README.md) |
| [TypeScript SDK](https://www.npmjs.com/package/@deckops/sdk) | `npm install @deckops/sdk@^5.0.1` | [Node.js and browser examples](packages/sdk/README.md) |
| [Agent skill](skills/deckops/SKILL.md) | `npx skills add deckflow/deckops --skill deckops` | [Tasks, checks and recovery](skills/README.md) |

Import `@deckops/sdk` in Node.js and `@deckops/sdk/browser` in the browser. Only Node.js exposes local `probe`. This repository does not publish a Python SDK or an MCP endpoint.

[CLI errors](packages/cli/README.md#--json-and-errors) · [SDK errors](packages/sdk/README.md#errors) · [Changelog](CHANGELOG.md) · [Report an issue](https://github.com/deckflow/deckops/issues)

## Development

One source tree in `src/` builds both packages: `pnpm build` writes the CLI to `packages/cli/dist/` and the SDK to `packages/sdk/dist/`. The package directories hold only a manifest and a README; the repository root is private and is never published.

```bash
pnpm install --frozen-lockfile
pnpm check           # skill, typecheck (Node + browser), tests, build, browser export, boundaries, distributions, CLI contract
pnpm check:package   # both tarballs ≤ 1 MiB; deckops --omit=optional install ≤ 12 MiB, probe in the default install, cold start P95 ≤ 300 ms; @deckops/sdk installs and imports
pnpm browser:smoke   # open the printed localhost URL for real-browser checks

DECKOPS_API_BASE=… DECKOPS_TOKEN=… CONFORMANCE_PDF=sample.pdf pnpm conformance   # real backend, by hand
```

Tests run the SDK and the built CLI over real HTTP against a local wire-protocol fixture (`tests/browser/fake-cloud.mjs`); they verify the client contract, not cloud quality. `check:boundaries` keeps document interpretation out of the client: DeckProbe only as an optional dependency imported by `src/ops/probe.ts` alone (which may not reach the cloud, auth or config layers), a declarative route table, no `node:` imports in the isomorphic layers, no worker threads and no WebAssembly in either `dist/`. `check:distributions` keeps the two packages in shape: `deckops` with a `bin` and no library entry, `@deckops/sdk` with its two exports and no `bin`, one version, and dependencies that match what each built file imports. The layering rules are in [`src/README.md`](src/README.md); the transport's provenance is in [`src/cloud/README.md`](src/cloud/README.md).

## Releases

Both packages share one version. Run `pnpm check` and `pnpm check:package` before tagging a release. Keep the skill’s `npm-cli-version` and fallback examples pinned to a verified public CLI while `tested-cli-version` follows the source tree. A matching `vMAJOR.MINOR.PATCH` tag starts [npm publishing](.github/workflows/npm-publish.yml). Both npm packages must trust `deckflow/deckops` and the workflow filename `npm-publish.yml` for direct publishing via OIDC. The workflow publishes the tested SDK tarball first, followed by the CLI, then verifies both public installs.

To repeat the public check independently, use [Check public DeckOps packages](.github/workflows/registry-probe.yml) or run the following commands. Pass a version such as `5.0.1` instead of `latest` to check a specific release. The check uses temporary projects and the generated local PDF without calling DeckOps Cloud.

```sh
node scripts/generate-fixtures.mjs
node scripts/check-registry-probe.mjs latest
```

## License

Copyright (c) 2026 DeckFlow. DeckOps-owned code is licensed under the
[Apache License 2.0](LICENSE) (`Apache-2.0`) from 3.0.0 onward.

Versions published as `@deckflow/deckops` keep the license they were published under: 3.x and 4.x
under `Apache-2.0`, 2.x under `AGPL-3.0-only`, 1.x under MIT.
Third-party components retain their own licenses and notices; see
[THIRD_PARTY_NOTICES](THIRD_PARTY_NOTICES). The optional `deckprobe` engine is a separate
package under its own license.
