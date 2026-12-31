import { paint, type Run } from './scan';
import { words } from './script-words';

// Scan at the current position. Never look for markup inside a quoted value,
// a comment, or a comparison in a script. An unfinished token is normal while editing.
const markup = /<!--[\s\S]*?(?:-->|$)|<\/?[a-zA-Z][\w.-]*|\{\{|@[\w-]+|\$[\w]+|[^<@{$]+|./gy;
const attribute = /\/?>|(?:@|::?)?[\w-]+(?:[.:][\w-]+)*|"(?:\\.|[^"\\])*"?|'(?:\\.|[^'\\])*'?|\s+|./gy;
const script = /\/\/[^\n]*|\/\*[\s\S]*?(?:\*\/|$)|"(?:\\.|[^"\\\n])*"?|'(?:\\.|[^'\\\n])*'?|\x60(?:\\.|[^\x60\\])*\x60?|[@$]?[a-zA-Z_$][\w$]*|\d+(?:\.\d+)?|\s+|./gy;
const style = /\/\*[\s\S]*?(?:\*\/|$)|"(?:\\.|[^"\\])*"?|'(?:\\.|[^'\\])*'?|-?(?:\d+\.?\d*|\.\d+)(?:[a-zA-Z]+|%)?|[.#@]?[-\w]+|\s+|./gy;
const typeNames = new Set(['void', 'string', 'number', 'boolean', 'unknown', 'never', 'any', 'object']);

function take(pattern: RegExp, source: string, start: number) {
    pattern.lastIndex = start;
    return pattern.exec(source)?.[0] ?? source[start];
}

function quoted(c: string) {
    return c === '"' || c === "'" || c === '\x60';
}

function scriptKind(word: string, next: string, previous: string) {
    const c = word[0];
    if (quoted(c)) return 'string';
    if (word.startsWith('//') || word.startsWith('/*')) return 'comment';
    if (c === '$' || c === '@') return 'directive';
    if (/^\d|^(true|false|null|undefined)$/.test(word)) return 'literal';
    if (words.has(word)) return 'keyword';
    if (typeNames.has(word)) return 'type';
    if (!/^[\w$]/.test(word)) return '';
    if (next === '(') return 'function';
    if (previous === '.') return 'property';
    return '';
}

function styleKind(word: string, next: string, value: boolean) {
    if (word.startsWith('/*')) return 'comment';
    if (quoted(word[0])) return 'string';
    if (word.startsWith('--')) return 'variable';
    if (word[0] === '@') return 'keyword';
    if (/^-?\.?\d/.test(word) || value && word[0] === '#') return 'literal';
    if (next === '(' && /^[a-z-]/i.test(word)) return 'function';
    if (!value && /^[a-z-]/i.test(word) && next === ':') return 'property';
    if (!value && /^[.#:\w-]/.test(word)) return 'selector';
    return value && /^[a-z-]/i.test(word) ? 'literal' : '';
}

export function webTokens(source: string, language: string): Run[] {
    if (source.length > 65536) return [{ text: source }];
    const runs: Run[] = [];
    let last = 0;
    function emit(start: number, end: number, token: string) {
        if (!token || start === end) return;
        if (start > last) runs.push({ text: source.slice(last, start) });
        runs.push({ token, text: source.slice(start, end) });
        last = end;
    }

    // Only the expression inside a binding uses JS rules. Ordinary HTML
    // attribute strings and apostrophes in prose must stay in their own context.
    function expression(start: number, end: number, stop = '') {
        let depth = 0;
        let previous = '';
        const input = end === source.length ? source : source.slice(start, end);
        for (let i = start; i < end && runs.length < 2048;) {
            if (!depth && stop && source.startsWith(stop, i)) return i;
            const word = take(script, input, end === source.length ? i : i - start);
            const next = Math.min(end, i + word.length);
            emit(i, next, scriptKind(word, source[next], previous));
            if (word === '(' || word === '{') depth++;
            if (word === ')' || word === '}') depth = Math.max(0, depth - 1);
            if (word.trim()) previous = word;
            i = next;
        }
        return end;
    }

    let mode = language === 'css' ? style : markup;
    if (language === 'pdx' && /^\s*(?:import|export|let|const|function|return)\b/.test(source)) mode = script;
    let opening = '';
    let binding = false;
    let value = false;
    let previous = '';
    for (let i = 0; i < source.length;) {
        if (runs.length >= 2048) return [{ text: source }];
        if ((mode === script && source.startsWith('</script', i)) || (mode === style && source.startsWith('</style', i))) mode = markup;
        const word = take(mode, source, i);
        const c = word[0];
        let next = i + word.length;
        let token = '';
        if (mode === markup) {
            if (word.startsWith('<!--')) token = 'comment';
            else if (c === '<' && word.length > 1) {
                token = 'tag';
                opening = word.toLowerCase();
                mode = attribute;
                binding = false;
            } else if (word === '{{') {
                emit(i, next, 'directive');
                i = expression(next, source.length, '}}');
                if (source.startsWith('}}', i)) { emit(i, i + 2, 'directive'); i += 2; }
                continue;
            } else if (c === '@' || c === '$') {
                emit(i, next, 'directive');
                while (next < source.length && /\s/.test(source[next])) next++;
                if (source[next] === '(') {
                    next = expression(next + 1, source.length, ')');
                    if (source[next] === ')') next++;
                }
                i = next;
                continue;
            }
        } else if (mode === attribute) {
            if (word === '>' || word === '/>') {
                mode = word === '/>' ? markup : opening === '<script' ? script : opening === '<style' ? style : markup;
                value = false;
                previous = '';
            } else if (quoted(c)) {
                if (binding) {
                    const end = word.length > 1 && word.endsWith(c) ? next - 1 : next;
                    emit(i, i + 1, 'string');
                    expression(i + 1, end);
                    emit(end, next, 'string');
                } else token = 'string';
                binding = false;
            } else if (/^[@:\w-]/.test(word)) {
                binding = c === '@' || c === ':';
                token = binding ? 'directive' : 'attribute';
            }
        } else if (mode === style) {
            token = styleKind(word, source[next], value);
            if (word === ':' || word === ';' || word === '{' || word === '}') value = word === ':';
        } else {
            token = scriptKind(word, source[next], previous);
            if (word.trim()) previous = word;
        }
        emit(i, next, token);
        i = next;
    }
    if (last < source.length) runs.push({ text: source.slice(last) });
    return runs;
}

export function pdxTokens(source: string): Run[] {
    return webTokens(source, 'pdx');
}

export function colorCode(layer: HTMLElement, source: string, language = 'pdx') {
    paint(layer, source, s => webTokens(s, language));
}
