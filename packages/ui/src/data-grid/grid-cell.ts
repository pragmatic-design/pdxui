// Rendering of one data-grid cell — the ONE place (used by grid-body and grid-virtual → no drift).
// Order: 1) the typed cell (safe, textContent) → 2) format (a function, or a named format) → 3) the type's default.

import type { AnyColumn } from './grid-context';
import { sanitizeUrl, DEV, numberFormatOptions, dateFormatOptions } from '@pdxui/core';
import type { ColumnDef, CellAction } from '@pdxui/core';
import { openGridMenu } from './grid-menu';
import { t } from './grid-i18n';
import { onActivate } from './grid-delegate';
import { defineIcons } from '../icon/icon-map';
import iconMoreHorizontal from '../icon/pragmatic/more-horizontal';
import { GLYPH_CHECK, GLYPH_CLOSE, glyphElement } from '../shared/glyph-data';
import { resolveLocale, numberFormat } from '../shared/locale';

// ─── Numbers and dates, in the app's locale (#1524) ────────────
// The grid formatted with the BROWSER's locale (`toLocaleString()`, `Intl.NumberFormat(undefined)`),
// so an app set to English on an Italian machine read Italian numbers in its grid and English ones in
// its statistics; and a currency with none named was euros. A cell's own `locale` wins, then the
// app's, then the page's `lang`, then the browser's (shared/locale.ts).

/** The locale a cell formats in. */
function cellLocale(own?: string): string {
    return resolveLocale(document.documentElement, own);
}

const dateFormats = new Map<string, Intl.DateTimeFormat>();
function dateFormat(locale: string, options?: Intl.DateTimeFormatOptions): Intl.DateTimeFormat {
    const key = options ? `${locale}|${JSON.stringify(options)}` : locale;
    let f = dateFormats.get(key);
    if (!f) { f = new Intl.DateTimeFormat(locale, options); dateFormats.set(key, f); }
    return f;
}

/**
 * `value` in the format named `name` — a date format for a `date` column, a number format otherwise —
 * in the cell's locale; null when no format has that name (said once, PDX_UNKNOWN_FORMAT), so the
 * column's type formats it.
 */
function namedFormat(value: unknown, name: string, type: string): string | null {
    if (type === 'date') {
        const options = dateFormatOptions(name);
        if (!options) return null;
        if (value == null) return '—';
        const d = value instanceof Date ? value : new Date(value as string);
        return Number.isNaN(d.getTime()) ? String(value) : dateFormat(cellLocale(), options).format(d);
    }
    const options = numberFormatOptions(name);
    if (!options) return null;
    if (value == null) return '—';
    const n = Number(value);
    return Number.isNaN(n) ? String(value) : numberFormat(cellLocale(), options).format(n);
}

// One notice per column with a currency cell that names no currency.
const _warnedNoCurrency = new WeakSet<object>();

/**
 * An amount: in `code`'s currency when one is named; with none, a number with two decimals and a dev
 * warning, never a currency assumed (it was EUR). An invalid code is the number alone.
 */
