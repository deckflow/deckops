# DeckOps skills

Use the [DeckOps skill](deckops/SKILL.md) when an agent must choose an output format, check the result or recover from a failed document job. The existing skill ID is `deckops`. Pick one workflow based on the requested result.

| Task | Command | Where it runs | What to verify |
| --- | --- | --- | --- |
| [Check page count or encryption](deckops/references/probe.md) | `probe` | Local, read only | The requested field has a usable status and value |
| [Read tables, structure or embedded images](deckops/references/recipes.md#structured-content-for-analysis) | `extract` | Cloud | JSON schema version, extracted assets and warnings |
| [Prepare Markdown with images](deckops/references/recipes.md#one-markdown-file-with-its-images) | `convert` | Cloud | Text, relative links and the accompanying assets directory |
| [Inspect slide layouts or export video](deckops/references/recipes.md#slides-as-images-or-a-deck-as-video) | `render` | Cloud | Requested pages, output paths and any quality warnings |

## Export Markdown with its assets

For this specific task, install [deckops-convert-markdown](deckops-convert-markdown/SKILL.md) from GitHub. It checks upload authorization, validates the downloaded image references and covers recovery after a timeout. The CLI bundles the general `deckops` skill.

```sh
npx skills add deckflow/deckops --skill deckops-convert-markdown
```

## Install

Use a shell with Node.js 22.18 or later and [the CLI](https://github.com/deckflow/deckops/tree/main/packages/cli#quick-start). Keep optional dependencies enabled. The skill uses the CLI directly. It requires no MCP server.

```sh
npx skills add deckflow/deckops --list
npx skills add deckflow/deckops --skill deckops
```

Alternatively, preview which files the installed CLI would write with `deckops install --skills --dry-run --json`. The bundled copy follows that CLI release. Install **one** copy for your agent.

## Before running a job

Run `deckops formats --json` to inspect supported operations without sending a file. A local probe needs a readable file and no account. Cloud operations send the document or URL to DeckOps and can consume credits. Confirm permission, workspace and destination before calling them. Never switch a local task to a cloud operation to work around a failed probe.

See [output checks](deckops/references/output.md) and [credentials, quotas and recovery](deckops/references/limits.md). For a one-off command, start with the [quick start](../README.md#quick-start).
