import type { Run, Tokenizer } from '../code-editor/scan';

export type Language = 'text' | 'pdx' | 'html' | 'css' | 'typescript' | 'javascript' | 'json' | 'sql' | 'python';
export interface SourceFile { name: string; value: string; language?: Language }

export async function scanner(language: string): Promise<Tokenizer | null> {
    if (language === 'pdx' || language === 'html' || language === 'css') {
        const { webTokens } = await import('../code-editor/pdx-color');
        return source => webTokens(source, language);
    }
    if (language === 'json') return (await import('../code-editor/json-color')).jsonTokens;
    if (['javascript', 'typescript', 'python', 'sql'].includes(language)) {
        const { languageTokens } = await import('../code-editor/color');
        return source => languageTokens(source, language);
    }
    return null;
}

export const pageSize = 250;

export function findLines(lines: string[], query: string): number[] {
    if (!query) return [];
    const lower = query.toLowerCase();
    const found: number[] = [];
    for (let i = 0; i < lines.length; i++) {
        if (lines[i].toLowerCase().includes(lower)) found.push(i);
    }
    return found;
}

function ranges(value: string) {
    return value.split(',').map(part => part.trim().split('-').map(Number))
        .filter(parts => parts.length <= 2 && parts.every(n => Number.isSafeInteger(n) && n > 0));
}

/** Only the visible page is tokenized. Keep literal newlines so selection
 * and textContent return source, excluding the CSS line numbers. */
export function drawCode(code: HTMLElement, source: string, runs: Run[], offset: number, marks: string, active: number) {
    const doc = code.ownerDocument;
    const output = doc.createDocumentFragment();
    const selected = ranges(marks);
    let number = offset;
    function row() {
        const line = doc.createElement('span');
        line.dataset.line = String(++number);
        if (selected.some(([start, end = start]) => number >= start && number <= end)) line.dataset.highlight = '';
        if (number === active + 1) line.dataset.match = '';
        output.append(line);
        return line;
    }
    let line = row();
    if (runs.map(run => run.text).join('') !== source) runs = [{ text: source }];
    for (const run of runs) {
        const parts = run.text.split('\n');
        for (let i = 0; i < parts.length; i++) {
            if (i) {
                line.append('\n');
                line = row();
            }
            if (!parts[i]) continue;
            if (!run.token) line.append(parts[i]);
            else {
                const span = doc.createElement('span');
                span.dataset.token = run.token;
                span.textContent = parts[i];
                line.append(span);
            }
        }
    }
    code.replaceChildren(output);
    if (active >= offset) code.querySelector('[data-match]')?.scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
}
