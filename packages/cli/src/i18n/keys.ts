// Shared i18n tooling helpers: scan source for $t() keys, load/flatten locale dictionaries.
// Used by the `pdx i18n` subcommands (extract / types / validate).

import { readFileSync } from 'fs';
import { basename } from 'path';
import { findFiles } from '../find-files';

/**
 * Match a `$t(` call whose first argument STARTS with a string literal.
 * Groups: [1] the quote, [2] the literal, [3] a `+` when the literal is concatenated with something.
 *
 * A key is only a key when the whole argument is that literal. `$t('nav.' + key)` and
 * `` $t(`nav.${key}`) `` compose one at runtime, and the literal is a PREFIX: recording it as a key
 * would report `nav.` as missing (it is not a key, so of course nothing translates it) and leave
 * every real `nav.*` entry among the orphans, because no static key names it.
 */
const T_CALL = /\$t\s*\(\s*(['"`])([^'"`]*)\1\s*(\+)?/g;

/** The keys and the prefixes a scan found, each mapped to the files it appears in. */
export interface UsedKeys {
    /** Whole-literal arguments: `$t('page.title')`. */
    keys: Map<string, Set<string>>;
    /** The literal part of a composed argument: `$t('nav.' + k)` → `nav.`. */
    prefixes: Map<string, Set<string>>;
}

/**
 * The component-string namespaces the library registers with `registerComponentStrings()`.
 *
 * They are NOT `$t` keys. `getComponentString('router', 'notFound')` reads a separate registry, set
 * with `setComponentStrings` / `setLocaleStrings`, and `$t('router.notFound')` renders the raw key —
 * on a 404 page, for instance. Two registries, easy to confuse when
 * the key exists in one of them, so a `$t` key under one of these namespaces is reported by name
 * instead of being counted as an ordinary missing translation.
 *
 * Kept in lockstep with the sources by `tests/i18n-component-namespaces.test.ts`: every
 * `registerComponentStrings()` call, one per ui component's `<name>-strings.ts` (#1272, #1975).
 */
export const COMPONENT_STRING_NAMESPACES: readonly string[] = [
    'alert-dialog', 'app-layout', 'app-shell', 'auto-form', 'autocomplete', 'avatar-group', 'badge',
    'banner', 'barcode', 'block-editor', 'bottom-nav', 'bottom-sheet', 'breadcrumb', 'bulk-actions',
    'calendar', 'captcha', 'carousel', 'cascader', 'chart', 'chat', 'chip', 'code-editor', 'code-scanner', 'code-viewer',
    'color-gradient', 'color-picker', 'command', 'context-menu', 'copy-button', 'data-error', 'data-grid',
    'date-picker', 'diagram', 'diagram-resize', 'dialog', 'diff-viewer', 'drawer', 'dropdown-menu',
    'edit-drawer', 'empty-state', 'entity-grid', 'error-boundary', 'fab', 'field', 'field-group',
    'field-list', 'fieldset', 'file-manager', 'file-upload', 'filter-builder', 'form', 'form-actions',
    'form-template', 'gantt', 'image', 'image-editor', 'infinite-scroll', 'inline-edit', 'input',
    'json-editor', 'kanban', 'kanban-tools', 'knowledge-graph', 'knowledge-graph-3d', 'list', 'listbox',
    'localized-input', 'map', 'mention', 'menubar', 'nav-menu', 'navbar', 'notification-center',
    'number-input', 'org-chart', 'otp-input', 'overlay', 'page-header', 'pagination', 'password-input',
    'pdf-viewer', 'pivot-grid', 'popconfirm', 'popover', 'progress', 'qr-code', 'rating',
    'recurrence-editor', 'relation-picker', 'rich-text', 'router', 'scheduler', 'search-input', 'select',
    'share', 'shared', 'sidebar', 'signature-pad', 'slider', 'sortable-list', 'sparkline', 'speech-button',
    'spinner', 'split-button', 'splitter', 'switch', 'tabs', 'tag-input', 'textarea', 'time-picker',
    'timeline', 'toast', 'toolbar', 'transfer', 'tree-select', 'validation', 'video-editor', 'video-player',
    'wizard', 'workflow', 'workflow-editor',
];

/**
 * The languages `@pdxui/ui/locales` ships the library's strings in, besides the English every component
 * registers (#1684). The CLI cannot load that module, which imports each language for a browser, so the
 * tags are data here, held to ui's `uiLocales` by `tests/i18n-shipped-locales.test.ts`.
 */
export const SHIPPED_UI_LOCALES: readonly string[] = ['it', 'de', 'fr', 'es', 'pt', 'pt-PT', 'nl', 'pl', 'sv', 'cs', 'ru', 'uk', 'tr', 'ar', 'he', 'ja', 'ko', 'zh-Hans', 'zh-Hant', 'hi', 'id', 'vi', 'th'];

/**
 * The locales whose shipped module is named by a script (#1688), by lowercase tag: a copy of
 * `uiLocaleScripts` in ui's `src/locales/index.ts`, held to it by `tests/i18n-shipped-locales.test.ts`.
 */
export const UI_LOCALE_SCRIPTS: Readonly<Record<string, string>> = {
    zh: 'zh-Hans',
    'zh-cn': 'zh-Hans',
    'zh-sg': 'zh-Hans',
    'zh-tw': 'zh-Hant',
    'zh-hk': 'zh-Hant',
    'zh-mo': 'zh-Hant',
};

/**
 * Whether the library's components speak a locale: English, a shipped tag, the script table's, or the
 * language of one, as `uiLocaleFor()` resolves it (`it-IT` reads `it`, `zh-TW` reads `zh-Hant`).
 */
export function libraryShipsLocale(locale: string): boolean {
    const subtags = locale.toLowerCase().split('-');
    const head = subtags.slice(0, 2).join('-');
    const shipped = SHIPPED_UI_LOCALES.map(tag => tag.toLowerCase());
    return subtags[0] === 'en'
        || shipped.includes(head)
        || Object.hasOwn(UI_LOCALE_SCRIPTS, head)
        || shipped.includes(subtags[0]);
}

/** Scan .pdx, TypeScript and JavaScript sources (.ts/.tsx/.js/.jsx/.mjs) under root for $t() arguments. */
export async function scanUsedKeys(root: string): Promise<UsedKeys> {
    const files = await findFiles(['**/*.{pdx,ts,tsx,js,jsx,mjs}'], {
        cwd: root,
        ignore: ['**/node_modules/**', '**/dist/**', '**/.git/**', '**/*.d.ts'],
    });
    const keys = new Map<string, Set<string>>();
    const prefixes = new Map<string, Set<string>>();
    const record = (map: Map<string, Set<string>>, value: string, file: string) => {
        const set = map.get(value) ?? new Set<string>();
        set.add(file);
        map.set(value, set);
    };
    for (const file of files) {
        let src: string;
        try { src = readFileSync(file, 'utf-8'); } catch { continue; }
        let m: RegExpExecArray | null;
        T_CALL.lastIndex = 0;
        while ((m = T_CALL.exec(src)) !== null) {
            const literal = m[2];
            const hole = literal.indexOf('${');
            if (hole >= 0) record(prefixes, literal.slice(0, hole), file);      // `nav.${k}`
            else if (m[3]) record(prefixes, literal, file);                     // 'nav.' + k
            else record(keys, literal, file);
        }
    }
    return { keys, prefixes };
}

/** What `validate` reports for one dictionary. */
export interface ValidationReport {
    /** Used as a whole literal, absent from the dictionary. */
    missing: string[];
    /** In the dictionary, named by no key and covered by no prefix. */
    orphan: string[];
    /** Asked of `$t` but owned by the component-string registry — a different registry, not a gap. */
    componentStrings: string[];
    /** A composed key whose prefix matches no entry at all: it resolves to the raw key, every time. */
    unmatchedPrefixes: string[];
}

/** Compare what the source asks for with what one dictionary holds. */
export function buildReport(
    keys: Map<string, Set<string>>,
    prefixes: Map<string, Set<string>>,
    messages: Map<string, string>,
): ValidationReport {
    const present = new Set(messages.keys());
    const prefixList = [...prefixes.keys()];
    const covered = (key: string) => prefixList.some(p => key.startsWith(p));
    const ownedByComponentRegistry = (key: string) =>
        COMPONENT_STRING_NAMESPACES.includes(key.split('.')[0]);

    const absent = [...keys.keys()].filter(k => !present.has(k));
    return {
        missing: absent.filter(k => !ownedByComponentRegistry(k)).sort(),
        componentStrings: absent.filter(ownedByComponentRegistry).sort(),
        orphan: [...present].filter(k => !keys.has(k) && !covered(k)).sort(),
        unmatchedPrefixes: prefixList.filter(p => ![...present].some(k => k.startsWith(p))).sort(),
    };
}

export interface LocaleDictionary {
    locale: string;
    file: string;
    messages: Map<string, string>;
}

export interface DictionaryLoad {
    dictionaries: LocaleDictionary[];
    /** Files that failed to parse — surfaced so the caller can hard-fail (don't skip silently). */
    malformed: { file: string; error: string }[];
    /** The globs that were searched, so a miss can be explained instead of guessed. */
    searched: string[];
}

/**
 * Where a dictionary lives, by convention, in the order they are searched.
 *
 * There are three conventions: `translations/`, and the recipe's
 * `import it from './locales/it.json'` two lines above
 * `createI18nLoader({ basePath: '/locales' })` — which serves `public/locales/`. All three are
 * documented somewhere, so all three are searched, and `--dicts` overrides the lot.
 */
export const DEFAULT_DICT_GLOBS: readonly string[] = [
    'translations/*.json',
    'locales/*.json',
    'public/locales/*.json',
];

/**
 * Load locale dictionaries, flattening nested objects to dot keys.
 * Skips the extraction artifact `template.json`. The file's base name is the locale (en.json → en).
 * Parse failures are RETURNED (not swallowed) so `validate` can treat them as errors.
 */
export async function loadDictionaries(
    bases: string | string[],
    globs: readonly string[] = DEFAULT_DICT_GLOBS,
): Promise<DictionaryLoad> {
    const roots = (Array.isArray(bases) ? bases : [bases]).filter((b, i, all) => all.indexOf(b) === i);
    const dictionaries: LocaleDictionary[] = [];
    const malformed: { file: string; error: string }[] = [];
    const searched: string[] = [];
    const seen = new Set<string>();
    for (const root of roots) {
        for (const glob of globs) searched.push(`${root}/${glob}`);
        const files = await findFiles([...globs], { cwd: root, ignore: ['**/node_modules/**'] });
        for (const file of files) {
            if (seen.has(file)) continue;
            seen.add(file);
            const locale = basename(file, '.json');
            if (locale === 'template') continue;
            try {
                const json = JSON.parse(readFileSync(file, 'utf-8')) as Record<string, unknown>;
                dictionaries.push({ locale, file, messages: flatten(json) });
            } catch (e) {
                malformed.push({ file, error: e instanceof Error ? e.message : String(e) });
            }
        }
    }
    return { dictionaries, malformed, searched };
}

/** Flatten a nested message object to a flat Map of dot-notation keys → string values. */
export function flatten(obj: Record<string, unknown>, prefix = ''): Map<string, string> {
    const out = new Map<string, string>();
    for (const [k, v] of Object.entries(obj)) {
        const key = prefix ? `${prefix}.${k}` : k;
        if (v && typeof v === 'object' && !Array.isArray(v)) {
            for (const [nk, nv] of flatten(v as Record<string, unknown>, key)) out.set(nk, nv);
        } else {
            out.set(key, String(v));
        }
    }
    return out;
}

/** Build a nested object from sorted dot-notation keys (leaf value = ''). For extract templates. */
export function nestKeys(keys: string[]): Record<string, unknown> {
    const root: Record<string, unknown> = {};
    for (const key of [...keys].sort()) {
        const parts = key.split('.');
        let cur = root;
        for (let i = 0; i < parts.length - 1; i++) {
            if (typeof cur[parts[i]] !== 'object' || cur[parts[i]] === null) cur[parts[i]] = {};
            cur = cur[parts[i]] as Record<string, unknown>;
        }
        cur[parts[parts.length - 1]] = '';
    }
    return root;
}
