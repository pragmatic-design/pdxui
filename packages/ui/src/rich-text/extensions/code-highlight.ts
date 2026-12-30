// ── Code Block Syntax Highlighting ────────────────────────────────
import { pdxTokens } from '../../code-editor/pdx-color';
// Uses simple regex-based tokenization (not a full parser).
// Produces span elements with class names for styling.

export interface Token {
  type: TokenType;
  value: string;
}

export type TokenType = 'keyword' | 'string' | 'comment' | 'number' | 'operator' | 'punctuation' | 'function' | 'type' | 'variable' | 'plain';

// ── Tokenizer Engine ──────────────────────────────────────────

// Allocate lookup sets only for languages the document actually uses.
function vocabulary(source: string) {
  let words: Set<string> | undefined;
  return (word: string) => (words ??= new Set(source.split(' '))).has(word);
}

interface LangDef {
  keywords: (word: string) => boolean;
  types?: (word: string) => boolean;
  comment: { line?: string; blockStart?: string; blockEnd?: string };
  string: string[];     // quote chars
  operators?: string[];
}

const LANGS: Record<string, LangDef> = {
  javascript: {
    keywords: vocabulary('const let var function return if else for while do switch case break continue new delete typeof instanceof in of class extends import export default from async await try catch finally throw yield this super null undefined true false void'),
    types: vocabulary('Array Object String Number Boolean Map Set Promise Date RegExp Error Symbol BigInt'),
    comment: { line: '//', blockStart: '/*', blockEnd: '*/' },
    string: ["'", '"', '`'],
    operators: ['=>', '===', '!==', '==', '!=', '>=', '<=', '&&', '||', '??', '?.', '++', '--', '**', '...'],
  },
  typescript: {
    keywords: vocabulary('const let var function return if else for while do switch case break continue new delete typeof instanceof in of class extends import export default from async await try catch finally throw yield this super null undefined true false void type interface enum namespace declare abstract implements readonly as is keyof infer never unknown any'),
    types: vocabulary('Array Object String Number Boolean Map Set Promise Date RegExp Error Symbol BigInt Record Partial Required Readonly Pick Omit Exclude Extract'),
    comment: { line: '//', blockStart: '/*', blockEnd: '*/' },
    string: ["'", '"', '`'],
    operators: ['=>', '===', '!==', '==', '!=', '>=', '<=', '&&', '||', '??', '?.', '++', '--', '**', '...'],
  },
  python: {
    keywords: vocabulary('def return if elif else for while break continue pass class import from as try except finally raise with yield lambda and or not in is True False None global nonlocal del assert async await'),
    types: vocabulary('int float str bool list dict tuple set bytes type object Exception'),
    comment: { line: '#' },
    string: ["'", '"', "'''", '"""'],
  },
  java: {
    keywords: vocabulary('public private protected static final abstract class interface extends implements new return if else for while do switch case break continue try catch finally throw throws import package this super void null true false instanceof synchronized volatile transient native enum record var sealed permits'),
    types: vocabulary('int long double float boolean char byte short String Integer Long Double Float Boolean List Map Set Optional Stream'),
    comment: { line: '//', blockStart: '/*', blockEnd: '*/' },
    string: ['"'],
  },
  csharp: {
    keywords: vocabulary('public private protected internal static readonly const class struct record interface enum abstract sealed virtual override new return if else for foreach while do switch case break continue try catch finally throw using namespace this base null true false typeof is as in out ref params async await yield var dynamic partial where get set init required field'),
    types: vocabulary('int long double float decimal bool char byte string object void Task List Dictionary IEnumerable Action Func Span ReadOnlySpan'),
    comment: { line: '//', blockStart: '/*', blockEnd: '*/' },
    string: ['"', "'"],
  },
  go: {
    keywords: vocabulary('func return if else for range switch case break continue go select chan defer fallthrough goto map struct interface type package import const var nil true false iota'),
    types: vocabulary('int int8 int16 int32 int64 uint uint8 uint16 uint32 uint64 float32 float64 complex64 complex128 bool byte rune string error any'),
    comment: { line: '//', blockStart: '/*', blockEnd: '*/' },
    string: ['"', "'", '`'],
  },
  rust: {
    keywords: vocabulary('fn let mut const return if else for while loop match break continue struct enum impl trait pub use mod crate self super where async await move ref type dyn unsafe extern as in true false'),
    types: vocabulary('i8 i16 i32 i64 i128 u8 u16 u32 u64 u128 f32 f64 bool char str String Vec Option Result Box Rc Arc HashMap HashSet usize isize'),
    comment: { line: '//', blockStart: '/*', blockEnd: '*/' },
    string: ['"'],
  },
  html: {
    keywords: vocabulary(''),
    comment: { blockStart: '<!--', blockEnd: '-->' },
    string: ['"', "'"],
  },
  css: {
    keywords: vocabulary('import media keyframes font-face supports layer container var calc min max clamp'),
    comment: { blockStart: '/*', blockEnd: '*/' },
    string: ['"', "'"],
  },
  sql: {
    keywords: vocabulary('SELECT FROM WHERE AND OR NOT IN IS NULL INSERT INTO VALUES UPDATE SET DELETE CREATE TABLE ALTER DROP INDEX JOIN LEFT RIGHT INNER OUTER ON GROUP BY ORDER ASC DESC HAVING LIMIT OFFSET UNION ALL DISTINCT AS CASE WHEN THEN ELSE END EXISTS BETWEEN LIKE COUNT SUM AVG MAX MIN'),
    comment: { line: '--', blockStart: '/*', blockEnd: '*/' },
    string: ["'"],
  },
};

