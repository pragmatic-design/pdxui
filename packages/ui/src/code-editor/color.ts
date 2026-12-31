import { tokens, paint } from './scan';
import { words } from './script-words';

const sql = new Set('select from as join left right inner outer on and or not in where group by order limit having distinct insert update into values set delete null sum count desc asc'.split(' '));
const python = new Set('def class async await for in if else elif while from import as return yield and or not is try except with raise lambda pass True False None'.split(' '));

/** Lexical hints shared by TypeScript and JavaScript. */
export function scriptTokens(source: string) { return tokens(source, words); }

export function languageTokens(source: string, language: string) {
    const grammar = language === 'sql' ? sql : language === 'python' ? python : null;
    return grammar ? tokens(source, grammar, language) : language === 'json' ? tokens(source) : scriptTokens(source);
}

export function colorCode(layer: HTMLElement, source: string, language: string) {
    paint(layer, source, s => languageTokens(s, language));
}
