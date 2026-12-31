# Changelog

## 5.1.0 — Unreleased

The npm CLI remains at 5.0.2. The old SDK has been removed from npm. The new SDK is [available from source only](https://github.com/deckflow/deckops/tree/main/packages/sdk#quick-start).

- The TypeScript SDK moves from `@deckops/sdk` 5.0.x to `@deckflow/deckops-sdk`. Change the dependency and imports, keeping the `/browser` suffix for web apps. The SDK methods and the `deckops` CLI command are unchanged.
- The CLI, SDK and skills now use MIT for DeckFlow-owned code. Earlier versions and third-party components keep their original licenses.
- Release checks validate both npm packages’ license files, third-party notices and README sources. The public installation check now also imports the browser entry.

## 5.0.2 — 2026-12-21

- Updated the shared CLI and repository README and the separate SDK guide with local probe examples, cloud upload requirements and result checks.
- Added the `deckops-convert-markdown` skill to verify Markdown output and linked assets, plus a task index and recovery instructions.
- Added release checks that install both packages and verify their page counts against the same local PDF.

## 5.0.1 — 2026-12-21

- Restored local probing in default installs of both `deckops` and `@deckops/sdk`.
  Version 5.0.0 requested the unavailable optional package `@deckflow/deckprobe@2.7.0`.
  npm could skip it silently, leaving `probe` to fail with `unsupported`. Both packages
  now use `deckprobe@2.9.0`. Upgrade the CLI or SDK and keep optional dependencies enabled.
- Fixed double-counted slides in PowerPoint decks with sections through the DeckProbe update.
- Updated the quick start and the agent skill to use the fixed CLI.

## 5.0.0 — 2026-12-16 — Two packages: `deckops` and `@deckops/sdk`

Breaking, in packaging only. `@deckflow/deckops`, which carried both the command line and the
SDK, is replaced by two packages built from the same source and released together at the same
version. `@deckflow/deckops` 1.x–4.x are no longer on npm.

| Package | Contents | Install |
| --- | --- | --- |
| `deckops` | the `deckops` command; a `bin`, no `exports` | `npx deckops`, `npm install -g deckops` |
| `@deckops/sdk` | the Node.js entry and `@deckops/sdk/browser`; no `bin` | Removed from npm |

The command line (verbs, flags, `--json` envelopes, exit codes, files on disk), the SDK API, the
error codes and the shared credential file are those of 4.0.1.

Moving from `@deckflow/deckops`:

- **Node.js.** `import … from '@deckflow/deckops'` becomes `import … from '@deckops/sdk'`.
- **Browser.** `import … from '@deckflow/deckops/browser'` becomes `import … from '@deckops/sdk/browser'`.
  A lockfile that resolves `@deckflow/deckops` no longer installs: change the dependency.
- **CLI.** `npx -y @deckflow/deckops` becomes `npx deckops`. A global install of
  `@deckflow/deckops` also provides a `deckops` command: run
  `npm uninstall -g @deckflow/deckops && npm install -g deckops`. The command reads the same
  `~/.deckflow/credentials`, `~/.deckflow/deckops/config.json` and `~/.cache/deckops`.
- `deckops` is a command only. It has no `main`, `types` or `exports`, and `import 'deckops'` fails
  with `ERR_MODULE_NOT_FOUND`; it does not depend on `@deckops/sdk` either. `@deckops/sdk` installs
  no command and none of the CLI's dependencies (`commander`, `chalk`, `open`).
- `@deckflow/deckprobe` stays an optional dependency of both packages.
- The Agent Skill runs `npx -y deckops@5.0.0` and also installs from the repository with
  `npx skills add deckflow/deckops`; `deckops install --skills` is unchanged.

`deckops` 0.x and `@deckops/sdk` 0.x were the DeckFlow tools CLI and SDK, which continue as
`decktools` and `@deckflow/decktools-sdk`. Historical CLI versions such as `deckops@0.7.4` pin a removed
`@deckops/sdk` version. Fresh installs of those versions may fail.

Repository: the root is a private workspace; `packages/cli` and `packages/sdk` hold the two
manifests and READMEs, and `pnpm build` writes each package's `dist/`. `check:distributions` holds
the two packages to their shape, one version, and dependencies that match what each built file
imports; `check:package` packs, installs and runs both tarballs.

## 4.0.1 — 2026-10-21 — Browser runtime fixes

Fixes from runtime checks of the 4.0.0 browser entry in platform-slide-editor.

- A call that shared another call's upload of the same `File` (or the same bytes) no longer inherits
  that call's end. When the other call was cancelled with its own reason, timed out or failed, this
  call now uploads the file itself instead of failing at once with the other call's error; it ends
  only by its own `signal` or timeout, also while it waits for the shared upload.
- Waiting for a task falls back to polling as soon as the event stream fails at the network layer
  (`TypeError: Failed to fetch` in browsers, `fetch failed` in Node), as it already did for a failure
  with an HTTP status. It used to reconnect every 5 seconds for up to 100 attempts and miss a task that
  had long finished.
- Token refresh: a 401 for a request that left before a shared refresh finished is retried once with
  the new token instead of calling `onUnauthorized` again. A refresh no longer moves the retried request
  to the client's default space: a call with its own `spaceId` keeps it (it used to create the task in
  the default space).
