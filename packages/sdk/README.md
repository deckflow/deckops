# DeckOps TypeScript SDK

**Source only.** The source package `@deckflow/deckops-sdk` is at 5.1.0 (unreleased). It is unavailable on npm. For a ready-to-install command, use the [DeckOps CLI](https://github.com/deckflow/deckops#quick-start) at 5.0.2.

Use the DeckOps TypeScript SDK to render pages, extract JSON or images, and convert documents to Markdown in Node.js or a browser. The Node.js entry also checks local files with [DeckProbe](https://github.com/deckflow/deckprobe).

## Quick start

Use Node.js 22.18 or newer and pnpm 9.15.0. From a fresh checkout, `npm pack` runs the SDK build and creates a local archive.

```sh
git clone https://github.com/deckflow/deckops.git
cd deckops
pnpm install --frozen-lockfile
cd packages/sdk
npm pack
```

From your app directory, install the archive using its path on your machine. Keep optional dependencies enabled for local inspection.

```sh
npm install --include=optional /absolute/path/to/deckops/packages/sdk/deckflow-deckops-sdk-5.1.0.tgz
```

Save this example as `count.mjs` and run `node count.mjs report.pdf` with a readable PDF. A one-page file prints `1`. No network request, credentials or file writes are needed for this check.

```js
import { probe, isDeckOpsError } from '@deckflow/deckops-sdk';

try {
  const report = await probe(process.argv[2], { targets: ['page_count'] });
  const count = report.results['pdf.page_count'];
  if (count?.status !== 'resolved') throw new Error('Page count could not be resolved');
  console.log(count.value);
} catch (error) {
  if (!isDeckOpsError(error)) throw error;
  console.error(error.code, error.message, error.hint);
  process.exitCode = 1;
}
```

If the engine is missing (`unsupported`), reinstall with `--include=optional`. Check [error codes](#errors) for other failures.

**Cloud calls** send the document or URL to DeckOps Cloud and may consume credits. Confirm upload permission and workspace before calling `render`, `extract` or `convert`. Use `DECKOPS_API_KEY` only in a trusted server environment. Keep signed URLs private.

| Entry | Import | Runs in |
| --- | --- | --- |
| Node.js | `@deckflow/deckops-sdk` | Node.js 22.18 or newer; paths as inputs, the shared credential chain, local `probe` |
| Browser | `@deckflow/deckops-sdk/browser` | browsers and SSR; one self-contained ESM file, no probe, no `apiKey` |

Both SDK entries use ESM. For shell commands install the [CLI](https://github.com/deckflow/deckops#quick-start) separately. Installing with `--omit=optional` disables the Node.js probe engine.

## Node.js

```ts
import { createClient, probe, isDeckOpsError } from '@deckflow/deckops-sdk';

const report = await probe('report.pdf', { targets: ['page_count'] });  // local; no client, no network

const ops = createClient();                         // credentials resolve on the first cloud call
const markdown = await ops.convert('report.pdf');   // { content, images, format, pages, reusedParse, tasks, … }
const json = await ops.extract('report.pdf', { to: 'json' });          // one upload, reused parse
const frames = await ops.render('deck.pptx', { to: 'image', pages: [1, 2], imageFormat: 'webp' });
await frames.outputs[0].blob();                     // signed URL, no credentials needed
```

`createClient({ apiKey, token, spaceId, apiBase })` resolves the rest through the shared credential chain. The SDK returns results with signed URLs and writes nothing; the CLI writes files. Inputs are paths, `{ file, name }` or `{ url }`. Every call takes `signal`, `spaceId`, `timeout` (seconds for the whole call, default 300), `onProgress`, `useEventStream` and `pollInterval`; `convert` adds `anchors`, `splitPages`, `strict`, `imageRefs: 'url' | 'path'`, and extract and convert take the parse options. `ops.tasks.get / wait / download` and `ops.files.upload` are the low level; a task reports `status`, `credits`, `consumedMS`, `createdAt` and `completedAt` as the server billed it. Unknown options — including removed ones such as `preflight` or `out` — are a `usage_error`, never silently ignored.

Credentials live in `~/.deckflow/credentials` and are shared with the `deckops` CLI (`deckops auth login`). Each field resolves independently through options → environment → file: `apiKey` / `DECKOPS_API_KEY` / `DECKFLOW_API_KEY`, and likewise `token`, `spaceId` (`DECKOPS_SPACE_ID`) and `apiBase` (`DECKOPS_API_BASE`); `DECKFLOW_CONFIG_DIR` moves the directory. `resolveCredentials()` and `writeSharedCredentials()` read and write that file. Without any credential the cloud treats a call as a guest with a small daily quota (`quota_error`); a rejected credential is an `auth_error`, never a silent guest.

## Browser

```ts
import { createClient, isDeckOpsError } from '@deckflow/deckops-sdk/browser';

const ops = createClient({
  apiBase: '/api/deckops',             // an authenticated same-origin proxy (recommended)
  // or: apiBase: 'https://app.deckflow.com/v1', token: userAccessToken, spaceId,
  //     onUnauthorized: async () => refreshUserAccessToken(), authUuid,
});

const controller = new AbortController();
const markdown = await ops.convert(file, {   // File from <input type="file">
  signal: controller.signal,
  timeout: 300,                              // seconds for the whole call
  onProgress(event) {
    if (event.phase === 'task') console.log(event.type, event.id, event.status);
    else console.log(event.phase, event.progress);                  // upload | download, 0..1
  },
});
markdown.content;                            // image links are signed URLs (imageRefs: 'url')
const json = await ops.extract(file, { to: 'json' });               // the same File is not uploaded again
json.content; json.schemaVersion; json.assets;
```

Inputs are `File`, `{ file: Blob | Uint8Array | ArrayBuffer, name }` or `{ url }`; paths, unnamed Blobs and Node options are rejected before any request, and so is any option the client does not know (`usage_error` naming it). Results carry `content`, `format`, `pages`, `reusedParse`, `warnings`, `tasks` (`{ type, id }`) and `outputs`; `images` / `assets` are the matching outputs, and `RemoteFile.blob()` fetches one. Progress events belong to the call that made them: `upload` (0–1, at once 1 when the file is reused), `task` (on creation and each status change, `completed` before `download`) and `download`.

**Authentication.** Never put a server API key in browser code; the browser client has no `apiKey` option. Prefer a backend proxy that checks the user, tenant and `spaceId` on every operation. Connect directly only with a short-lived, user-scoped token. A 401 calls `onUnauthorized` once (concurrent 401s share the refresh, and a request sent before it simply retries with the new token); return a nonempty token for the same user and the request is retried once, in its own space. A failed refresh rejects with `auth_error` and never falls back to a guest; requests that create tasks are never retried. The device id is `authUuid` when given, otherwise localStorage `df_uuid` (created when missing), sent as `X-Auth-UUID`; any 1–100 visible ASCII characters will do, so an app's own UUID or nanoid is reused.

**Errors and cancellation.** Failures are `DeckOpsError` (`code`, `message`, `hint`, `taskId`, `details`); `isDeckOpsError(error, 'quota_error')` narrows them, and a quota error carries the server's message and keeps its body in `details` for a top-up dialog. A timeout carries the task id and `details.reason === 'timeout'`. Aborting rejects with the signal's own `reason` (an `AbortError` `DOMException` without one) and does not cancel a submitted cloud task; `ops.tasks.get(id, { spaceId })` reports it later.

**CORS for direct access.** Allow your origin on the API (including `GET /tools/capabilities` and `PUT /files/:id/status/uploaded`), the SSE stream, signed upload URLs and result downloads; allow the `X-Auth-Token`, `X-Auth-UUID`, `Content-Type` and `response-event-stream` headers; expose `ETag` for multipart uploads. Treat Markdown as untrusted input. The entry is framework-independent ESM without Workers or WebAssembly, sends no request and touches no storage when imported, is safe to import during SSR, and needs Fetch, Web Crypto, Blob/File and AbortController.

## Errors

Every failure is a `DeckOpsError` with one of these codes; `EXIT_CODES` maps each to the exit code the CLI uses.

| exit | `error.code` | meaning |
| --- | --- | --- |
| 2 | `usage_error` | bad or removed flag, or an option that cannot apply to this input |
| 3 | `unsupported` | an input, target or combination the route table does not have, or a server without it |
| 4 | `auth_error` | credential missing, rejected or expired |
| 5 | `input_error`, `asset_error`, `ir_*` | fixable by the caller — each carries a hint |
| 6 | `backend_error` | task failed or timed out, or the API was unreachable; carries the taskId when one exists |
| 7 | `not_implemented` | reserved verbs (`modify`, `export`) |
| 8 | `quota_error` | quota or package balance exhausted |

Error codes, result shapes and the shared credential file are public contracts; changing any of them is a breaking change recorded in `CHANGELOG.md`.

## Guides and migration

[CLI](https://github.com/deckflow/deckops#quick-start) · [TypeScript guide](https://developers.deckflow.com/sdk/deckops/typescript) · [SDK source](https://github.com/deckflow/deckops/tree/main/packages/sdk) · [Agent skills](https://github.com/deckflow/deckops/tree/main/skills) · [Changelog](https://github.com/deckflow/deckops/blob/main/CHANGELOG.md) · [Issues](https://github.com/deckflow/deckops/issues)

The old `@deckops/sdk` package was removed from npm. To migrate from 5.0.x, remove that direct dependency from `package.json` before installing the local archive above. Update imports and regenerate your lockfile. For shared builds, use a project-relative archive path that also exists in CI. The methods, credentials and CLI command are unchanged.

| Runtime | 5.0.x import | Local build import |
| --- | --- | --- |
| Node.js | `@deckops/sdk` | `@deckflow/deckops-sdk` |
| Browser | `@deckops/sdk/browser` | `@deckflow/deckops-sdk/browser` |

The 0.x series of `@deckops/sdk` belonged to the earlier DeckFlow tools SDK. For the former combined `@deckflow/deckops` package, see the [CLI migration guide](https://github.com/deckflow/deckops#migration).

## License

Copyright (c) 2026 DeckFlow. This SDK source uses the [MIT License](https://github.com/deckflow/deckops/blob/main/LICENSE). Earlier releases keep their original licenses.
Third-party components retain their own licenses and notices; see
[THIRD_PARTY_NOTICES](https://github.com/deckflow/deckops/blob/main/THIRD_PARTY_NOTICES). The optional `deckprobe` engine is a separate
package under its own license.
