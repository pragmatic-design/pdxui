// ── Symbols ───────────────────────────────────────────────────────
// The characters of the symbol panel's Symbols tab (#1866), by group, and the search both tabs use.
// A character's name comes from the `rich-text` strings (symbol-strings.ts), so it is translated with
// the rest; a Latin letter with a diacritic is named from its letter and its mark, a Greek letter from
// its name, so the templates are translated once.

import { uiString, format } from '../shared/i18n';
import './rich-text-strings';
import './symbol-strings.js';

/** A character the panel offers, and its name: its accessible name, and what the search matches. */
export interface SymbolEntry {
  readonly char: string;
  readonly name: () => string;
}

/** A group of the panel: the `rich-text` string of its heading, and its characters. */
export interface SymbolGroup {
  readonly label: string;
  readonly symbols: readonly SymbolEntry[];
}

const str = (key: string) => (): string => uiString('rich-text', key);
const named = (pairs: readonly (readonly [char: string, key: string])[]): SymbolEntry[] =>
  pairs.map(([char, key]) => ({ char, name: str(key) }));

/** A Latin letter with a diacritic: `markKey` names the mark; ø and ł do not decompose, so their letter is given. */
function latin(char: string, markKey: string, letter = char.normalize('NFD').charAt(0)): SymbolEntry {
  const capital = char !== char.toLowerCase();
  return {
    char,
    name: () => format(uiString('rich-text', capital ? 'latinCapital' : 'latinSmall'),
      { letter: letter.toLowerCase(), mark: uiString('rich-text', markKey) }),
  };
}

const GREEK_NAMES = [
  'Alpha', 'Beta', 'Gamma', 'Delta', 'Epsilon', 'Zeta', 'Eta', 'Theta', 'Iota', 'Kappa', 'Lambda', 'Mu',
  'Nu', 'Xi', 'Omicron', 'Pi', 'Rho', 'Sigma', 'Tau', 'Upsilon', 'Phi', 'Chi', 'Psi', 'Omega',
] as const;
const GREEK_SMALL = 'αβγδεζηθικλμνξοπρστυφχψω';
const GREEK_CAPITAL = 'ΓΔΘΛΞΠΣΦΨΩ';

function greek(char: string): SymbolEntry {
  const capital = char !== char.toLowerCase();
  const key = `greek${GREEK_NAMES[GREEK_SMALL.indexOf(char.toLowerCase())]}`;
  return { char, name: () => format(uiString('rich-text', capital ? 'greekCapital' : 'greekSmall'), { name: uiString('rich-text', key) }) };
}

const LATIN: readonly (readonly [chars: string, markKey: string])[] = [
  ['àèìòùÀÈÌÒÙ', 'markGrave'], ['áéíóúýÁÉÍÓÚ', 'markAcute'], ['âêîôû', 'markCircumflex'],
  ['äëïöüÿÄÖÜ', 'markDiaeresis'], ['ãõñÑ', 'markTilde'], ['åÅ', 'markRing'], ['çÇ', 'markCedilla'],
  ['šžčřŠŽČ', 'markCaron'],
];