- A 402 rejects with the server's message (`API Error (402): Insufficient package balance`) instead of
  a generic checkout text; the body stays in `details`.
- `authUuid`, localStorage `df_uuid` and the Node device id accept any 1–100 visible ASCII characters,
  such as a nanoid, instead of only a UUID v4. A stored `df_uuid` that is not a UUID is reused instead
  of being replaced. An empty value, whitespace or non-ASCII is still a `usage_error`.
- The browser bundle measures 39,239 bytes minified + gzip; CI holds it to that plus 10 %.

Known limitations:

- axios registers a `message` listener on `window` when the browser entry is imported in a browser-like
  environment. The entry sends no request and reads no storage at import.
- `createClient()` reads, and when missing writes, localStorage `df_uuid` right after it is constructed,
  not at the first request.
- An upload sent as one signed PUT reports upload progress only at completion (`progress: 1`);
  multipart uploads report each part.

## 4.0.0 — 2026-10-20 — Probe, render, extract and convert

Breaking. DeckOps has four atomic capabilities and no parse verb or IR artifact: the cloud
parses a document once, keeps that parse for 7 days, and reuses it by file hash in the same
space without another charge. DeckOps 4 needs a DeckOps Cloud with document tasks
(`GET /tools/capabilities`); against an older server, convert and extract fail with
`unsupported` while render keeps working. There is no fallback to the 3.0 protocol.

| 3.x | 4.0 |
| --- | --- |
| `deckops doc.pdf` | unchanged (= `convert --to markdown -o -`) |
| `deckops convert doc.pdf -o doc.md` | unchanged (images in `doc.assets/`) |
| `deckops parse doc.pdf` | removed; for structured content `deckops extract doc.pdf --to json -o doc.json` |
| `deckops convert doc/` | removed (no artifacts; the cloud reuses the parse of the same file for 7 days) |
| `deckops doc.pdf --format ir` | `deckops extract doc.pdf --to json -o -` |
| `--report run.json` | removed; `--json` prints the envelope |
| `--mode source\|runtime` | removed; a URL is read as the rendered page |
| (new) | `deckops probe doc.pdf`, `deckops render deck.pptx --to image\|video`, `deckops extract doc.pdf --to assets` |
| SDK `parse()` / `openArtifact()` / `ParsedDocument` / `read()` | `createClient().convert()` / `.extract()` / `.render()`; `probe()` |
| browser `client.parse(file)` → `doc.ir()` → `doc.convert()` | `ops.convert(file)` and `ops.extract(file, { to: 'json' })`; one upload |
| browser `getTask(id)` / `resume(id, type)` | `ops.tasks.get(id)`; resuming is internal to the Node CLI |

- **probe** runs the optional `@deckflow/deckprobe@2.7.0` engine locally (native when its platform
  package is installed, WebAssembly otherwise). It needs no credentials, sends no request and spends
  no quota; its schema-2 report is printed unchanged. With `--omit=optional` it reports `unsupported`.
- **render** turns PPTX/PPT, PDF, Keynote, DOCX (through PDF), HTML and Markdown into images, and
  PPTX/PPT into video, with `--pages`, `--quality`, `--image-format png|jpg|webp`, `--width` and
  `--scale`. Frames are written as `<stem>/001.png …`.
- **extract** `--to json` writes the server's structured document with its `schemaVersion`, and its
  images to `<stem>.assets/`; `--to assets` writes only the images.
