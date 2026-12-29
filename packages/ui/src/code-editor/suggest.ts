import type { CodeDocument } from './document';

export interface CodeHint {
    label: string;
    /** Insert this in place of the typed prefix. */
    insert?: string;
    detail?: string;
    signature?: string;
}
export interface CodeContext {
    /** Up to 4,096 UTF-16 units before the caret. */
    before: string;
    prefix: string;
    offset: number;
    language: string;
}
export type CodeCompletion = (context: CodeContext, signal: AbortSignal) => readonly CodeHint[] | Promise<readonly CodeHint[]>;

export function context(doc: CodeDocument, language: string): CodeContext {
    const offset = doc.selection.peek().head;
    const before = doc.slice(Math.max(0, offset - 4096), offset);
    return { before, offset, language, prefix: /[\w$]+$/.exec(before)?.[0] ?? '' };
}

/** Bounded, local suggestions. Declarations further away can come from the app's provider. */
export function localHints({ before, prefix, language }: CodeContext): CodeHint[] {
    const hints = new Map<string, CodeHint>();
    const needle = prefix.toLowerCase();
    const add = (hint: CodeHint) => {
        if (hint.label.toLowerCase().startsWith(needle) && !hints.has(hint.label)) hints.set(hint.label, hint);
    };
    if (language === 'javascript' || language === 'typescript') {
        for (const match of before.matchAll(/\b(const|var|let|function|class|type|interface)\s+([\w$]+)(\([^()\n]{0,192}\))?/g)) {
            const [, kind, label, args] = match;
            add({ label, detail: kind, signature: args && label + args });
        }
        for (const label of ['const', 'let', 'function', 'return', 'async', 'await', 'export', 'import', 'class']) add({ label });
        if (language === 'typescript') for (const label of ['interface', 'type', 'readonly', 'string', 'number', 'boolean']) add({ label });
    }
    if (language !== 'text') for (const label of ['true', 'false', 'null']) add({ label });
    return Array.from(hints.values());
}

// The textarea holds a window of unwrapped lines. Measure only its current line,
// including tabs and wide characters, with the same font as the caret.
function anchorHints(host: Element, input: HTMLTextAreaElement, box: HTMLElement) {
    const css = getComputedStyle(input);
    const line = parseFloat(css.lineHeight);
    const prefix = input.value.slice(0, input.selectionStart);
    const probe = input.ownerDocument.createElement('span');
    Object.assign(probe.style, { position: 'absolute', whiteSpace: 'pre', font: css.font,
        tabSize: css.tabSize, letterSpacing: css.letterSpacing, visibility: 'hidden' });
    probe.textContent = prefix.slice(prefix.lastIndexOf('\n') + 1);
    host.append(probe);
    const parent = host.getBoundingClientRect();
    const field = input.getBoundingClientRect();
    const left = field.left - parent.left + parseFloat(css.paddingLeft) + probe.getBoundingClientRect().width - input.scrollLeft;
    const top = field.top - parent.top + parseFloat(css.paddingTop) + (prefix.split('\n').length - 1) * line - input.scrollTop;
    probe.remove();
    const below = host.clientHeight - top - line;
    const above = below < box.offsetHeight && top > below;
    box.style.left = Math.max(4, Math.min(left, host.clientWidth - box.offsetWidth - 4)) + 'px';
    box.style.maxHeight = Math.max(line, Math.min(224, (above ? top : below) - 6)) + 'px';
    box.style.top = Math.max(3, above ? top - box.offsetHeight - 2 : top + line + 2) + 'px';
}

/** The native input keeps focus, its caret, composition and undo history. */
export function suggest(input: HTMLTextAreaElement, doc: CodeDocument, language: string, complete: CodeCompletion | null,
    empty: string, fail: (error: unknown) => void, signature: boolean, automatic = false) {
    const controller = new AbortController();
    const { signal } = controller;
    const owner = input.ownerDocument;
    const box = owner.createElement('div');
    box.className = 'pdx-ce-hints';
    box.setAttribute('role', 'status');
    const start = context(doc, language);
    const version = doc.version.peek();
    const current = () => !signal.aborted && version === doc.version.peek() && doc.selection.peek().head === start.offset;
    const close = () => { controller.abort(); box.remove(); };
    let active = 0;
    let choices: readonly CodeHint[] = [];
    function apply(hint: CodeHint) {
        if (current() && !input.readOnly && !signature) {
            doc.replace(start.offset - start.prefix.length, start.offset, hint.insert ?? hint.label);
        }
        close();
    }
    function select(index: number) {
        active = (index + choices.length) % choices.length;
        Array.from(box.children).forEach((el, i) => el.setAttribute('aria-current', String(i === active)));
        const row = box.children[active] as HTMLElement | undefined;
        if (row && row.offsetTop < box.scrollTop) box.scrollTop = row.offsetTop;
        else if (row && row.offsetTop + row.offsetHeight > box.scrollTop + box.clientHeight) {
            box.scrollTop = row.offsetTop + row.offsetHeight - box.clientHeight;
        }
    }
    input.addEventListener('keydown', e => {
        if (e.isComposing || signature || !choices.length || !current()) { close(); return; }
        if (e.key === 'ArrowDown' || e.key === 'ArrowUp') select(active + (e.key === 'ArrowUp' ? -1 : 1));
        else if (e.key === 'Enter' || e.key === 'Tab') apply(choices[active]);
        else if (e.key !== 'Escape') { close(); return; }
        e.preventDefault();
        e.stopPropagation();
        if (e.key === 'Escape') close();
    }, { signal });
    for (const type of ['blur', 'input', 'pointerdown', 'compositionstart']) input.addEventListener(type, close, { signal });
    async function show() {
        const name = signature ? /([\w$]+)\s*\([^()]*$/.exec(start.before)?.[1] ?? start.prefix : start.prefix;
        const request = { ...start, prefix: name };
        const items = complete ? await complete(request, signal) : localHints(request);
        if (!current()) { close(); return; }
        choices = (signature ? items.filter(x => x.label === name && (x.signature || x.detail)) : items).slice(0, 12);
        if (automatic && !choices.length) { close(); return; }
        if (!choices.length) box.textContent = empty;
        for (const hint of choices) {
            const row = owner.createElement(signature ? 'span' : 'button');
            if (!signature) {
                row.setAttribute('type', 'button');
                row.tabIndex = -1;
                row.addEventListener('pointerdown', e => e.preventDefault());
                row.addEventListener('click', () => apply(hint));
            }
            row.textContent = [hint.signature || hint.label, hint.detail].filter(Boolean).join(' · ');
            box.append(row);
        }
        const host = input.closest('pdx-code-editor');
        if (!host) { close(); return; }
        host.append(box);
        anchorHints(host, input, box);
        input.addEventListener('scroll', close, { signal });
        input.closest('[data-part=viewport]')?.addEventListener('scroll', close, { signal });
        owner.defaultView?.addEventListener('resize', close, { signal });
        if (choices.length) select(0);
    }
    void show().catch(error => { if (!signal.aborted) { close(); fail(error); } });
    return close;
}
