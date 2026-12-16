# Source layout

DeckOps is a client that moves bytes and never interprets documents. Five layers, each
depending only on the ones above it:

```
cloud/    transport: HTTP client, files upload, task create/wait/download/start, capabilities
ops/      the route table (verb × input family × target → task chain), parameter mapping,
          chain execution and result normalization
client/   isomorphic SDK: createClientWith(options, runtime) — render, convert, extract, tasks, files
node/     Node only: source reading, the cache index (sha256 → fileId, submission journal),
          result writing and image localization, the operations, the runtime and the Node SDK
cli/      commander assembly, option parsing, output rendering and exit codes
```

`ops/probe.ts` is the one local verb: it loads the optional `@deckflow/deckprobe` engine and
nothing from the cloud, credential or configuration layers.

`browser/index.ts` is the client bound to the browser runtime. `config/` and `auth/` hold the
shared credential chain and login flow the Node layer uses. `shared/` holds error translation
and limits, `errors/` the error and exit code contract; both are safe in every runtime.
`types.ts` holds the command-line flag and `--json` envelope contracts.

## Two distributions

This one tree builds two npm packages; the layers above are shared, the entries are not.

| Package | Directory | Entry | Ships |
| --- | --- | --- | --- |
| `deckops` | `packages/cli` | `cli.ts`, bundled whole | a `bin`; no `main`, `types` or `exports` |
| `@deckops/sdk` | `packages/sdk` | `index.ts` (Node) and `browser/index.ts` | `.` and `./browser`; no `bin` |

The CLI is the top layer of this tree and uses `node/` and `ops/` directly, well below the SDK's
public surface, so it is bundled from source rather than built on the published SDK: neither
package depends on the other, and they are released together at one version. The package
directories hold a manifest and a README; `dist/` is built into them, and LICENSE, the notices,
the changelog and (for the CLI) `skills/` are copied in only while a package is packed
(`scripts/stage-package.mjs`). The repository root is private. `pnpm check:distributions`
(`scripts/check-distributions.mjs`) enforces the shape of both packages and that each declares
exactly the dependencies its built files import.

## Rules

1. `cloud/` only knows HTTP and the task protocol — no filesystem, credential files or
   Markdown.
2. `client/` and `ops/` never import `node:*`; runtime differences arrive through
   `DeckRuntime` (`cloud/runtime.ts`), implemented by `node/runtime.ts` and `cloud/browser.ts`.
3. `node/` is the only layer that touches the filesystem; `cli/` is the only layer that
   touches the process (stdout, stderr, exit codes, argv).
4. DeckOps code never interprets document content: nothing parses PDF, OOXML, IWA or HTML,
   derives a view, or grades quality. Markdown and JSON pass through as the server sent them;
   the client only points image links and asset references at signed URLs or downloaded files.
5. The route table is data, not code. `ops/routes.ts` declares `{ verb, from, to, steps,
   options, requires?, caveat? }` rows whose steps name a mapping function in `ops/params.ts`;
   adding a conversion is adding a row.
6. Probe is local and free. `ops/probe.ts` delegates to the optional DeckProbe engine, is the
   only module that loads it, and reaches neither the cloud nor credentials or configuration;
   the browser entry never contains it. The CLI creates its cloud client lazily, so a probe run
   never resolves credentials.

`pnpm check:boundaries` (`scripts/check-boundaries.mjs`) enforces the mechanical part: no
parser dependencies (DeckProbe only as an optional dependency, imported only by
`ops/probe.ts`, which may not import `cloud/`, `auth/` or `config/`), a declarative
`ops/routes.ts`, no `local/`, `engine/`, `quality/`, `ir/` or `views/` trees, no `node:` imports
in `client/`, `cloud/`, `ops/`, `shared/` or `errors/`, no worker threads, no WebAssembly in
`dist/` and no probe engine in the browser entry.
