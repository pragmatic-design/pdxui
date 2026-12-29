/** A lexical run carries only literal text. Never interpret a document as markup. */
export interface Run { text: string; token?: string }
export type Tokenizer = (source: string) => Run[];

function identifier(c: number) {
    return (c >= 65 && c <= 90) || (c >= 97 && c <= 122) || c === 95 || c === 36;
}
function digit(c: number) { return c >= 48 && c <= 57; }

export function tokens(source: string, words?: ReadonlySet<string>, language = ''): Run[] {
    // A window of complete lines may contain an entire minified file.
    // Preserve the text and caret geometry when highlighting would dominate editing.
    if (source.length > 65536) return [{ text: source }];
    const runs: Run[] = [];
    let plain = 0;
    const script = !!words;
    for (let i = 0; i < source.length;) {
        const start = i;
        const c = source[i++];
        let token = '';
        if (c === '"' || script && (c === "'" || c === '`')) {
            while (i < source.length) {
                const next = source[i++];
                if (next === c || next === '\n') break;
                if (next === '\\' && i < source.length) i++;
            }
            token = 'string';
        } else if ((language === 'python' && c === '#') || (language === 'sql' && c === '-' && source[i] === '-') || (script && c === '/' && source[i] === '/')) {
            const end = source.indexOf('\n', i);
            i = end === -1 ? source.length : end;
            token = 'comment';
        } else if (script && c === '/' && source[i] === '*') {
            const end = source.indexOf('*/', i + 1);
            i = end === -1 ? source.length : end + 2;
            token = 'comment';
        } else if (digit(c.charCodeAt(0))) {
            while (digit(source.charCodeAt(i)) || source[i] === '.') i++;
            token = 'literal';
        } else if (identifier(c.charCodeAt(0))) {
            while (identifier(source.charCodeAt(i)) || digit(source.charCodeAt(i))) i++;
            const word = source.slice(start, i);
            if (word === 'true' || word === 'false' || word === 'null') token = 'literal';
            else if (words && words.has(language === 'sql' ? word.toLowerCase() : word)) token = 'keyword';
        }
        if (!token) continue;
        if (runs.length >= 2048) return [{ text: source }];
        if (start > plain) runs.push({ text: source.slice(plain, start) });
        runs.push({ text: source.slice(start, i), token });
        plain = i;
    }
    if (plain < source.length) runs.push({ text: source.slice(plain) });
    return runs;
}

export function paint(layer: HTMLElement, source: string, scan: Tokenizer) {
    const doc = layer.ownerDocument;
    const fragment = doc.createDocumentFragment();
    for (const run of scan(source)) {
        if (!run.token) {
            fragment.append(run.text);
            continue;
        }
        const span = doc.createElement('span');
        span.dataset.token = run.token;
        span.textContent = run.text;
        fragment.append(span);
    }
    layer.replaceChildren(fragment);
}
