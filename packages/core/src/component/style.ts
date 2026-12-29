// Reactive Style Runtime — signal-backed CSS custom properties,
// token auto-discovery from @pdxui/design, theme switching.

import { signal, computed, effect } from '../reactivity/signal';
import type { Signal, ReadonlySignal } from '../utils/types';

const isBrowser = typeof document !== 'undefined';

// ─── cssVar — Reactive CSS Custom Property ────────────────────────

/**
 * Create a reactive CSS custom property backed by a signal.
 * Changes to the signal automatically update the CSS variable on the target element.
 *
 * @param name - CSS variable name (e.g. '--primary-color')
 * @param initial - Initial value (string) or reactive getter
 * @param target - Element to set the variable on (default: document.documentElement)
 */
export function cssVar(
    name: string,
    initial: string | (() => string),
    target?: Element
): Signal<string> {
    const el = target ?? (isBrowser ? document.documentElement : null);
    const value = typeof initial === 'function'
        ? signal(initial())
        : signal(initial);

    if (el && isBrowser) {
        effect(() => {
            (el as HTMLElement).style.setProperty(name, value());
        });
    }

    return value;
}

// ─── Token Bridge — Auto-discovery from CSS ───────────────────────

/** Token bridge: reads --pdx-* CSS custom properties and creates signal wrappers. */
export interface TokenBridge {
    /** Get a token value as signal. camelCase name (e.g. 'colorPrimary' for --pdx-color-primary). */
    get(name: string): ReadonlySignal<string>;
    /** Override a token value at runtime. */
    set(name: string, value: string): void;
    /** Snapshot all current token values. */
    snapshot(): Record<string, string>;
    /** Apply a set of token values (e.g. from snapshot). */
    apply(values: Record<string, string>): void;
    /** Refresh all tokens from computed styles (e.g. after theme change). */
    refresh(): void;
    /** Disconnect the MutationObserver. Call when the bridge is no longer needed. */
    disconnect(): void;
    /** All discovered token names. */
    readonly names: string[];
}

/**
 * Create a token bridge that auto-discovers --pdx-* CSS custom properties.
 * Tokens become reactive signals that update when the theme changes.
 *
 * @param prefix - CSS variable prefix to discover (default: '--pdx-')
 * @param target - Element to read from (default: document.documentElement)
 */
export function createTokenBridge(prefix = '--pdx-', target?: Element): TokenBridge {
    const el = target ?? (isBrowser ? document.documentElement : null);
    const tokens = new Map<string, Signal<string>>();
    const discoveredNames: string[] = [];

    let observer: MutationObserver | null = null;

    // Initial discovery
    if (el && isBrowser) {
        discoverTokens(el, prefix, tokens, discoveredNames);

        // Watch for theme/scheme/density attribute changes → refresh
        observer = new MutationObserver((mutations) => {
            for (const m of mutations) {
                if (m.type === 'attributes' &&
                    (m.attributeName === 'pdx-theme' || m.attributeName === 'pdx-scheme' || m.attributeName === 'pdx-density')) {
                    requestAnimationFrame(() => refreshAll(el, prefix, tokens));
                }
            }
        });
        observer.observe(el, { attributes: true, attributeFilter: ['pdx-theme', 'pdx-scheme', 'pdx-density'] });
    }

    return {
        get(name: string): ReadonlySignal<string> {
            const cssName = camelToCssVar(name, prefix);
            let sig = tokens.get(cssName);
            if (!sig) {
                const value = el ? getComputedStyle(el as HTMLElement).getPropertyValue(cssName).trim() : '';
                sig = signal(value);
                tokens.set(cssName, sig);
            }
            return computed(() => sig!());
        },

        set(name: string, value: string): void {
            const cssName = camelToCssVar(name, prefix);
            const sig = tokens.get(cssName);
            if (sig) sig.set(value);
            if (el && isBrowser) (el as HTMLElement).style.setProperty(cssName, value);
        },

        snapshot(): Record<string, string> {
            const result: Record<string, string> = {};
            for (const [cssName, sig] of tokens) {
                result[cssVarToCamel(cssName, prefix)] = sig.peek();
            }
            return result;
        },

        apply(values: Record<string, string>): void {
            for (const [name, value] of Object.entries(values)) {
                this.set(name, value);
            }
        },

        refresh(): void {
            if (el) refreshAll(el, prefix, tokens);
        },

        disconnect(): void {
            observer?.disconnect();
            observer = null;
        },

        get names() { return discoveredNames; },
    };
}

// ─── Theme Helpers ────────────────────────────────────────────────

/** Create a theme as a record of CSS variable values. */
export function createTheme(vars: Record<string, string>): Record<string, string> {
    return { ...vars };
}

