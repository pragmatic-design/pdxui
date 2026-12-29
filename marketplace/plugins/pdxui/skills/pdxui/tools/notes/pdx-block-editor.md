Use `::value` for a small article. For long documents pass `:source` a stable `createBlockDocument(data)` from `@pdxui/ui/block-editor/document`. A source owns its edits. Save `article.snapshot()` explicitly. Never serialize the visible fields as the whole file. Only a page of blocks is mounted.

Version 2 has a `blocks` array. Use unique string or numeric IDs, a plain `text` and a `type` of text, heading, quote, bullet, task, code or image. A task requires boolean `checked`. An image stores an opaque `ref` and its caption. Resolve it in `@snippet media(ref)` from application data. Keep uploads separate. Rich Text uses a different, nested JSON model with inline marks.

Use `goTo(1)` on the component to reach the first block. Document commands use zero-based indices. Provide a `tools()` snippet for application actions. New edits, including undo and redo, emit `pdx-edit` with the revision and the caret block index. Handle `pdx-error` for invalid documents or loading failures.