- **convert** writes Markdown with images in `<stem>.assets/` (each document owns its directory, so
  many can share an output directory; `--split-pages` pages share it). `--keep-remote-images` keeps the
  signed links.
- One route table (`src/ops/routes.ts`, data only) maps verb × input × target to cloud tasks;
  `deckops formats` prints it. A missing combination fails with `unsupported` and names the nearest
  ones that exist.
- `--json` envelopes are the same for every verb: `tasks[]` replaces `taskId`/`parseTaskId`, and
  document verbs add `format`, `pages`, `reusedParse` and `schemaVersion`. Error envelopes and exit
  codes are unchanged; `insufficientPackage` is now `quota_error`.
- `--timeout` (default 300) bounds the whole run, uploads and downloads included; a timeout names the
  task it waited for.
- Uploads are verified by the server before a task uses them. `~/.cache/deckops/index.json` keeps only
  `sha256 → fileId` (three days; never for password-protected sources) and the submission journal: an
  interrupted run continues its task on the next identical run instead of paying again. There is no
  artifact directory, `manifest.json`, `ir.json` or view cache any more.
- SDK: `createClient()` returns `{ render, convert, extract, tasks, files }` plus `probe` in Node.
  Results carry `content` (Markdown text, or the parsed JSON document), `format`, `pages`,
  `reusedParse`, `warnings`, `tasks[]`, `outputs` of signed `RemoteFile`s (`blob()`), and `images` /
  `assets`. `tasks.get()` adds the server's `credits`, `consumedMS`, `createdAt` and `completedAt`.
  `DeckOpsError` gains `details`; `isDeckOpsError(error, code?)` is exported.
- Browser: `createClient({ apiBase, token, spaceId, onUnauthorized, authUuid })`; one call timeout in
  seconds (default 300); `signal` rejects with its own reason; Markdown image links are signed URLs by
  default (`imageRefs: 'path'` keeps the relative paths); the same `File` is uploaded once per client;
  progress phases are `upload` / `task` / `download`. Unknown options such as `preflight` are a
  `usage_error`. The bundle measures 39,079 bytes minified + gzip with the route table, render and
  extract (3.0.0: 34,049); CI holds it to that plus 10 %.
- Package: `@deckflow/deckprobe` is an optional dependency, kept out of `dist/` and out of the browser
  entry. The `--omit=optional` install keeps the 3.0 budget (12 MiB, no native binaries).

## 3.0.0 — 2026-10-19 — Cloud-only SDK and CLI

Breaking. DeckOps is now a thin client for DeckOps Cloud: the server parses, owns the IR and renders
Markdown; the client uploads, waits, stores the server's answer and downloads images.

- Removed the local engine, `--engine`, upload authorization and local limits. All parsing and Markdown
  come from DeckOps Cloud and need credentials (`deckops auth login` or an API key).
- Removed DeckProbe preflight and `inspection` (`--preflight`, `probe.json`, `inspectionReport()`).
- `ir.json` is the server's parse response verbatim, and `irSchemaVersion` is whatever the server
  reports. Removed `deckir.v1` (and `schemas/deckir.v1.schema.json`), the client-side quality report and
  routing decisions (`engine`, `quality`, `assessment`, `decision`).
- Artifacts use manifest v3 (`parse.expiresAt`, `views.markdown.schemaVersion`); `upgrade.json` is now
  `submission.json`. Artifacts from 2.x are refused with `input_error`: parse the source again with
  `--force`.
- `read` returns `deckops.read.v2`; `--report` writes `deckops.run.v2`.
- `--timeout` (SDK `timeout`, fractional seconds allowed) bounds each parse or convert stage, image
  downloads included, and the SDK `signal` stops downloads too. Sources over 256 MiB are refused with
  `input_error` before they are read.
- Removed the `capabilities` and `config migrate` commands; product configuration keeps only `timeout`.
  Removed options (`--engine`, `--allow-upload`, `--fail-on-degraded`, `--preflight`, `--page-furniture`,
  `--overlaid-text`, `--tracked-changes`, `--max-*`, `--worker-heap-mb`) and the `DECKOPS_ENGINE`,
  `DECKOPS_ALLOW_UPLOAD` and `DECKOPS_FAIL_ON_DEGRADED` variables now fail as unknown (`usage_error`). The
  Node SDK rejects unknown options the same way instead of ignoring them.
