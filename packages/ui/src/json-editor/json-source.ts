import type { CodeCompletion, CodeContext, CodeHint } from '../code-editor/document';
import '../code-editor/pdx-code-editor.pdx';
import type { FieldDef, RootSchema } from './json-editor-fields';
import { uiString, format } from '../shared/i18n';

function fieldsBefore(source: string, schema: RootSchema) {
    const stack: (FieldDef[] | undefined)[] = [];
    let fields = schema.kind === 'list' ? schema.item : schema.fields;
    let key = '';
    for (let i = 0; i < source.length; i++) {
        const c = source[i];
        if (c === '"') {
            const start = ++i;
            while (i < source.length && source[i] !== '"') {
                if (source[i] === '\\') i++;
                i++;
            }
            if (source.slice(i + 1).trimStart().startsWith(':')) key = source.slice(start, i);
        } else if (c === '{' || c === '[') {
            stack.push(fields);
            if (key) fields = fields?.find(field => field.k === key)?.fields;
            key = '';
        } else if (c === '}' || c === ']') {
            fields = stack.pop();
            key = '';
        } else if (c === ',') key = '';
    }
    return fields ?? [];
}

export function keys(schema: RootSchema, { before, prefix }: CodeContext): CodeHint[] {
    const prior = before.slice(0, before.length - prefix.length).trimEnd();
    const quoted = prior.endsWith('"');
    const base = quoted ? prior.slice(0, -1).trimEnd() : prior;
    if (!base.endsWith('{') && !base.endsWith(',')) {
        return ['true', 'false', 'null'].filter(label => label.startsWith(prefix)).map(label => ({ label }));
    }
    return fieldsBefore(base, schema).flatMap(field => {
        if (!field.k || !field.k.toLowerCase().startsWith(prefix.toLowerCase())) return [];
        const name = JSON.stringify(field.k);
        const initial = field.type === 'bool' ? 'false' : field.type === 'number' ? '0'
            : field.type === 'object' ? '{}' : field.type === 'objectList' || field.type === 'taglist' ? '[]' : '""';
        return [{ label: field.k, detail: field.label, insert: name.slice(quoted ? 1 : 0) + ': ' + initial }];
    });
}

type Editor = HTMLElement & { value: string; language: string; label: string; complete: CodeCompletion };

export function sourceView(schema: RootSchema, initial: string, update: (draft: string, value?: unknown) => void, signal?: AbortSignal) {
    const editor = document.createElement('pdx-code-editor') as Editor;
    editor.language = 'json';
    editor.label = schema.label || uiString('json-editor', 'source');
    editor.complete = ctx => keys(schema, ctx);
    editor.value = initial;
    const state = document.createElement('p');
    state.setAttribute('role', 'status');
    let timer: ReturnType<typeof setTimeout> | undefined;
    function cancel() { clearTimeout(timer); }
    signal?.addEventListener('abort', cancel, { once: true });
    function report(message: string, typing: boolean) {
        const publish = () => {
            if (state.textContent !== message) state.textContent = message;
        };
        // Do not announce every transient parse error while typing.
        if (typing && message) timer = setTimeout(publish, 350);
        else publish();
    }
    function read(draft: string, commit: boolean) {
        cancel();
        let parsed: unknown;
        try {
            parsed = JSON.parse(draft);
        } catch (error) {
            const message = String(error);
            const location = /line (\d+) column (\d+)/i.exec(message);
            const offset = /position (\d+)/i.exec(message);
            const lines = draft.slice(0, offset ? Number(offset[1]) : draft.length).split(/\r\n?|\n/);
            const known = offset || /unexpected end|end of (?:input|data|json)/i.test(message);
            report(format(uiString('json-editor', 'invalidSource'), {
                line: location?.[1] ?? (known ? lines.length : '?'),
                column: location?.[2] ?? (known ? lines[lines.length - 1].length + 1 : '?'),
            }), commit);
            if (commit) update(draft);
            return;
        }
        if (parsed !== null && (typeof parsed !== 'object' || Array.isArray(parsed) !== (schema.kind === 'list'))) {
            report(uiString('json-editor', schema.kind === 'list' ? 'expectList' : 'expectObject'), commit);
            if (commit) update(draft);
            return;
        }
        report('', false);
        if (commit) update(draft, parsed);
    }
    read(initial, false);
    editor.addEventListener('value-change', e => {
        if (signal?.aborted) return;
        e.stopPropagation();
        read((e as CustomEvent<{ value: string }>).detail.value, true);
    });
    return [editor, state];
}