/** Apply a theme by setting all its CSS variables on target (default: :root). */
export function applyTheme(theme: Record<string, string>, target?: Element): void {
    if (!isBrowser) return;
    const el = (target ?? document.documentElement) as HTMLElement;
    for (const [name, value] of Object.entries(theme)) {
        el.style.setProperty(name, value);
    }
}

// ─── Helpers ──────────────────────────────────────────────────────

/** Discover all CSS custom properties with given prefix from computed styles. */
function discoverTokens(
    el: Element,
    prefix: string,
    tokens: Map<string, Signal<string>>,
    names: string[]
): void {
    const styles = getComputedStyle(el as HTMLElement);
    // getComputedStyle doesn't enumerate custom properties in all browsers.
    // Fallback: read from stylesheets.
    for (const sheet of document.styleSheets) {
        try {
            for (const rule of (sheet as CSSStyleSheet).cssRules) {
                if (rule instanceof CSSStyleRule && rule.selectorText === ':root') {
                    for (let i = 0; i < rule.style.length; i++) {
                        const prop = rule.style[i];
                        if (prop.startsWith(prefix)) {
                            const value = rule.style.getPropertyValue(prop).trim();
                            if (!tokens.has(prop)) {
                                tokens.set(prop, signal(value));
                                names.push(cssVarToCamel(prop, prefix));
                            }
                        }
                    }
                }
            }
        } catch {
            // Cross-origin stylesheets throw SecurityError — skip
        }
    }

    // Also read inline styles / computed values for any we missed
    for (const [cssName] of tokens) {
        const computed = styles.getPropertyValue(cssName).trim();
        if (computed) tokens.get(cssName)!.set(computed);
    }
}

/** Refresh all token signals from current computed styles. */
function refreshAll(el: Element, _prefix: string, tokens: Map<string, Signal<string>>): void {
    const styles = getComputedStyle(el as HTMLElement);
    for (const [cssName, sig] of tokens) {
        const value = styles.getPropertyValue(cssName).trim();
        if (value && value !== sig.peek()) {
            sig.set(value);
        }
    }
}

/** Convert camelCase to CSS variable: 'colorPrimary' → '--pdx-color-primary'. */
function camelToCssVar(name: string, prefix: string): string {
    if (name.startsWith('-')) return name; // Already CSS format
    const kebab = name.replace(/[A-Z]/g, m => `-${m.toLowerCase()}`);
    return `${prefix}${kebab}`;
}

/** Convert CSS variable to camelCase: '--pdx-color-primary' → 'colorPrimary'. */
function cssVarToCamel(cssName: string, prefix: string): string {
    const stripped = cssName.startsWith(prefix) ? cssName.slice(prefix.length) : cssName;
    return stripped.replace(/-([a-z])/g, (_, c) => c.toUpperCase());
}

// ─── Theme Manager — setTheme / setScheme / toggleDarkMode ──────

const THEME_KEY = 'pdx-theme';
const SCHEME_KEY = 'pdx-scheme';

// The current theme and scheme, created on their first read (#1246): an app that never reads them, nor
// sets one, reads no localStorage and runs no media query at load. Read then, they are what a setup at
// load gave, by the same precedence as `restoreTheme`: the user's saved choice, then what the author
// declared on <html>, then the OS preference.
let _themeState: { theme: Signal<string>; scheme: Signal<string> } | null = null;

// Storage can throw even on property access in a sandboxed document.
function stored(key: string): string | null {
    try { return localStorage.getItem(key); }
    catch { return null; }
}

function persist(key: string, value?: string): void {
    try {
        if (value === undefined) localStorage.removeItem(key);
        else localStorage.setItem(key, value);
    } catch { return; } // The in-memory choice still applies.
}

function themeState(): { theme: Signal<string>; scheme: Signal<string> } {
    if (_themeState) return _themeState;
    let theme = 'neutral';
    let scheme = 'light';
    if (isBrowser) {
        theme = stored(THEME_KEY) ?? document.documentElement.getAttribute('pdx-theme') ?? 'neutral';
        const authored = document.documentElement.getAttribute('pdx-scheme');
        scheme = stored(SCHEME_KEY)
            ?? (authored === 'light' || authored === 'dark' ? authored : detectSystemScheme());
    }
    return (_themeState = { theme: signal(theme), scheme: signal(scheme) });
}

