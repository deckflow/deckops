# DeckOps

Document processing infrastructure for developers and AI agents: probe, render, extract and convert PDF, PPTX, DOCX, Keynote and web pages.

| Interface | Installation | Documentation |
| --- | --- | --- |
| CLI | `npx deckops` | [packages/cli](packages/cli/README.md) |
| TypeScript SDK | `npm install @deckops/sdk` | [packages/sdk](packages/sdk/README.md) |
| Agent Skills | `npx skills add deckflow/deckops` | [skills/deckops](skills/deckops/SKILL.md) |

A Python SDK and an MCP server are planned and not yet published.

**Which one.** Working in a shell, a script or a coding agent's terminal: the CLI. Calling DeckOps from Node.js or a web page: the SDK (`@deckops/sdk`, and `@deckops/sdk/browser` for frontends). Teaching a coding agent when and how to use the CLI: the skill. The `deckops` package is a command only and cannot be imported; the SDK has no command.

## Capabilities

DeckOps has four atomic capabilities. **Probe** runs locally and free with the open-source [DeckProbe](https://github.com/deckflow/deckprobe) engine and never uploads. **Render**, **Extract** and **Convert** run in DeckOps Cloud: the client uploads the source once, waits for the task and fetches the result. **Those three upload the document to DeckFlow's cloud.**

```bash
deckops probe deck.pptx                     # local metadata and detection report; no login, no network
deckops render deck.pptx --to image         # slide images  deck/001.png …
deckops extract report.pdf --to json        # the structured document  report.json + report.assets/
deckops convert report.pdf -o report.md     # Markdown + report.assets/
deckops report.pdf                          # Markdown on stdout (= convert -o -)
```

The cloud parses a document once and reuses that parse for 7 days: converting and then extracting the same file in the same space is one parse and one charge, from any machine.

| Verb | Produces | Runs |
| --- | --- | --- |
| `probe` | metadata and detection report (DeckProbe schema 2) | local, free, no login |
| `render` | one image per page or slide, or a video | cloud |
| `extract` | the structured document as JSON, or its images | cloud |
| `convert` | Markdown | cloud |

The same four verbs from code:

```ts
import { createClient, probe } from '@deckops/sdk';

const report = await probe('report.pdf', { targets: ['page_count'] });   // local; no client, no network
const ops = createClient();                                              // ~/.deckflow/credentials or DECKOPS_API_KEY
const markdown = await ops.convert('report.pdf');
```

Render, extract and convert need a DeckFlow login or API key (`deckops auth login`); without one the cloud treats a call as a guest with a small daily quota. Formats, options, output files, the `--json` envelopes and exit codes are in the [CLI README](packages/cli/README.md); the Node.js and browser APIs, authentication and CORS are in the [SDK README](packages/sdk/README.md).

## Packages

| Package | Directory | Contents |
| --- | --- | --- |
| [`deckops`](https://www.npmjs.com/package/deckops) | [`packages/cli`](packages/cli) | the `deckops` command; a `bin`, no `exports` |
| [`@deckops/sdk`](https://www.npmjs.com/package/@deckops/sdk) | [`packages/sdk`](packages/sdk) | the Node.js entry and `@deckops/sdk/browser`; no `bin` |

Both are released together at the same version, and neither depends on the other. Through 4.0.1 they were one package, `@deckflow/deckops`, which is no longer on npm; see [CHANGELOG.md](CHANGELOG.md) for the move.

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

The backend-code table in `src/shared/errors.ts` and `src/errors/codes.ts` are the cross-language contract other SDKs follow.

## License

Copyright (c) 2026 DeckFlow. DeckOps-owned code is licensed under the
[Apache License 2.0](LICENSE) (`Apache-2.0`) from 3.0.0 onward.

Versions published as `@deckflow/deckops` keep the license they were published under: 3.x and 4.x
under `Apache-2.0`, 2.x under `AGPL-3.0-only`, 1.x under MIT.
Third-party components retain their own licenses and notices; see
[THIRD_PARTY_NOTICES](THIRD_PARTY_NOTICES). The optional `@deckflow/deckprobe` engine is a separate
package under its own license.
