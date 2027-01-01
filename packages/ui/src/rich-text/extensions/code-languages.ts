// The languages a code block can be written in: their names, and the short names an author types.
// Apart from the tokenizer (code-highlight.ts), which the view loads when a document has a code block
// with a language: the toolbar's menu and the input rules read these, and need no tokenizer to.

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