function detectSystemScheme(): string {
    if (!isBrowser) return 'light';
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

// Module-level lazy readers. Restoring the document theme alone needs neither signal.
/** Current brand theme name (e.g. 'neutral', 'material', 'fluent'). */
export const currentTheme: ReadonlySignal<string> = /* @__PURE__ */ computed(() => themeState().theme());

/** Current color scheme ('light' or 'dark'). */
export const currentScheme: ReadonlySignal<string> = /* @__PURE__ */ computed(() => themeState().scheme());

// The app's browser target, defined by the pdx() plugin (#156). Read with `typeof`: an app without the
// plugin — the CDN bundle, a hand-written page — defines nothing and gets the baseline-2024 behaviour.
declare const __PDX_TARGET__: string | undefined;

/**
 * Does the design CSS read the behaviour attributes on <html>? Under baseline-2026 the pdx() plugin
 * rewrites it into style queries on the tokens themselves, which a `pdx-theme` subtree answers for
 * itself and a theme switch answers in the same frame; under baseline-2024, or with no plugin, the
 * CSS selects on the attributes and setTheme has to mirror them.
 */
function behaviourAttrsNeeded(): boolean {
    return typeof __PDX_TARGET__ === 'undefined' || __PDX_TARGET__ !== 'baseline-2026';
}

/**
 * Set the brand theme (e.g. 'material', 'fluent', 'cupertino').
 * Sets `pdx-theme` attribute on <html>, persists to localStorage, and — under baseline-2024 or
 * without the pdx() plugin — syncs behavior attributes (input-style, tab-style, card-style)
 * from the theme's CSS custom properties. Pass `{ persist: false }` when
 * the app owns persistence, for example in a shared preference cookie.
 */
export function setTheme(name: string, options?: { persist?: boolean }): void {
    themeState().theme.set(name);
    if (isBrowser) {
        document.documentElement.setAttribute('pdx-theme', name);
        if (options?.persist !== false) persist(THEME_KEY, name);
        // Sync behavior attributes from theme CSS tokens → HTML attributes
        // CSS selectors like [pdx-input-style="filled"] need these attrs
        if (behaviourAttrsNeeded()) requestAnimationFrame(() => syncBehaviorAttrs());
    }
}

// Behavior: CSS custom property → HTML attribute mapping
// Some token names differ from attribute names (e.g. --pdx-tab-indicator → pdx-tab-style)
//
// Exported because it is not only this module's business: switching themes means setting
// `pdx-theme` AND re-deriving these, and anything that changes the theme without them leaves the
// previous theme's behaviour in place — a card keeps a border it should have lost, an input keeps
// the wrong fill. A second, hand-maintained copy of this list is what
// the responsive suite would otherwise need, so it reads this one.
export const BEHAVIOR_TOKEN_MAP: [string, string][] = [
    ['--pdx-input-style', 'pdx-input-style'],
    ['--pdx-input-focus', 'pdx-input-focus'],
    ['--pdx-tab-indicator', 'pdx-tab-style'],
    ['--pdx-card-style', 'pdx-card-style'],
    // The disclosure arrow's shape, chevron, triangle or plus (#1491).
    ['--pdx-disclosure-shape', 'pdx-disclosure-shape'],
    // The loading indicator's shape: spinner, dots, bar, pulse, bars, orbit or arc (#1618).
    ['--pdx-spinner-shape', 'pdx-spinner-shape'],
    // The accordion's disclosure mark: chevron, plus-minus, caret or none (#1937).
    ['--pdx-accordion-icon', 'pdx-accordion-icon'],
];

/** Read behavior CSS custom properties and mirror as HTML attributes on <html>. */
function syncBehaviorAttrs(): void {
    if (!isBrowser) return;
    const root = document.documentElement;
    const styles = getComputedStyle(root);
    for (const [token, attr] of BEHAVIOR_TOKEN_MAP) {
        const value = styles.getPropertyValue(token).trim();
        if (value) {
            root.setAttribute(attr, value);
        } else {
            root.removeAttribute(attr);
        }
    }
}

/** While the scheme follows the OS: the query listened to and its listener, so a choice can stop it. */
let _followed: { query: MediaQueryList; apply: () => void } | null = null;

function applyScheme(scheme: string): void {
    themeState().scheme.set(scheme);
    if (isBrowser) document.documentElement.setAttribute('pdx-scheme', scheme);
}

/**
 * Set the color scheme: 'light', 'dark', or 'system'. With `{ persist: false }`
 * the active scheme changes without writing or removing any saved choice.
 * 'light' and 'dark' set `pdx-scheme` on <html> and persist the choice to localStorage.
 * 'system' forgets the stored choice and follows `prefers-color-scheme`, live: the page turns dark
 * when the OS does, with the page open, until 'light' or 'dark' is chosen. `getScheme()` and
 * `currentScheme` still say the scheme in force, 'light' or 'dark'.
 */
export function setScheme(scheme: 'light' | 'dark' | 'system', options?: { persist?: boolean }): void {
    if (_followed) {
        _followed.query.removeEventListener('change', _followed.apply);
        _followed = null;
    }
    if (scheme !== 'system') {
        applyScheme(scheme);
        if (isBrowser && options?.persist !== false) persist(SCHEME_KEY, scheme);
        return;
    }
    if (!isBrowser) { applyScheme(detectSystemScheme()); return; }
    if (options?.persist !== false) persist(SCHEME_KEY);
    const query = window.matchMedia('(prefers-color-scheme: dark)');
    const apply = () => applyScheme(query.matches ? 'dark' : 'light');
    query.addEventListener('change', apply);
    _followed = { query, apply };
    apply();
}

/** Get the current theme name. */
export function getTheme(): string {
    return themeState().theme.peek();
}

/** Get the current color scheme. */
export function getScheme(): string {
    return themeState().scheme.peek();
}

/** Toggle between 'light' and 'dark' color schemes. */
export function toggleDarkMode(): void {
    setScheme(themeState().scheme.peek() === 'dark' ? 'light' : 'dark');
}

/**
 * Apply the stored theme and scheme to <html>: what an app with the design system does as it starts.
 * Run by the boot module `boot/theme.ts`, which the `pdx()` plugin imports into such an app's entry,
 * and which the IIFE build and `@pdxui/framework` import (#1246). Nothing in this module runs it at
 * load: an app without the design system reads no storage.
 *
 * ⚠️ Precedence: **the user's saved choice, then what the AUTHOR declared in the document, then the
 * OS preference.** Without the middle one, a `<html pdx-scheme="light">` written in index.html
 * would be overwritten before anything rendered, on any machine whose OS is set to dark, with no
 * warning. The author's scheme is left as it is, and read as the current one (`themeState`), so
 * `getScheme()` and `toggleDarkMode()` start from what is actually on screen.
 *
 * A system preference is a DEFAULT, not an instruction: it applies when nobody has said otherwise.
 */
export function restoreTheme(): void {
    if (!isBrowser) return;
    const storedTheme = stored(THEME_KEY);
    const storedScheme = stored(SCHEME_KEY);
    const authored = document.documentElement.getAttribute('pdx-scheme');

    if (storedTheme) {
        document.documentElement.setAttribute('pdx-theme', storedTheme);
    }
    if (storedScheme) {
        document.documentElement.setAttribute('pdx-scheme', storedScheme);
    } else if (authored !== 'light' && authored !== 'dark' && detectSystemScheme() === 'dark') {
        document.documentElement.setAttribute('pdx-scheme', 'dark');
    }
    // Sync behavior attrs from theme tokens on initial load
    if (behaviourAttrsNeeded()) requestAnimationFrame(() => syncBehaviorAttrs());
}

// ─── Shadow-root styles ────────────────────────────────────────────

/** One constructed sheet per component id, shared by every instance that adopts it. */
const _shadowSheets = new Map<string, { sheet: CSSStyleSheet; css: string }>();

/**
 * Put a component's CSS inside a shadow root.
 *
 * Emitted by the compiler for a `<template shadow>` component, and the reason it has to exist: the
 * light-DOM path appends a `<style>` to `document.head`, and a document stylesheet does not cross a
 * shadow boundary. A shadow component whose styles went to the head would render unstyled, with
 * every piece individually correct.
 *
 * One constructed stylesheet per component, adopted by every instance — so a hundred rows share one
 * sheet, and an HMR update to it reaches all of them at once. Where constructable stylesheets are
 * not available the fallback is a `<style>` element per root, which is correct and merely heavier.
 */
export function __adoptStyles(root: ShadowRoot | null | undefined, css: string, id: string): void {
    if (!root) return;

    if (typeof CSSStyleSheet === 'function' && 'adoptedStyleSheets' in root) {
        try {
            let entry = _shadowSheets.get(id);
            if (!entry) {
                const sheet = new CSSStyleSheet();
                sheet.replaceSync(css);
                entry = { sheet, css };
                _shadowSheets.set(id, entry);
            } else if (entry.css !== css) {
                // An HMR pass with new CSS: replacing the shared sheet updates every root that has
                // already adopted it, which is the point of sharing it.
                entry.sheet.replaceSync(css);
                entry.css = css;
            }
            if (!root.adoptedStyleSheets.includes(entry.sheet)) {
                root.adoptedStyleSheets = [...root.adoptedStyleSheets, entry.sheet];
            }
            return;
        } catch {
            // A browser that has the constructor and refuses the assignment: fall through.
        }
    }

    const existing = root.querySelector(`style[data-pdx-s="${id}"]`);
    if (existing) {
        if (existing.textContent !== css) existing.textContent = css;
        return;
    }
    const el = document.createElement('style');
    el.setAttribute('data-pdx-s', id);
    el.textContent = css;
    root.appendChild(el);
}
