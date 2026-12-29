Use `:original` and `:modified` for two plain strings. For several files pass `:files` with unique `{ path, before, after }` records and bind `::file` to the active path. Use `layout="auto"` for narrow containers. Split and unified are explicit alternatives.

Use `@snippet discussion(line)` for a selected line and `@snippet tools()` for actions. Handle `pdx-line` or read `selection`. Store review notes outside the viewer by revision pair, path, side and one-based line. Call `goTo('after', 12)` on the active file to reveal a line, even under a fold. It returns false for an invalid target.

The viewer pages display rows, not input data. To move comparison off the main thread, import `compareText` from `@pdxui/ui/diff-viewer/model` in a worker or on the server. Bind its result to `:source`, which takes priority over files and strings. Set whitespace options at comparison time. A coarse result can group unchanged lines into a replacement.

Pass scriptTokens from @pdxui/ui/code-editor/color or jsonTokens from @pdxui/ui/code-editor/json-color as tokenize. Omit the hook for plain text. Keep offsets relative to the original line.
