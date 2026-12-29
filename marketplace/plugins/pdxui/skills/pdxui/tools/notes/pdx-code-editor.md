Use `language` for lexical highlighting in JavaScript, TypeScript, SQL, Python
or JSON. Set `autoSuggest` with `complete(context, signal)` to open a list
at the caret as the user types. Use the end of `context.before` to identify
the receiver and filter your schema with `context.prefix`. Pass the signal to
remote lookups. Ctrl+Space requests suggestions explicitly. This is a provider
interface, not a bundled project type checker.

Use `::value` for short snippets and `:file` for large files. Create a file with `createCodeDocument(source)` from `@pdxui/ui/code-editor/document`. Pass the same object back to restore the selection and undo stack. A file owns its changes and takes precedence over value. Save with `file.serialize()`. The inner textarea contains only a scrolling window. Never read it for saving or validation.

Use `file.offset(line, column)` with one-based coordinates and `file.select(anchor, head)` with UTF-16 offsets on LF text. For incremental consumers, `@pdx-edit` supplies `$event.detail.edit` and `version`. Prefer the JSON Editor to edit a property tree. The Code Editor preserves raw text, even during invalid intermediate input.

Pass `:analyze` a function accepting `{ text, version }` and an AbortSignal and returning an array of `{ from, to, message }` or a promise. For an isolated worker, use `codeWorker` from `@pdxui/ui/code-editor/worker`. The worker posts one array per request. Keep source local unless the application authorizes sharing it. A language selects lexical colour hints. It does not evaluate the file.

Save this alongside the deployment example as `production.worker.ts`.

```ts
import type { CodeIssue, CodeSnapshot } from '@pdxui/ui/code-editor/document';

self.onmessage = ({ data }: MessageEvent<CodeSnapshot>) => {
    const issues: CodeIssue[] = [];
    const source = data.text;
    function report(key: string, message: string) {
        const name = source.indexOf('"' + key + '"');
        const colon = name < 0 ? -1 : source.indexOf(':', name);
        const start = colon < 0 ? 0 : colon + 1;
        const value = source.slice(start).trimStart();
        const from = source.length - value.length;
        const length = name < 0 ? 0 : value.split(/[,}\s]/, 1)[0].length;
        issues.push({ from, to: from + length, message });
    }
    try {
        const config = JSON.parse(source);
        if (!Number.isInteger(config?.replicas) || config.replicas < 2) report('replicas', 'Use at least two replicas.');
        if (config?.debug !== false) report('debug', 'Disable debug mode in production.');
    } catch {
        issues.push({ from: 0, to: 0, message: 'Complete the JSON to check this configuration.' });
    }
    self.postMessage(issues);
};
```

Use language="text" for a plain document. JSON and script colouring load separately. Ctrl+Space requests completions, Ctrl+Shift+Space requests a signature. Supply complete for application symbols and respect its cancellation signal. For analysis off the input thread use codeWorker.
