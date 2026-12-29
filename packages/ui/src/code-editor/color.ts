import { tokens, paint } from './scan';

const words = new Set([
    'as', 'async', 'await', 'break', 'case', 'catch', 'class', 'const', 'continue', 'default', 'delete', 'do',
    'else', 'enum', 'export', 'extends', 'finally', 'for', 'from', 'function', 'if', 'implements', 'import', 'in',
    'instanceof', 'interface', 'let', 'new', 'of', 'private', 'public', 'readonly', 'return', 'static', 'switch', 'throw',
    'try', 'type', 'typeof', 'var', 'void', 'while', 'yield',
]);

const sql = new Set('select from as join left right inner outer on and or not in where group by order limit having distinct insert update into values set delete null sum count desc asc'.split(' '));
const python = new Set('def class async await for in if else elif while from import as return yield and or not is try except with raise lambda pass True False None'.split(' '));

/** Lexical hints shared by TypeScript and JavaScript. */
export function scriptTokens(source: string) { return tokens(source, words); }

export function colorCode(layer: HTMLElement, source: string, language: string) {
    const grammar = language === 'sql' ? sql : language === 'python' ? python : null;
    paint(layer, source, grammar ? s => tokens(s, grammar, language) : language === 'json' ? tokens : scriptTokens);
}