- The browser entry drops `preflight`, `inspection`, `inspectionReport()` and the `preflight` progress
  phase. Node and browser share one SDK core. The browser bundle measures 34,049 bytes minified +
  gzip and no longer loads a Worker or WebAssembly; CI holds it to that plus 10 %.
- Dependencies `@deckflow/deckprobe`, `@deckflow/pdf-lite-parse`, `parse5`, `saxes` and `fflate` are gone.
- DeckOps-owned code is licensed under Apache-2.0 instead of AGPL-3.0-only. Published 2.x releases keep
  the license they shipped with.

## 2.6.1 — 2026-09-24 — Empty task status grace

- Keep waiting while the task status comes back empty for up to 30 seconds (`emptyStatusGrace`),
  instead of giving up after three empty answers. A task on the test backend answered empty for its
  first few seconds, and 2.5.1–2.6.0 failed that healthy parse after about five seconds; rerunning
  resumed it without a new charge. A task this identity cannot see still fails within half a minute.

## 2.6.0 — 2026-09-24 — PPTX paragraphs, speaker notes, embedded objects and charts

- Keep the paragraphs of a text box apart. Both PPTX engines now record paragraph ranges for every
  multi-paragraph text box (`extensions.paragraphs`), and Markdown gives each paragraph its own block;
  a line break inside a paragraph stays a line break. They used to be joined by single newlines, so
  every Markdown viewer merged them (`Client process: … Server process: …` on one line): 310 text boxes
  on the example lecture deck, 184 on a Chinese business deck.
- Speaker notes: the cloud path reads them too (presentation `readNotes`), so both engines give the
  same notes, built like slide text. Markdown renders a note as a quote headed `**Speaker notes:**`
  instead of a paragraph that looked like slide content.
- Embedded objects (OLE): a visible object is shown as its preview image (`p:pic`, or the legacy VML
  drawing), carrying `extensions.embeddedObject` with its program id and name; one
  `embedded_object_preview` info check replaces a warning per object. Objects that draw nothing —
  add-in metadata a fraction of a point wide, or empty shells with no preview — become non-rendered
  `embedded_object` nodes under one `embedded_object_hidden` info check. The lecture deck goes from
  147 "unsupported embedded object" warnings to 144 previews and 3 hidden shells; the business deck's 12
  think-cell objects are hidden. The cloud path reports SmartArt as `smartart_partial` like the local
  parser.
- Charts: the categories and values cached in the chart part are rendered as a table under the chart,
  titled by the chart title, in both engines. A chart without readable data still reports
  `chart_partial`.
- Bump the local PPTX parser to `deckparse-pptx` 5, the cloud adapter to `deckflow-cloud` 5 for PPTX and
  the Markdown renderer to 1.4.0. The cloud features need a backend on `@deckflow/presentation` ≥ 0.4.0
  with its `readNotes`, `readEmbeddedObjects` and `readCharts` options on.

## 2.5.1 — 2026-09-24 — Cloud robustness

- Resume an interrupted cloud parse: when an earlier run recorded a task ID (the task was created,
  then the wait or the result download failed), rerunning the same parse waits for that task and
  downloads its result instead of blocking. Nothing is uploaded or submitted again, so nothing is
  billed twice. The task's space is now recorded in `upgrade.json`. If the cloud reports the task
  failed or no longer finds it, the journal is marked `failed` and the next run submits anew. A
  production run that lost its download to `read ECONNRESET` previously could only continue with
  `--force`, which re-bills.
- Rejected saved credentials fail with `auth_error` and the `deckops auth login` hint. The CLI used to
  switch to guest mode silently: the task landed in a guest space, its result could not be fetched,
  and the command waited out its timeout without mentioning authentication.
- Stop waiting when the task status comes back empty three times in a row, naming the task and the
  endpoint. Production answers 200 with an empty body for a task outside the caller's identity, which
  was treated as "still running" until the 600-second timeout. A resumed task that cannot be read is
  marked `failed` so the next run submits anew.
- A task-creation request the server rejects with 4xx (expired login, quota, bad parameters) is
  journaled as `failed`, not `submission_unknown`: no task exists, and after logging in again the
  next parse must not be blocked behind `--force`.
- When the whole operation runs out of time, say so: `Stopped after 120s without a result.`, with a
  hint to raise `--timeout`, rerun to resume a created task, or check the API root. It used to end with
  a bare `The operation was aborted due to timeout`, even when the API host was unreachable.