// Aliases
LANGS.js = LANGS.javascript;
LANGS.ts = LANGS.typescript;
LANGS.py = LANGS.python;
LANGS.cs = LANGS.csharp;
LANGS.rs = LANGS.rust;

// ── Tokenize ──────────────────────────────────────────────────

export function tokenize(code: string, language: string): Token[] {
  if (language.toLowerCase() === 'pdx') {
    return pdxTokens(code).map(({ token, text }) => ({
      type: token === 'string' || token === 'comment' ? token : token === 'literal' ? 'number'
        : token === 'tag' || token === 'type' || token === 'selector' ? 'type' : token === 'function' ? 'function'
        : token === 'attribute' || token === 'property' || token === 'variable' ? 'variable' : token ? 'keyword' : 'plain',
      value: text,
    }));
  }
  const lang = LANGS[language.toLowerCase()];
  if (!lang) return [{ type: 'plain', value: code }];

  const tokens: Token[] = [];
  let i = 0;

  // Coalesce as we scan. Each run is allocated once, even for long sequences
  // of plain text, whitespace and punctuation.
  function emit(type: TokenType, value: string) {
    const last = tokens[tokens.length - 1];
    if (last?.type === type) last.value += value;
    else tokens.push({ type, value });
    i += value.length;
  }

  const atCursor = (value: string) => code.startsWith(value, i);
  const { blockStart, blockEnd, line } = lang.comment;
  while (i < code.length) {
    if (blockStart && blockEnd && atCursor(blockStart)) {
      const end = code.indexOf(blockEnd, i + blockStart.length);
      emit('comment', code.slice(i, end < 0 ? code.length : end + blockEnd.length));
      continue;
    }
    if (line && atCursor(line)) {
      const end = code.indexOf('\n', i);
      emit('comment', code.slice(i, end < 0 ? code.length : end));
      continue;
    }
    const quote = lang.string.find(atCursor);
    if (quote) {
      emit('string', code.slice(i, findStringEnd(code, i + quote.length, quote)));
      continue;
    }
    const number = code.slice(i).match(/^(?:0x[\da-fA-F]+|0b[01]+|0o[0-7]+|\d+\.?\d*(?:e[+-]?\d+)?)/);
    if (number && (i === 0 || !/\w/.test(code[i - 1]))) {
      emit('number', number[0]);
      continue;
    }
    const ch = code[i];
    const op = lang.operators?.find(atCursor);
    if (op || '+-*/%=<>!&|^~?:'.includes(ch)) {
      emit('operator', op || ch);
      continue;
    }
    if ('(){}[].,;@#'.includes(ch)) {
      emit('punctuation', ch);
      continue;
    }

    // Words (identifiers, keywords)
    const wordMatch = code.slice(i).match(/^[a-zA-Z_$][\w$]*/);
    if (wordMatch) {
      const word = wordMatch[0];
      let type: TokenType = 'plain';

      if (lang.keywords(word)) {
        type = 'keyword';
      } else if (lang.types?.(word)) {
        type = 'type';
      } else if (code[i + word.length] === '(') {
        type = 'function';
      } else if (/^[A-Z]/.test(word)) {
        type = 'type'; // PascalCase → likely a type
      }

      emit(type, word);
      continue;
    }
    emit('plain', code.slice(i).match(/^\s+/)?.[0] ?? ch);
  }

  return tokens;
}

function findStringEnd(code: string, start: number, quote: string): number {
  let i = start;
  while (i < code.length) {
    if (code[i] === '\\') { i += 2; continue; }
    if (code.startsWith(quote, i)) return i + quote.length;
    if (quote.length === 1 && code[i] === '\n') return i; // single-line string
    i++;
  }
  return code.length;
}

// ── Render to HTML ────────────────────────────────────────────

export function highlightToHTML(code: string, language: string): string {
  const tokens = tokenize(code, language);
  return tokens.map(t => {
    const escaped = t.value
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
    if (t.type === 'plain') return escaped;
    return `<span class="pdx-hl-${t.type}">${escaped}</span>`;
  }).join('');
}

/** List of supported languages */
export const SUPPORTED_LANGUAGES = [
  'javascript', 'typescript', 'python', 'java', 'csharp',
  'go', 'rust', 'html', 'css', 'sql', 'pdx',
];

/**
 * Each supported language's name, as the code-block menu shows it (#1855). Names of languages, not
 * words: they are the same in every locale, and are not in the component strings.
 */
export const LANGUAGE_NAMES: Readonly<Record<string, string>> = {
  javascript: 'JavaScript', typescript: 'TypeScript', python: 'Python', java: 'Java', csharp: 'C#',
  go: 'Go', rust: 'Rust', html: 'HTML', css: 'CSS', sql: 'SQL', pdx: 'PDX',
};

/** Aliases */
export const LANGUAGE_ALIASES: Record<string, string> = {
  js: 'javascript', ts: 'typescript', py: 'python',
  cs: 'csharp', rs: 'rust',
};
