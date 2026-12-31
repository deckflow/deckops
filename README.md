# DeckOps

Use the DeckOps CLI to check a document locally, convert it to Markdown, extract structured JSON or images, and render pages or slides. Supported inputs include PDF, PPTX, DOCX and Keynote. For web pages, use a supported URL with `extract` or `convert`.

| Task | Command | Result | Where it runs |
| --- | --- | --- | --- |
| Count pages or check encryption | `probe` | DeckProbe JSON report | Local |
| Read a document or prepare text for an agent | `convert` | Markdown and linked images | Cloud |
| Find tables, elements or embedded images | `extract` | Structured JSON or assets | Cloud |
| Review page layouts or export a presentation | `render` | Images or a PowerPoint video | Cloud |

For local work, use [DeckProbe](https://github.com/deckflow/deckprobe) to inspect a file, [DeckUse](https://github.com/deckflow/deckuse) to edit it, or [DeckRender](https://github.com/deckflow/deckrender) with `--engine local` to preview a supported format. Manage cloud workspaces and files with [DeckFlow](https://github.com/deckflow/deckflow).

**Data and cost**

Once installed, `probe` reads the local file and prints a report without a login, network request or charge. Cloud operations send the document or URL to DeckOps Cloud and can consume credits in the selected workspace. The shorthand `deckops FILE` also sends the file for conversion. Get permission before uploading. Use `deckops auth login` or set `DECKOPS_API_KEY` for authenticated calls. Guests have a limited quota.

## Quick start

The current npm CLI is `deckops@5.0.2`. This repository contains unreleased 5.1.0 source. The TypeScript SDK is [available from source only](https://github.com/deckflow/deckops/tree/main/packages/sdk#quick-start).

Use Node.js 22.18 or newer. Leave optional dependencies enabled for local probing.

```sh
npm install -g deckops --include=optional
deckops --version
deckops --help
deckops formats --json
```

The last command prints an array of supported operations without sending a document. Look for `"verb": "probe"` with `"runs": "local"`. To check an actual file, replace `report.pdf` with a readable PDF.

```sh
deckops probe report.pdf --targets page_count --json
```

Look for `schema_version: 2` and a `resolved` entry at `results["pdf.page_count"]`. Its `value` is the page count. To try a [generated sample](https://github.com/deckflow/deckops/blob/main/scripts/generate-fixtures.mjs), run these commands from a [checkout of this repository](https://github.com/deckflow/deckops). The generated PDF has exactly one page.

```sh
node scripts/generate-fixtures.mjs
deckops probe tests/generated/test.pdf --targets page_count --json
```

If `probe` returns `unsupported` (exit 3) for a supported PDF, check the installed version and optional dependencies. Upgrade from DeckOps 5.0.0 with `npm install -g deckops --include=optional`. A failed probe never justifies sending a file to the cloud.

## Packages and agent skills

| Entry | Installation | Guide |
| --- | --- | --- |
| [CLI](https://www.npmjs.com/package/deckops) | `npm install -g deckops --include=optional` | [Commands and formats](https://github.com/deckflow/deckops#commands-and-formats) |
| [TypeScript SDK](https://github.com/deckflow/deckops/tree/main/packages/sdk) | Build from source | [Node.js and browser examples](https://github.com/deckflow/deckops/tree/main/packages/sdk#quick-start) |
| [Agent skill](https://github.com/deckflow/deckops/blob/main/skills/deckops/SKILL.md) | `npx skills add deckflow/deckops --skill deckops` | [Tasks, checks and recovery](https://github.com/deckflow/deckops/tree/main/skills) |

The npm package installs the CLI. The SDK has separate Node.js and browser entry points. Only Node.js supports local `probe`. DeckOps has no public Python SDK or dedicated MCP endpoint. See the [MCP guide](https://developers.deckflow.com/mcp-guide) for available tools.

[DeckOps guide](https://developers.deckflow.com/deckops) · [CLI installation](https://developers.deckflow.com/cli/deckops/installation) · [TypeScript SDK guide](https://developers.deckflow.com/sdk/deckops/typescript)

[CLI errors](https://github.com/deckflow/deckops#json-output-and-errors) · [SDK errors](https://github.com/deckflow/deckops/tree/main/packages/sdk#errors) · [Changelog](https://github.com/deckflow/deckops/blob/main/CHANGELOG.md) · [Report an issue](https://github.com/deckflow/deckops/issues) · [Contributing](https://github.com/deckflow/deckops/blob/main/CONTRIBUTING.md)

## Cloud commands

Before sending content, confirm upload permission and the workspace. Use a fresh output directory to avoid replacing earlier files. For authenticated jobs, sign in once and check the account.

```sh
deckops auth login
deckops auth status
deckops config list
```

Choose the command that produces the output you need. Review `ok`, `outputs`, `tasks` and `warnings` before using a result.

```sh
deckops convert report.pdf -o work/report.md --json
deckops extract report.pdf --to json -o work/structure.json --json
deckops render deck.pptx --to image -o work/frames --json
```

### Credentials and settings

DeckFlow CLIs share `~/.deckflow/credentials`. The CLI reads each setting from flags, then environment variables, then the shared file. Use `deckops config list` to check where each setting came from. For example, `--api-key` takes precedence over `DECKOPS_API_KEY` and `DECKFLOW_API_KEY`. The same pattern applies to `--token`, `--space` (`DECKOPS_SPACE_ID`) and `--api-base` (`DECKOPS_API_BASE`).

Use `DECKFLOW_CONFIG_DIR` to change the shared directory. `DECKOPS_CONFIG_DIR` controls the directory for product defaults, normally `~/.deckflow/deckops/config.json`. Set the default timeout with `deckops config set timeout <seconds>`. Guests have a small daily quota. A rejected credential returns `auth_error` and stops the request.

## Commands and formats

| Verb | Produces | Inputs | Runs |
| --- | --- | --- | --- |
| `probe` | DeckProbe report (schema 2) | `.pdf` `.pptx` `.docx` `.xlsx` `.key` `.ppt` `.doc` `.pages` `.numbers` | local, free |
| `render --to image` | one image per page or slide | `.pptx` `.ppt` `.pdf` `.key` `.docx` `.html` `.md` (URL once the server offers it) | cloud |
| `render --to video` | a video | `.pptx` `.ppt` | cloud |
| `extract --to json` | the structured document | `.pdf` `.pptx` `.docx` `.key`, URL | cloud |
| `extract --to assets` | the document's images | `.pdf` `.pptx` `.docx` `.key`, URL | cloud |
| `convert --to markdown` | Markdown | `.pdf` `.pptx` `.docx` `.key`, URL | cloud |

`deckops formats [--json]` prints this matrix from the route table itself. An unsupported combination returns `unsupported` and suggests alternatives.

```bash
deckops probe report.pdf --targets page_count,title --level metadata
deckops render deck.pptx --to image --pages 1-3,7 --quality high --image-format webp -o frames/
deckops render deck.pptx --to video -o deck.mp4
deckops extract report.pdf --to json -o -          # JSON on stdout
deckops extract slides.key --to assets -o images/
deckops convert slides.pptx --split-pages -o slides.md
deckops convert https://example.com/article -o article.md
```

- **Probe** runs DeckProbe locally using its native platform package when available and WebAssembly otherwise. The CLI prints the original report. The other commands never call this operation automatically.
- **Render** maps `--quality low|medium|high`, `--width` and `--scale` to the available sizes. PowerPoint supports 1080, 1920 and 2560 pixels. The cloud renders all pages. The CLI applies `--pages` before any per-frame WebP conversion. DOCX is laid out as PDF first.
- **Extract** with `--to json` returns the structured document and its `schemaVersion`. Asset references use relative paths. Use `--to assets` to list the images.
- **Convert** returns Markdown. Use `--anchors` for element provenance in PDFs and `--split-pages` for separate Markdown files per slide in PPTX and Keynote. With `--strict`, degraded rendering raises an error.
- **Parsing** supports `--profile fast|balanced|quality`, `--password` and `--no-images` for PDF, and `--stay-image-area-rate` for Keynote. An incompatible option returns `usage_error` before upload. The server skips reuse for password-protected sources.
- **Upload reuse** relies on server verification. The local cache at `~/.cache/deckops/index.json` stores a file hash and file ID for three days. Set `DECKOPS_CACHE_DIR` to move the cache.
- **Interrupted runs** can resume. When a task was created but its result never arrived, repeating the same command waits for that task. If you received no task ID, verify its status before using `--force`, which submits a new job and can incur another charge.

Common options include `-o/--output` (`-` for stdout where the verb allows it), `--from <ext>` (stdin), `--space <id>`, `--timeout <seconds>` (default 300 for the whole run, including transfers), `--force`, `--api-key`, `--token`, `--api-base`, `--json`, `--quiet`. Sources larger than 256 MiB are refused before they are read. `modify` and `export` are reserved and exit with `not_implemented`.

## Files on disk

```
report.md            convert -o report.md        links  report.assets/…
report.assets/       that document's images, replaced as a whole on every run
report-001.md …      convert --split-pages (same report.assets/)
report.json          extract --to json -o report.json   (+ report.assets/)
report/assets/…      extract --to assets (default directory <stem>/)
deck/001.png …       render. A single output is <stem>.<ext>, -o x.png with many frames gives x-001.png …
```

Without `-o`, `convert SOURCE` writes `<stem>.md` and `extract SOURCE --to json` writes `<stem>.json` beside the source. The bare `deckops SOURCE` prints Markdown with signed image links. Every download is checked against the md5 the server reported. Each document owns its `<stem>.assets/`, so many documents can be written into one directory.

## Installing the bundled skill

Use the [DeckOps skill](https://github.com/deckflow/deckops/blob/main/skills/deckops/SKILL.md) to choose an operation, check the result and recover from interruptions. Preview the target directories before installing.

```bash
deckops install --skills --dry-run --json
deckops install --skills                    # project agent directories
deckops install --skills --agent claude -g  # user-level
```

Upgrades protect managed files that were edited after installation. `--force` replaces them.

To install the GitHub copy instead, run `npx skills add deckflow/deckops --skill deckops`.

## JSON output and errors

With `--json`, capture stdout, stderr and the exit status separately. Cloud commands return the following JSON structures. Each example represents one call.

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

Changes to JSON envelopes, error and exit codes, files on disk or the shared credential file are breaking changes. See the [changelog](https://github.com/deckflow/deckops/blob/main/CHANGELOG.md) for details.

## Migration

The CLI command remains `deckops`. The former `@deckops/sdk` package was removed from npm. The new `@deckflow/deckops-sdk` package has not been published. Follow the [SDK migration steps](https://github.com/deckflow/deckops/tree/main/packages/sdk#guides-and-migration) to use a local build.

Version 5 split the old `@deckflow/deckops` package into separate CLI and SDK packages. Version 4 removed local `parse`. Both `extract` and `convert` use the cloud.

Remove any older global installation that supplies the same command before installing the new CLI. Follow the [quick start](https://github.com/deckflow/deckops#quick-start) to verify the installation.

## Roadmap

`modify` and `export` are reserved commands. Both return `not_implemented` with exit code 7. See [commands and formats](https://github.com/deckflow/deckops#commands-and-formats) for supported operations. For editable Office documents, use [DeckUse](https://github.com/deckflow/deckuse#agent-quick-start).

## License

Copyright (c) 2026 DeckFlow. The CLI, SDK and skills in this repository use the [MIT License](https://github.com/deckflow/deckops/blob/main/LICENSE). The published CLI 5.0.2 retains [Apache-2.0](https://github.com/deckflow/deckops/blob/v5.0.2/LICENSE). Access to DeckOps Cloud is subject to separate service terms and may incur charges.

Earlier releases keep their original licenses. Releases 3.x through 5.0.x use Apache-2.0, 2.x uses AGPL-3.0-only and 1.x uses MIT. The optional `deckprobe` engine and other dependencies retain their own licenses. See [THIRD_PARTY_NOTICES](https://github.com/deckflow/deckops/blob/main/THIRD_PARTY_NOTICES).