## 2.5.0 — 2026-09-24 — PPTX placeholder positions and image fidelity

- Placeholders that carry no frame of their own now take it from the matching layout placeholder,
  then from the master, in both engines (`extensions.bboxInheritedFrom`). They used to have no box
  and were read after everything else on the slide: on 21 slides of the example lecture deck the
  body text came after the diagram labels. **Behavior change**: PPTX node order and Markdown order
  change on such slides; unplaced text nodes drop from 101 to 0 on that deck.
- Name package images by their real type when the extension is not an image type (a lecture deck
  stores two PNGs as `ppt/media/image92.tmp`): local PPTX and DOCX assets become `.png` instead of
  unreadable `.tmp` files. The cloud path reports a picture whose image the result left out as
  `cloud_asset_missing` instead of silently dropping it (platform-slave now stores such images too).
- Image alt text: the cloud adapter reads `descr` like the local parser. Both keep only author
  descriptions: links, file paths, file names, clip-art cache names (`imgyjavg[1]`) and search-engine
  boilerplate are dropped, UTF-8 garbled as Latin-1 is repaired, and `Image result for 中信集团 logo`
  becomes `中信集团 logo`. The original text stays in `extensions.descr`.
- Bump the local PPTX parser to `deckparse-pptx` 4, the local DOCX parser to `deckparse-docx` 3 and the
  cloud adapter to `deckflow-cloud` 4 for PPTX only.

## 2.4.1 — 2026-09-23 — Scoped PDF parser

- Depend on `@deckflow/pdf-lite-parse@0.2.1`, the new scoped name of the local PDF parser; the unscoped
  `pdf-lite-parse` package is deprecated. The parser code is unchanged, and so is the `pdf-lite-parse`
  producer name recorded in IR, so existing local PDF artifacts stay reusable.

## 2.4.0 — 2026-09-23 — PPTX lists and clean emphasis

- Read PPTX list structure in both engines: each paragraph's outline level and bullet are resolved
  through the OOXML inheritance chain (paragraph → shape list style → layout placeholder → master
  placeholder → master title/body/other style → presentation default) and recorded on text nodes as
  `extensions.paragraphs` (`start`/`end` offsets into `text`, `level`, `list: 'bullet' | 'number'`).
  Markdown renders them as nested `-` / `1.` lists; lead lines that switch bullets off stay plain.
  **Behavior change**: CommonMark list items go from 25 to 483 on the example lecture deck and from 8
  to 194 on a Chinese business deck. The cloud path reads the same chain from the presentation JSON;
  it needs a backend on `@deckflow/presentation` ≥ 0.3.7 to see `<a:buNone/>` (older backends render
  lead lines as list items).
- Emphasis Markdown that parses: adjacent runs with the same formatting are merged before marking
  (`**50****% ****的**** **` becomes `**50% 的** `), whitespace and edge punctuation that would stop
  a marker from closing move outside it, whitespace-only runs get no markers, and italic nests inside
  bold. The example decks go from 90 and 188 stray `**` in CommonMark output to 0.
- Headings: an empty title placeholder is no longer a heading (no more bare `##`), and a multi-paragraph
  title renders on one heading line instead of spilling its second line into body text.
- Cloud submission journal: `submission_unknown` is recorded only when the task-creation request is
  about to be sent. A failure while resolving the space or uploading no longer blocks every later
  parse. `--force` now resubmits over an unresolved submission, with a warning that the earlier task,
  if it was created, may be billed separately.
- Errors for requests that got no response name the host and request
  (`Cannot reach the DeckFlow API (GET https://…/v1/user): timeout of 30000ms exceeded`) and hint at
  the network or proxy, instead of `API Error (unknown): …`.
- Bump the local PPTX parser to `deckparse-pptx` 3, the cloud adapter to `deckflow-cloud` 3 for PPTX
  only (cloud PDF/DOCX artifacts stay reusable, so they are not re-billed) and the Markdown renderer to
  1.3.0.

## 2.3.0 — 2026-09-22 — PPTX slide layout

- Resolve group transforms in both PPTX engines: group children now carry slide coordinates
  (the child canvas `chOff`/`chExt` is mapped onto the group frame). Only rotated or flipped groups
  still report `group_transform_partial`; a 99-slide lecture deck drops from 339 such warnings to 38.
