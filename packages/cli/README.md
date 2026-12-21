# deckops

Check document metadata locally from a shell. Use DeckOps Cloud to convert supported documents and URLs to Markdown, extract JSON and images, or render pages and slides.

## Quick start

Use Node.js 22.18 or newer. Give the CLI a readable PDF in place of `report.pdf`.

```sh
npm install -g deckops@^5.0.1
deckops --version
deckops --help
deckops formats --json
deckops probe report.pdf --targets page_count --json
```

The formats command prints the supported routes. The probe reads the file locally, writes a JSON report to stdout and needs no credentials or network access. Check `results["pdf.page_count"].status` for `resolved` and read its `value`. For a one-page PDF, expect `1`. A [one-page sample generator](https://github.com/deckflow/deckops/blob/main/scripts/generate-fixtures.mjs) is included in the repository.

If a supported PDF returns `unsupported` (exit 3) because the engine is missing, reinstall with `npm install -g --include=optional deckops@^5.0.1`. Version 5.0.0 referenced a retired optional dependency. Never use a cloud command as an automatic fallback.

## Cloud operations

**Render, extract and convert send the document or URL to DeckOps Cloud.** The shorthand `deckops FILE` also uploads the file. Get permission to upload and check the workspace before starting a job. Each job can use quota or credits. For programmatic access see [the TypeScript SDK](https://github.com/deckflow/deckops/tree/main/packages/sdk#quick-start).

## Log in

For authenticated cloud jobs, log in once and check the active account before uploading.

```bash
deckops auth login
deckops auth status
deckops config list     # every credential, and exactly where it came from
```

Credentials live in `~/.deckflow/credentials` and are shared with every DeckFlow CLI. Each field resolves independently through flags → environment → file: `--api-key` / `DECKOPS_API_KEY` / `DECKFLOW_API_KEY`, and likewise `--token`, `--space` (`DECKOPS_SPACE_ID`) and `--api-base` (`DECKOPS_API_BASE`). `DECKFLOW_CONFIG_DIR` moves the shared directory; `DECKOPS_CONFIG_DIR` moves the product defaults (`~/.deckflow/deckops/config.json`), whose only setting is `deckops config set timeout <seconds>`. Without any credential the cloud treats a call as a guest with a small daily quota (`quota_error`); a rejected credential is an `auth_error`, never a silent guest.

## Four verbs

| Verb | Produces | Inputs | Runs |
| --- | --- | --- | --- |
| `probe` | DeckProbe report (schema 2) | `.pdf` `.pptx` `.docx` `.xlsx` `.key` `.ppt` `.doc` `.pages` `.numbers` | local, free |
| `render --to image` | one image per page or slide | `.pptx` `.ppt` `.pdf` `.key` `.docx` `.html` `.md` (URL once the server offers it) | cloud |
| `render --to video` | a video | `.pptx` `.ppt` | cloud |
| `extract --to json` | the structured document | `.pdf` `.pptx` `.docx` `.key`, URL | cloud |
| `extract --to assets` | the document's images | `.pdf` `.pptx` `.docx` `.key`, URL | cloud |
| `convert --to markdown` | Markdown | `.pdf` `.pptx` `.docx` `.key`, URL | cloud |

`deckops formats [--json]` prints this matrix from the route table itself. A combination that is not in it fails with `unsupported` and names the nearest ones that are.

```bash
deckops probe report.pdf --targets page_count,title --level metadata
deckops render deck.pptx --to image --pages 1-3,7 --quality high --image-format webp -o frames/
deckops render deck.pptx --to video -o deck.mp4
deckops extract report.pdf --to json -o -          # JSON on stdout
deckops extract slides.key --to assets -o images/
deckops convert slides.pptx --split-pages -o slides.md
deckops convert https://example.com/article -o article.md
```

- **Probe** is DeckProbe in-process (native binary when its platform package is installed, WebAssembly otherwise). It needs no login and sends no request, and its report is printed unchanged — `deckops probe --json` and `deckprobe --pretty` print the same JSON. Probe is not a preflight: the other verbs never call it.
- **Render** maps `--quality low|medium|high`, `--width` and `--scale` to what each task accepts (PPTX renders at 1080/1920/2560 and says when it snapped). The cloud renders every page; `--pages` selects which ones are kept, before any per-frame WebP conversion. DOCX is laid out as PDF first.
- **Extract** `--to json` returns the server's structured document with its `schemaVersion`; asset references are relative paths. `--to assets` lists the images without another parse.
- **Convert** returns Markdown. `--anchors` (PDF) adds per-element provenance comments, `--split-pages` (PPTX/Keynote) one Markdown file per slide, `--strict` fails instead of warning when rendering degrades.
- **Parse options** for extract and convert: `--profile fast|balanced|quality`, `--password`, `--no-images` (PDF); `--stay-image-area-rate` (Keynote). An option that cannot apply to the input is a `usage_error` before anything is uploaded. A password-protected source is never reused by the server and never remembered on disk.
- **One upload.** Uploads are verified by the server before a task uses them. `~/.cache/deckops/index.json` (`DECKOPS_CACHE_DIR`) remembers `sha256 → fileId` for three days, so repeated runs on the same bytes upload nothing.
- **Interrupted runs continue.** If a task was created but its result never arrived (timeout, lost connection, a failed download), the next identical run waits for that task instead of submitting and paying again. If the request left but no task id came back, DeckOps refuses to guess; `--force` submits anew.

Common options: `-o/--output` (`-` for stdout where the verb allows it), `--from <ext>` (stdin), `--space <id>`, `--timeout <seconds>` (default 300: the whole run, uploads and downloads included), `--force`, `--api-key`, `--token`, `--api-base`, `--json`, `--quiet`. Sources larger than 256 MiB are refused before they are read. `modify` and `export` are reserved and exit with `not_implemented`.

## Files on disk

```
report.md            convert -o report.md        links  report.assets/…
report.assets/       that document's images, replaced as a whole on every run
report-001.md …      convert --split-pages (same report.assets/)
report.json          extract --to json -o report.json   (+ report.assets/)
report/assets/…      extract --to assets (default directory <stem>/)
deck/001.png …       render; a single output is <stem>.<ext>, -o x.png with many frames gives x-001.png …
```

Without `-o`, `convert SOURCE` writes `<stem>.md` and `extract SOURCE --to json` writes `<stem>.json` beside the source; the bare `deckops SOURCE` prints Markdown with signed image links. Every download is checked against the md5 the server reported. Each document owns its `<stem>.assets/`, so many documents can be written into one directory.

## Coding agents

Use the [DeckOps skill](https://github.com/deckflow/deckops/blob/main/skills/deckops/SKILL.md) to choose an operation, check the result and recover from interruptions. Preview the target directories before installing.

```bash
deckops install --skills                    # into agent directories found in the project
deckops install --skills --agent claude -g  # user-level
deckops install --skills --dry-run --json
```

Upgrades protect managed files that were edited after installation; `--force` replaces them.

To install the GitHub copy instead, run `npx skills add deckflow/deckops --skill deckops`.

## `--json` and errors

```jsonc
// deckops render deck.pptx --to image --json
{ "ok": true, "op": "render", "input": "deck.pptx", "to": "image",
  "tasks": [{ "type": "convertor.ppt2image", "id": "t_1" }],
  "outputs": [{ "file": "deck/001.png", "bytes": 1, "page": 1, "width": 1920, "height": 1080 }],
  "pages": 12, "warnings": [], "durationMs": 1 }
// deckops convert report.pdf -o - --json   (content only with -o -)
{ "ok": true, "op": "convert", "input": "report.pdf", "to": "markdown",
  "tasks": [{ "type": "document.convert", "id": "t_2" }], "outputs": [],
  "format": "pdf", "pages": 12, "reusedParse": false, "content": "# …", "warnings": [], "durationMs": 1 }
// deckops extract report.pdf --to json -o report.json --json
{ "ok": true, "op": "extract", "input": "report.pdf", "to": "json",
  "tasks": [{ "type": "document.extract", "id": "t_3" }],
  "outputs": [{ "file": "report.json", "bytes": 1 }, { "file": "report.assets/p1_i0000.png", "bytes": 1 }],
  "format": "pdf", "pages": 12, "reusedParse": true, "schemaVersion": "result.v3", "warnings": [], "durationMs": 1 }
// any failure
{ "ok": false, "op": "convert", "error": { "code": "quota_error", "message": "…", "hint": "…", "taskId": "…" } }
```

`deckops probe --json` prints the DeckProbe report itself, and the error envelope only on failure.

| exit | `error.code` | meaning |
| --- | --- | --- |
| 2 | `usage_error` | bad or removed flag, or an option that cannot apply to this input |
| 3 | `unsupported` | an input, target or combination the route table does not have, or a server without it |
| 4 | `auth_error` | credential missing, rejected or expired |
| 5 | `input_error`, `asset_error`, `ir_*` | fixable by the caller — each carries a hint |
| 6 | `backend_error` | task failed or timed out, or the API was unreachable; carries the taskId when one exists |
| 7 | `not_implemented` | reserved verbs (`modify`, `export`) |
| 8 | `quota_error` | quota or package balance exhausted |

The `--json` envelopes, error and exit codes, files on disk and the shared credential file are public contracts; changing any of them is a breaking change recorded in `CHANGELOG.md`.

## Guides and migration

[CLI](https://github.com/deckflow/deckops/tree/main/packages/cli#quick-start) · [TypeScript SDK](https://github.com/deckflow/deckops/tree/main/packages/sdk#quick-start) · [Agent skills](https://github.com/deckflow/deckops/tree/main/skills) · [Changelog](https://github.com/deckflow/deckops/blob/main/CHANGELOG.md) · [Issues](https://github.com/deckflow/deckops/issues)

Version 5 split the former combined package into the `deckops` command and the `@deckops/sdk` library. The old local `parse` command was removed in v4. Both `extract` and `convert` use the cloud.

Remove any older global installation that supplies the same command before installing the new CLI. The 0.x tools CLI continues as [decktools](https://www.npmjs.com/package/decktools).

## License

Copyright (c) 2026 DeckFlow. Licensed under the [Apache License 2.0](https://github.com/deckflow/deckops/blob/main/LICENSE) (`Apache-2.0`).
Third-party components retain their own licenses and notices; see
[THIRD_PARTY_NOTICES](https://github.com/deckflow/deckops/blob/main/THIRD_PARTY_NOTICES). The optional `deckprobe` engine is a separate
package under its own license.