function money(value: unknown, code: string | undefined, locale: string | undefined, col: AnyColumn): string {
    const n = Number(value);
    if (Number.isNaN(n)) return String(value);
    const loc = cellLocale(locale);
    if (code) {
        try { return numberFormat(loc, { style: 'currency', currency: code }).format(n); } catch (err) {
            if (!(err instanceof RangeError)) throw err;
        }
    } else if (DEV && !_warnedNoCurrency.has(col.def)) {
        _warnedNoCurrency.add(col.def);
        console.warn(`[pdx] data-grid: column '${(col.def as { field?: string }).field ?? col.field}' is type currency with no currency: `
            + `it is shown as a number. Name it on the column: currency: 'EUR'.`);
    }
    return numberFormat(loc, { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(n);
}

/**
 * A boolean drawn as a mark: the check or the cross as an SVG glyph, with its word (Yes / No) for
 * assistive technology. It was the character ✓ or ✗, drawn by a fallback font and read out as
 * «check mark» (#1507).
 */
function booleanMark(span: HTMLElement, value: boolean): void {
    const word = document.createElement('span');
    word.className = 'pdx-sr-only';
    word.textContent = t(value ? 'filter.yes' : 'filter.no');
    span.append(glyphElement(value ? GLYPH_CHECK : GLYPH_CLOSE), word);
}

/** `pdx-icon` the first time a cell action names an icon: a use that draws none never pays for the icon set. */
function loadIcon(): void {
    if (!customElements.get('pdx-icon')) void import('../icon/pdx-icon.pdx');
}

// One-time notice per column when `format` returns markup, which is shown as text (#292).
const _warnedHtmlFormat = new WeakSet<object>();
// One-time notice per column when `cell` is set to something that is not a known CellSpec.
const _warnedUnknownCell = new WeakSet<object>();

/**
 * `cell: (row) => '…'` is truthy, has no `kind`, and matches no case below: without this the column
 * would fall through to its default in silence. A spec whose kind the grid does not know lands here too, so the message names it.
 */
function warnUnknownCell(col: AnyColumn, cell: unknown): void {
    if (_warnedUnknownCell.has(col.def)) return;
    _warnedUnknownCell.add(col.def);
    const got = typeof cell === 'function'
        ? 'a function'
        : typeof cell === 'object' && cell !== null && 'kind' in cell
            ? `a spec of kind '${String((cell as { kind: unknown }).kind)}'`
            : `${typeof cell === 'object' ? 'an object with no kind' : 'a ' + typeof cell}`;
    if (DEV) console.warn(
        `[pdx-data-grid] column "${(col.def as { field?: string }).field ?? '?'}": cell: got ${got}, which the grid ` +
        `does not render. cell: takes what a cell builder returns — badge(), status(), link(), currency(), ` +
        `dateCell(), booleanIcon(), actions(), rowMenu(). To relabel a value, use format: (value, row) => '…'. ` +
        `The column shows its default rendering instead.`,
    );
}

/**
 * What a badge or a status cell SAYS: the column's `format` when it has a function one, else the
 * value. The tone stays keyed by the value — `tones: { active: 'success' }` — and the label is the
 * reader's: a stored `active` shows «Attivo». Text, never markup: it goes to
 * `textContent`, which is the point of a typed cell.
 */
function cellLabel(raw: string, value: unknown, col: AnyColumn, row: Record<string, unknown>): string {
    const format = (col.def as { format?: unknown }).format;
    if (typeof format !== 'function') return raw;
    const label = (format as (v: unknown, r: Record<string, unknown>) => unknown)(value, row);
    return label == null ? '' : String(label);
}

/**
 * Text in its own element, never a bare node in the cell: `.pdx-dg-td` is a flex container, and in
 * one `text-overflow` does not apply — a long subject would be cut mid-word with no ellipsis and no
 * way to read the rest. The element clips with an ellipsis, and names its whole text in a
 * `title` when, and only when, it is actually cut — measured as the pointer arrives, by the body's
 * listener (grid-delegate.ts), so a cell that fits carries no tooltip repeating what it already shows.
 */
function textCell(node: Text): HTMLElement {
    const span = document.createElement('span');
    span.className = 'pdx-dg-td-text';
    span.appendChild(node);
    return span;
}

/**
 * A row's action buttons, as an `actions()` cell draws them: quiet icons, a `danger` tone that shows on
 * hover. The editable grid's own Edit and Delete are drawn by it too (#1527), so the two look the same.
 */
export function renderActions(list: readonly CellAction[], row: Record<string, unknown>): HTMLElement {
    const wrap = document.createElement('div');
    wrap.className = 'pdx-dg-actions';
    for (const act of list) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'pdx-dg-action' + (act.tone ? ' pdx-dg-action-' + act.tone : '');
        // Always give the button an accessible name; icon-only buttons fall back to the icon.
        const label = typeof act.label === 'function' ? act.label(row) : act.label;
        const accName = label || act.icon;
        if (accName) btn.setAttribute('aria-label', accName);
        if (act.icon) {
            loadIcon();
            const ic = document.createElement('pdx-icon');
            ic.setAttribute('name', act.icon);
            btn.appendChild(ic);
        } else if (label) {
            btn.textContent = label;
        }
        onActivate(btn, () => act.onClick(row));
        wrap.appendChild(btn);
    }
    return wrap;
}

export function renderCellNode(value: unknown, col: AnyColumn, row: Record<string, unknown>): Node {
    const node = renderCellContent(value, col, row);
    return node.nodeType === Node.TEXT_NODE ? textCell(node as Text) : node;
}

function renderCellContent(value: unknown, col: AnyColumn, row: Record<string, unknown>): Node {
    // 1. The typed cell contract (preferred, and SAFE: no innerHTML of the value — only built DOM).
    const cell = col.def.cell;
    if (cell) {
        switch (cell.kind) {
            case 'badge': {
                const one = (item: unknown): HTMLElement => {
                    const v = item == null ? '' : String(item);
                    const tone = cell.tone ?? cell.tones?.[v] ?? 'muted';
                    const span = document.createElement('span');
                    span.className = 'pdx-dg-badge pdx-dg-badge-' + tone;
                    span.textContent = cellLabel(v, item, col, row);
                    return span;
                };
                // A LIST of values — a record's categories — is a badge each, toned and labelled by
                // its own value; stringified it would be one grey «a,b».
                if (!Array.isArray(value)) return one(value);
                const list = document.createElement('span');
                list.className = 'pdx-dg-badges';
                for (const item of value) list.appendChild(one(item));
                // The list stays on one line and is cut where the cell ends: the title names them all.
                if (value.length > 0) list.title = [...list.children].map((b) => b.textContent).join(', ');
                return list;
            }
            case 'status': {
                const v = value == null ? '' : String(value);
                const tone = cell.tone ?? cell.tones?.[v] ?? 'muted';
                const span = document.createElement('span');
                span.className = 'pdx-dg-status pdx-dg-status-' + tone;
                const dot = document.createElement('span');
                dot.className = 'pdx-dg-status-dot';
                span.appendChild(dot);
                span.appendChild(document.createTextNode(cellLabel(v, value, col, row)));
                return span;
            }
            case 'link': {
                const a = document.createElement('a');
                a.className = 'pdx-dg-link';
                a.href = sanitizeUrl(cell.href(value, row)) ?? '#';
                if (cell.target) { a.target = cell.target; a.rel = 'noopener'; }
                a.textContent = cell.text ? cell.text(value, row) : (value == null ? '' : String(value));
                return a;
            }
            case 'currency':
                if (value == null) return document.createTextNode('—');
                return document.createTextNode(money(value, cell.currency ?? (col.def as ColumnDef).currency, cell.locale, col));
            case 'date': {
                if (value == null) return document.createTextNode('—');
                const d = value instanceof Date ? value : new Date(value as string);
                if (Number.isNaN(d.getTime())) return document.createTextNode(String(value));
                return document.createTextNode(dateFormat(cellLocale(cell.locale), cell.options).format(d));
            }
            case 'boolean-icon': {
                const span = document.createElement('span');
                span.className = value ? 'pdx-dg-bool-true' : 'pdx-dg-bool-false';
                const label = value ? cell.trueLabel : cell.falseLabel;
                if (label != null) span.textContent = label;
                else booleanMark(span, !!value);
                return span;
            }
            case 'row-menu': {
                // ONE control, not a row of buttons: `actions()` is right for one or two, and at
                // 390px a row of four is the whole width of the phone. What opens is
                // the grid's own menu — the arrows, type-ahead, Escape back to the trigger and the
                // click outside are the ones the filter's operator menu has.
                const wrap = document.createElement('div');
                wrap.className = 'pdx-dg-actions';
                const btn = document.createElement('button');
                btn.type = 'button';
                btn.className = 'pdx-dg-action pdx-dg-row-menu-btn';
                const name = (typeof cell.label === 'function' ? cell.label(row) : cell.label) || t('row.actions');
                btn.setAttribute('aria-label', name);
                btn.setAttribute('aria-haspopup', 'menu');
                btn.setAttribute('aria-expanded', 'false');
                loadIcon();
                // The row menu's own icon, whatever the data: in the grid's chunk rather than loaded a
                // round trip after the rows (#47). Added here, where it is drawn, so the module stays
                // free of load-time effects. The icons a cell action names come from data.
                defineIcons({ 'more-horizontal': iconMoreHorizontal });
                const ic = document.createElement('pdx-icon');
                ic.setAttribute('name', cell.icon ?? 'more-horizontal');
                btn.appendChild(ic);
                // The row underneath selects on click: an action of the row is not a vote on it. The
                // body's listener (grid-delegate.ts) stops the click there.
                onActivate(btn, () => {
                    openGridMenu(btn, cell.items.map((item) => ({
                        label: typeof item.label === 'function' ? item.label(row) : item.label,
                        icon: item.icon,
                        danger: item.danger,
                        href: item.href ? item.href(row) : undefined,
                        target: item.target,
                        disabled: typeof item.disabled === 'function' ? item.disabled(row) : item.disabled,
                        disabledReason: item.disabledReason,
                        select: item.onSelect ? () => item.onSelect!(row) : undefined,
                    })), {
                        label: name,
                        menuClass: 'pdx-dg-row-menu',
                        itemClass: 'pdx-dg-row-menu-item',
                        place: (menu, rect) => {
                            // Right-aligned: this column is the last one, and a menu hung from the
                            // left edge of a 40px button leaves the viewport.
                            const w = menu.offsetWidth || 180;
                            menu.style.left = `${Math.max(4, Math.min(rect.right - w, window.innerWidth - w - 4))}px`;
                            const below = window.innerHeight - rect.bottom;
                            const h = menu.offsetHeight || 0;
                            menu.style.top = below < h + 8 && rect.top > h
                                ? `${rect.top - h - 2}px`
                                : `${rect.bottom + 2}px`;
                        },
                    });
                });
                wrap.appendChild(btn);
                return wrap;
            }
            case 'actions':
                return renderActions(cell.actions, row);
        }
        // Every known kind returned above: this is a cell the grid cannot render. Fall through, as
        // before — but say so.
        warnUnknownCell(col, cell as unknown);
    }

    // 2a. A named format (#1619): a date format for a date column, a number format for any other.
    // It was a "string pattern" that nothing read, and showed the raw value. An unknown name is said
    // once (PDX_UNKNOWN_FORMAT) and the type formats as it would with no format.
    if (typeof col.def.format === 'string') {
        const named = namedFormat(value, col.def.format, col.type);
        if (named !== null) return document.createTextNode(named);
    }

    // 2b. A format function. What it returns is TEXT (#292): the HTML-string formatter is gone, and
    // markup goes through a typed cell renderer.
    if (typeof col.def.format === 'function') {
        const formatted = col.def.format(value, row);
        const text = formatted == null ? '' : String(formatted);
        if (DEV && /<[a-z]/i.test(text) && !_warnedHtmlFormat.has(col.def)) {
            // Said once per column: a page that returned markup sees it written out, and is told why.
            _warnedHtmlFormat.add(col.def);
            console.warn(
                `[pdx-data-grid] column "${(col.def as { field?: string }).field ?? '?'}": format returned markup, ` +
                `which the grid shows as text. Draw markup with a typed cell renderer (badge, status, link, ` +
                `currency, dateCell, booleanIcon, actions) or the cell snippet.`,
            );
        }
        return document.createTextNode(text);
    }

    // 3. Default per tipo colonna.
    switch (col.type) {
        case 'boolean': {
            const span = document.createElement('span');
            span.className = value ? 'pdx-dg-bool-true' : 'pdx-dg-bool-false';
            booleanMark(span, !!value);
            return span;
        }
        case 'date': {
            if (value == null) return document.createTextNode('—');
            const d = value instanceof Date ? value : new Date(value as string);
            if (Number.isNaN(d.getTime())) return document.createTextNode(String(value));
            return document.createTextNode(dateFormat(cellLocale()).format(d));
        }
        case 'currency':
            // The column's `currency`; with none, a number with two decimals, said (#1524).
            if (value == null) return document.createTextNode('—');
            return document.createTextNode(money(value, (col.def as ColumnDef).currency, undefined, col));
        case 'number': {
            if (value == null) return document.createTextNode('—');
            const n = Number(value);
            return document.createTextNode(Number.isNaN(n) ? String(value) : numberFormat(cellLocale()).format(n));
        }
        default:
            return document.createTextNode(value != null ? String(value) : '');
    }
}