- Read slides in layout order instead of z-order: title first, then body/content placeholders, then
  other shapes top-to-bottom and left-to-right (rows judged against the taller shape), with furniture
  and position-less nodes last. Groups are ordered as units and their children in layout order.
  z-order stays available in `zIndex`. **Behavior change**: PPTX node `order` and Markdown order change.
- Type footer, date and slide-number placeholders as `footer` / `page_number`. Their text stays in the
  IR; Markdown no longer renders them, and no longer renders `page_number` nodes from any format.
  **Behavior change**: the example deck loses 92 repeated footer lines and 92 slide numbers.
- Cloud PPTX: carry bold, italic, underline and strike from the cloud text runs (runs are attached only
  when they reproduce the node text exactly), and report bounding boxes and slide sizes in points like
  the local parser instead of EMU. **Behavior change** for cloud bbox units.
- Bump the local PPTX parser to `deckparse-pptx` 2, the cloud adapter to `deckflow-cloud` 2 and the
  Markdown renderer to 1.2.0, so cached artifacts produced by the previous versions are not reused.

## 2.2.0 — 2026-09-20 — Cloud IR fidelity and honest quality

- Expand cloud tables into `table_row`/`table_cell` so Markdown renders them. The generic cloud
  walker emitted flat shape children that the renderer dropped, so a cloud-parsed table produced
  no Markdown at all.
- Type cloud PPTX title placeholders as headings and text-bearing shapes as text, matching the
  local parser. Cloud Markdown previously carried no heading structure whatsoever.
- Stop reading a shape's preset geometry path as an asset pointer and stop descending into
  `prstGeom`; the first raised spurious `cloud_asset_unavailable` checks for every freeform, the
  second created empty phantom nodes whose type merely contained "chart".
- Report `embedded_object_undetected` when preflight finds embedded objects that the result
  neither represents nor reports, comparing counted chart/SmartArt parts against represented
  nodes. **Behavior change**: such results now report `degraded` rather than `pass`, so
  `--fail-on-degraded` rejects them; they were previously delivered as clean.
- Fetch cloud parse assets concurrently with bounded retries, matching the convert path, instead
  of one serial pass that lost an image on any transient error. Link parse nodes through an index
  rather than a linear scan of every node built so far.

## 2.1.1 — 2026-09-09 — Lightweight quality and delivery fixes

- Summarize missing/failed pages, body text, OCR/visual risks and unsupported controls; expose
  paid cloud recommendations independently of local/auto/cloud execution policy.
- Preserve best-effort Markdown and optional strict gating; provide the same assessment in
  read, parse and convert, including cached artifacts. Local OCR remains unsupported.
- Fix command ampersands and code fencing, report control replacement without changing IR,
  respect disabled DOCX strike styles, and report actual output bytes on cache hits.
- Share immutable identical assets across candidates and selected artifacts, using atomic
  replacement and copy fallback. Invalidate affected DOCX parser and Markdown renderer caches.
- Update the bundled Agent skill to consume quality reports and keep upload choices explicit.
- Depend on the published DeckProbe 2.6.0 package; remove the temporary vendor archive and bundled dependency override.

- Ship a DeckOps Agent Skill with format, artifact, output, recipe, and limit references for traceable document-to-knowledge workflows.
- Add `deckops install --skills` with project/global/explicit targets, dry-run JSON receipts, managed-file hash protection, and preservation of local additions.
- Validate skill resources during checks and prepack, and verify installation from the production npm tarball.

## 2.1.0 — 2026-09-09

- Default bare CLI calls now return Markdown; add `read()` SDK, `--format ir`, JSON content envelopes and independent run reports.
- Introduce evidence-based assessments, a shared capability registry, policy provenance, negative overrides, candidate comparison and a final quality gate.
- Detect sparse raster PDF pages individually; unknown/unverified remedies and visual-only warnings do not automatically upload.
- Preserve local/cloud candidates, freeze local source bytes, propagate cancellation, journal uncertain submissions and disable mutation retries.
- Integrate DeckProbe 2.6.0 bounded preflight and exact SmartArt inventory; bundle the tested upstream release snapshot for independent installs.
- Keep stdout ownership in the CLI and preserve cache/export image lifetimes.

## @deckflow/deckops 2.0.0 — 2026-09-07

