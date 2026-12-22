import { findClosing } from './tokenizer';

const preserved = new Set(['pre', 'code', 'textarea', 'script', 'style', 'title']);

export function preservesWhitespace(tag: string): boolean {
    return preserved.has(tag);
}

/** Only ordinary text is eligible for whitespace compression. */
export function compactText(text: string): string {
    return text.replace(/[ \t\r\n\f]{2,}/g, ' ');
}

/** Standalone HTML helper. The compiler compacts parsed text nodes directly so
 * expressions and source positions always refer to the unmodified template. */
export function minifyHTML(html: string): string {
    let output = '';
    let start = 0;
    let i = 0;
    let previousBlock = false;
    const keep = (end: number, block = false): void => {
        const text = html.slice(start, i);
        const betweenTags = !previousBlock && !block && html[start - 1] === '>' && html[i] === '<' && /^[ \t\r\n\f]+$/.test(text);
        output += (betweenTags ? ' ' : compactText(text)) + html.slice(i, end);
        previousBlock = block;
        start = i = end;
    };
    const tag = /<\/?([a-zA-Z][\w:-]*)/y;
    while (i < html.length) {
        if (html.startsWith('<!--', i)) {
            const end = html.indexOf('-->', i + 4);
            keep(end < 0 ? html.length : end + 3);
            continue;
        }
        if (html.startsWith('{{', i)) {
            const end = findClosing(html, i);
            keep(end < 0 ? html.length : end + 1);
            continue;
        }
        if (html[i] !== '<') { i++; continue; }
        tag.lastIndex = i;
        const match = tag.exec(html);
        if (!match) { i++; continue; }
        let end = tag.lastIndex;
        while (end < html.length) {
            const c = html[end++];
            if (c === '>') break;
            if (c === '"' || c === "'") {
                const close = html.indexOf(c, end);
                end = close < 0 ? html.length : close + 1;
            }
        }
        const name = match[1].toLowerCase();
        const block = preservesWhitespace(name) && html[i + 1] !== '/' && html[end - 2] !== '/';
        if (block) {
            const close = new RegExp('</' + name + '\\s*>', 'ig');
            close.lastIndex = end;
            end = close.exec(html) ? close.lastIndex : html.length;
        }
        keep(end, block);
    }
    return (output + compactText(html.slice(start))).trim();
}
