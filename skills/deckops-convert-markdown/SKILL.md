---
name: deckops-convert-markdown
description: Convert an authorized document into Markdown and matching image assets with DeckOps Cloud. Use when the requested deliverable is a portable Markdown file. For page counts or metadata, use local inspection instead.
license: MIT
compatibility: Requires a shell, Node.js 22.18 or newer, the deckops CLI, network access and a writable output directory.
---

# Convert a document to Markdown

1. Verify the source and destination. This operation sends document contents to DeckOps Cloud and may consume quota or credits. Confirm that upload and any charges are authorized. If files must stay local, stop. The local probe can inspect properties but cannot return the text.
2. Run `deckops --version`, `deckops convert --help` and `deckops formats --json`. Check that the input supports conversion. For a restricted workspace use the designated credentials. Do not print access keys or signed URLs.
3. Use a fresh output directory. Replace the example paths with the approved source and destination. Keep the original document intact.

```sh
deckops convert "./report.pdf" -o "./work/report.md" --json
```

4. Check the exit code, `ok`, `op` and `warnings`. Keep the task IDs for recovery. Review `outputs` and verify the Markdown file is readable. If it references images, verify the corresponding files under `report.assets/`. Deliver those assets together with the Markdown.
5. If the request fails, report the error code and the next step. Resolve missing access or unsupported formats before retrying. After an uncertain timeout, check the existing task status before submitting another chargeable job. If status cannot be determined, report the task ID and stop.