- License DeckOps-owned code under AGPL-3.0-only from this license-change commit onward. Preserve third-party licenses and notices; already published releases through 1.1.1 remain under their original MIT license.
- Use a new major version to make the license transition explicit. No parsing API or runtime dependency changes from 1.1.1.

## @deckflow/deckops 1.1.1 — 2026-09-07

- Upgrade to `pdf-lite-parse@0.2.1`, which embeds a fixed, allowlisted PDF.js runtime and resources instead of declaring a runtime `pdfjs-dist` dependency.
- Ordinary npm installations no longer pull in canvas for PDF parsing. Keep DeckProbe's independent optional platform CLI packages unchanged; `--omit=optional` remains available for a strict no-native installation.
- Add default-install PDF smoke tests and enforce smaller installed-size budgets plus absence of separate PDF.js/canvas packages.

## @deckflow/deckops 1.1.0 — 2026-09-07

- Upgrade the exact `pdf-lite-parse` dependency to 0.2.0. Local PDF parsing exports embedded images by default without expensive composite-figure rasterization; extractable overlay text and fidelity warnings remain visible.
- Pass `includeImages: false` through as `images: 'none'`, skipping image export instead of extracting then discarding assets.
- Record the actual upstream parser version in IR/manifests and invalidate pre-1.0 PDF parse caches across minor versions. Existing artifacts remain convertible.
- Retain offline operation, lazy PDF loading, resource isolation, and the strict no-native install path.

## @deckflow/deckops 1.0.0 — 2026-09-07

- Rename the product and its sole CLI to DeckOps / `deckops`; export `DeckOpsError` without a legacy alias. Historical entries below describe the former DeckParse package.
- Own the required cloud transport, DTOs and regression tests directly; remove the former SDK dependency and browser patch, with no replacement shared client package.
- Separate product defaults from shared credentials and UUID, and add an explicit, repeatable `config migrate` operation that preserves existing target values and source files.
- Keep DeckIR, manifest v1/v2, schema identity, parser identities and `producer.deckparse` unchanged.
- See `src/cloud/README.md` for source provenance and explicit transport deltas from the previous Node distribution.

## 1.0.0 — 2026-09-04

- Make the Node CLI/SDK local-first and offline by default for PDF, PPTX, DOCX and static HTML source; cloud use now requires `--engine cloud` or `auto --allow-upload`.
- Publish `deckir.v1` and manifest v2, with stable source-derived ids, content-addressed assets, deterministic quality checks and optional remote references.
- Add local Markdown rendering so v2 artifacts remain convertible without credentials, network access or cloud-retention limits; keep manifest v1 cloud conversion compatibility.
- Integrate `pdf-lite-parse@0.1.1` lazily and map result.v3 pages, nodes, assets and warnings without reimplementing PDF parsing.
- Add bounded OPC/XML DOCX/PPTX parsers, static HTML parsing, worker isolation, ZIP/XML/URL resource limits, tracked-change policy and opaque-object visibility.
- Remove `zod` from the runtime baseline; add package/install-size checks, a strict `--omit=optional` no-native path, third-party notices and Node.js 22.18 minimum.
- Keep `@deckflow/deckparse/browser` cloud-only and API-compatible.

## 0.2.0 — 2026-09-01

- Add DeckProbe preflight (`off | validate | strict`) before Node/browser uploads, defaulting CLI and both SDKs to fail-open `validate`, with target-level format, encryption, active-content, page/slide and presentation-size facts.
- Persist successful local reports as `probe.json`, register summaries in artifact manifests/envelopes, and expose `inspection` plus `inspectionReport()` on document handles.
- Ship a lazy browser module Worker and DeckProbe WASM asset; add real-browser PDF preflight coverage. Node.js now requires version 20 or newer.
- Add `@deckflow/deckparse/browser`: File, named Blob/binary and URL inputs; in-memory IR and Markdown results; reusable IR references.
- Add task progress/status lookup, abortable requests/upload/wait, fail-closed authentication refresh and no automatic replay of task-creation POSTs.
- Preserve envelope fields, credential resolution and cloud-cache semantics; `off` remains an explicit performance/CSP escape hatch and URL inputs always skip local preflight.
- Extract shared runtime-independent routing, parameter mapping, format validation and error translation.
- Add DOM-only type checks, self-contained browser distribution checks and localhost HTTP/real-browser conformance fixtures.