/** The Symbols tab, group by group, in the order the issue lists them. */
export const SYMBOL_GROUPS: readonly SymbolGroup[] = [
  { label: 'symbolsCurrency', symbols: named([
    ['€', 'symbolEuro'], ['£', 'symbolPound'], ['¥', 'symbolYen'], ['¢', 'symbolCent'], ['₹', 'symbolRupee'],
    ['₩', 'symbolWon'], ['₽', 'symbolRuble'], ['₺', 'symbolLira'], ['₿', 'symbolBitcoin'], ['¤', 'symbolCurrency'],
  ]) },
  { label: 'symbolsMath', symbols: named([
    ['±', 'symbolPlusMinus'], ['×', 'symbolTimes'], ['÷', 'symbolDivide'], ['−', 'symbolMinus'],
    ['≠', 'symbolNotEqual'], ['≈', 'symbolAlmostEqual'], ['≤', 'symbolLessEqual'], ['≥', 'symbolGreaterEqual'],
    ['∞', 'symbolInfinity'], ['√', 'symbolSquareRoot'], ['∑', 'symbolSum'], ['∫', 'symbolIntegral'],
    ['‰', 'symbolPerMille'], ['½', 'symbolHalf'], ['¼', 'symbolQuarter'], ['¾', 'symbolThreeQuarters'],
    ['¹', 'symbolSuperOne'], ['²', 'symbolSuperTwo'], ['³', 'symbolSuperThree'],
  ]) },
  { label: 'symbolsArrows', symbols: named([
    ['←', 'symbolArrowLeft'], ['→', 'symbolArrowRight'], ['↑', 'symbolArrowUp'], ['↓', 'symbolArrowDown'],
    ['↔', 'symbolArrowLeftRight'], ['↕', 'symbolArrowUpDown'], ['⇒', 'symbolDoubleArrowRight'],
    ['⇔', 'symbolDoubleArrowLeftRight'], ['↵', 'symbolReturnArrow'],
  ]) },
  { label: 'symbolsPunctuation', symbols: named([
    ['–', 'symbolEnDash'], ['—', 'symbolEmDash'], ['…', 'symbolEllipsis'], ['«', 'symbolGuillemetLeft'],
    ['»', 'symbolGuillemetRight'], ['„', 'symbolLowQuote'], ['“', 'symbolLeftDoubleQuote'],
    ['”', 'symbolRightDoubleQuote'], ['‘', 'symbolLeftSingleQuote'], ['’', 'symbolRightSingleQuote'],
    ['·', 'symbolMiddleDot'], ['•', 'symbolBullet'], ['§', 'symbolSection'], ['¶', 'symbolPilcrow'],
    ['©', 'symbolCopyright'], ['®', 'symbolRegistered'], ['™', 'symbolTradeMark'], ['°', 'symbolDegree'],
    ['†', 'symbolDagger'], ['‡', 'symbolDoubleDagger'], ['¡', 'symbolInvertedExclamation'],
    ['¿', 'symbolInvertedQuestion'],
  ]) },
  { label: 'symbolsLatin', symbols: [
    ...LATIN.flatMap(([chars, mark]) => [...chars].map((c) => latin(c, mark))),
    latin('ø', 'markStroke', 'o'), latin('Ø', 'markStroke', 'o'), latin('ł', 'markStroke', 'l'), latin('Ł', 'markStroke', 'l'),
    ...named([['æ', 'latinAe'], ['œ', 'latinOe'], ['ß', 'latinSharpS']]),
  ] },
  { label: 'symbolsGreek', symbols: [...GREEK_SMALL, ...GREEK_CAPITAL].map(greek) },
];

/** Lower case, diacritics dropped: «É» searches as «e». */
const fold = (s: string): string => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
const words = (s: string): string[] => fold(s).split(/[^\p{L}\p{N}]+/u).filter(Boolean);

/**
 * A word without its English ending, so «smile» meets «smiling» and «arrows» meets «arrow». The stem
 * keeps three letters at least: «eyes» is «eye», not «e».
 */
function stem(word: string): string {
  for (const ending of ['ing', 'ed', 'es', 's', 'e']) {
    if (word.endsWith(ending) && word.length - ending.length >= 3) return word.slice(0, -ending.length);
  }
  return word;
}

/**
 * Whether a character's `name` answers `query`: every word of the query begins a word of the name,
 * each compared by its stem. An empty query answers everything.
 */
export function matchesQuery(name: string, query: string): boolean {
  const terms = words(query).map(stem);
  if (terms.length === 0) return true;
  const nameStems = words(name).map(stem);
  return terms.every((term) => nameStems.some((w) => w.startsWith(term)));
}
