// Shared filter condition popover — reusable by grid, filter-builder, and any component.
// Builds a dual-condition editor (operator + value + AND/OR + 2nd condition + Apply/Clear).

import type { FieldType, FilterOperator, FilterDescriptor, CompositeFilter } from '@pdxui/core';
import { opsForType, generatedId } from '@pdxui/core';
import { followFilter } from './follow-filter';
export { followFilter };
import { uiString, uiAttr, uiText, uiProp, format } from './i18n';
import './shared-strings';
import '../pagination/pagination-strings';
import { filterLabel } from './filter-label';
import { filterSearch } from './filter-search';
import { onPressOutside } from './press-outside';
import { createLazy, loadTag, type LazyControl } from './lazy-tags';
import { onControlValue } from './model-event';
// The field's description and its operators, which a filter row reads too.
import { filterInputTag, filterControls, simpleBoolean, hasFilterList, isNoValueOp, getOpLabel, getFieldOperators, type FilterFieldInfo, type OperatorOption } from './filter-fields';
// The DOM it builds draws with the CSS-only tier's inputs sheet, which base.css does not carry (#1564).
import '@pdxui/design/surfaces/inputs.css';

// ─── Types ─────────────────────────────────────────────────

/** Sentinel value for the "(Blanks)" set-filter option → coerced to null on apply. */
export const FILTER_BLANK = '__pdx_blank__';

export interface FilterConditionState {
    /** Keep typed values and their labels while the editor visits other pages. */
    selected?: { label: string; value: unknown }[];
    op1: FilterOperator;
    val1: string;
    logic: 'and' | 'or';
    op2: FilterOperator;
    /** A default operator such as today does not imply a second condition. */
    hasSecond?: boolean;
    val2: string;
}

export interface FilterPopoverCallbacks {
    onLoadError?: (error: unknown) => void;
    onApply: (state: FilterConditionState) => void;
    onClear: () => void;
    /** Closed without Apply or Clear: Escape, a click outside, a scroll. */
    onClose: () => void;
}

/** Where focus returns. A function is asked at close: the grid rebuilds its header, and the funnel
 *  that opened the popover may be a new element by then. */
export type FilterPopoverOpener = HTMLElement | null | (() => HTMLElement | null);

export interface FilterPopoverOptions {
    owner?: object;
    /** Shared by the grid and the standalone builder. Only a set editor asks for distinct values. */
    source?: { distinctValues?: (field: string) => Promise<unknown[]> } | null;
    /** A pointer opening should not raise the software keyboard. */
    pointer?: boolean;
    /** Where focus returns on Escape, and after Apply/Clear when the caller did not move it. Default:
     *  the anchor when it is an element, else what had focus at open. */
    opener?: FilterPopoverOpener;
    /** The grid can cancel a pending opening while a control is loading. */
    current?: () => boolean;
}

/** The first control a keyboard user can reach inside `root`. */
function firstFocusable(root: HTMLElement): HTMLElement | null {
    return root.querySelector<HTMLElement>(
        'input:not([type="hidden"]):not([disabled]), select:not([disabled]), textarea:not([disabled]), button:not([disabled]), [tabindex]:not([tabindex="-1"])');
}

/**
 * The popover is a dialog: named, Escape closes it, and focus goes in on open and back to the opener
 * on close, so after Apply focus does not fall to <body>. Shared by the grid and the filter builder, so both get it.
 */
export function makeFilterDialog(popover: HTMLElement, label: () => string, opener: FilterPopoverOpener, dismiss: () => void, initial?: HTMLElement): {
    /** Run a close; focus goes back to the opener if it was inside and the caller left it nowhere. */
    closing: (close: () => void) => void;
} {
    popover.setAttribute('role', 'dialog');
    // Read again when the strings change: a popover named by the library opened before the app's
    // language arrived keeps its name in English otherwise.
    uiAttr(popover, 'aria-label', label);
    popover.addEventListener('keydown', (e) => {
        if (e.key !== 'Escape') return;
        // A control inside (pdx-select's list) stops its own Escape; one that reaches here closes
        // the popover, and goes no further — not to the overlay stack, not to a dialog behind.
        e.preventDefault();
        e.stopPropagation();
        dismiss();
    });
    if (initial === popover) popover.tabIndex = -1;
    requestAnimationFrame(() => {
        if (!popover.isConnected || popover.contains(document.activeElement)) return;
        const preferred = initial === popover ? popover : initial?.querySelector<HTMLElement>('input:checked');
        const target = preferred ?? (initial && firstFocusable(initial)) ?? firstFocusable(popover);
        target?.focus({ preventScroll: true });
    });
    return {
        closing(close) {
            const inside = popover.contains(document.activeElement);
            close();
            const lost = !document.activeElement || document.activeElement === document.body;
            const back = typeof opener === 'function' ? opener() : opener;
            if (inside && lost && back?.isConnected) back.focus();
        },
    };
}

/** Create empty state for a field. */
export function createEmptyState(field: FilterFieldInfo): FilterConditionState {
    const ops = field.operators ?? opsForType(field.type);
    const defaultOp = ops[0] ?? 'contains';
    return { op1: defaultOp, val1: '', logic: 'and', op2: defaultOp, val2: '', hasSecond: false };
}

// ─── Build condition row (operator + value input) ──────────

interface ConditionRow {
    value: HTMLElement;
    el: HTMLElement;
    commit: () => void;
}

function buildConditionRow(
    label: string, position: number,
    operators: OperatorOption[],
    currentOp: FilterOperator,
    currentVal: string,
    colType: string,
    onChange: (op: FilterOperator, val: string) => void,
    onEnter: () => void,
): ConditionRow {
    const row = document.createElement('div');
    row.className = 'pdx-dg-fp-condition';

    const opSelect = createLazy<LazyControl>('pdx-select');
    opSelect.size = 'sm';
    uiProp(opSelect, 'label', () => format(uiString('data-grid', 'filter.operatorMenu'), { column: label }) + ' ' + position);
    opSelect.style.flex = '1';
    opSelect.style.minWidth = '0';
    requestAnimationFrame(() => {
        // The operators' names are library strings: written again when the strings change.
        uiProp(opSelect, 'options', () => operators.map(op => ({ label: getOpLabel(op.value, colType), value: op.value })));
        opSelect.value = currentOp;
    });
    row.appendChild(opSelect);

    const isNullOpf = isNoValueOp; // empties + relative-date presets → no value input
    const isBetween = (op: FilterOperator) => op === 'between';

    // Factory for a value input of the right kind for this column type.
    const mkInput = (placeholder: () => string): LazyControl => {
        const tag = filterInputTag(colType);
        const el = createLazy<LazyControl>(tag);
        if (tag === 'pdx-number-input') el.controls = 'none';
        el.size = 'sm';
        uiAttr(el, 'placeholder', placeholder);
        el.style.flex = '1';
        el.style.minWidth = '0';
        return el;
    };
    const setVal = (el: LazyControl, v: string) => {
        if (!v) { if (colType === 'number' || colType === 'currency') el.value = null; return; }
        el.value = (colType === 'number' || colType === 'currency') ? Number(v) : v;
    };

    // between stores two bounds as "min|max"; other ops use a single value.
    const parts = isBetween(currentOp) ? String(currentVal ?? '').split('|') : [currentVal];
    // The value input's placeholder follows the operator: a range's lower bound, a date, or a value.
    const valuePlaceholder = (op: FilterOperator): string =>
        uiString('shared', isBetween(op) ? 'from' : colType === 'date' ? 'date' : 'value');
    const valueEl = mkInput(() => valuePlaceholder(currentOp));
    const valueEl2 = mkInput(() => uiString('shared', 'to'));
    requestAnimationFrame(() => { setVal(valueEl, parts[0] ?? ''); setVal(valueEl2, parts[1] ?? ''); });
    if (isNullOpf(currentOp)) valueEl.style.display = 'none';
    valueEl2.style.display = isBetween(currentOp) ? '' : 'none';
    row.appendChild(valueEl);
    row.appendChild(valueEl2);

    // Track current operator via event (CE .value is unreliable for pdx-select)
    let trackedOp: FilterOperator = currentOp;
    const readOp = () => trackedOp;
    const readOne = (el: LazyControl): string => {
        const inner = el.querySelector?.('input') ?? el;
        return inner.value != null ? String(inner.value) : '';
    };
    // The operator itself records a condition without a value.
    const readVal = () => {
        if (isNullOpf(trackedOp)) return '';
        if (isBetween(trackedOp)) return `${readOne(valueEl)}|${readOne(valueEl2)}`;
        return readOne(valueEl);
    };

    // Its model event, `value-change` (#481).
    onControlValue(opSelect, 'pdx-change', (e) => e.detail?.value, (v) => {
        const op = (v ?? currentOp) as FilterOperator;
        trackedOp = op;
        valueEl.style.display = isNullOpf(op) ? 'none' : '';
        valueEl2.style.display = isBetween(op) ? '' : 'none';
        uiAttr(valueEl, 'placeholder', () => valuePlaceholder(op));
        onChange(op, readVal());
    });

    // Each control's model event: pdx-input's and pdx-number-input's `value-change`, live (#479), and the
    // date picker's (#481).
    const onValueChange = () => onChange(readOp(), readVal());
    for (const el of [valueEl, valueEl2]) onControlValue(el, 'pdx-change', () => undefined, onValueChange);

    // Listen once on the host. Enter may belong to a nested control or to an IME.
    for (const el of [valueEl, valueEl2]) {
        el.addEventListener('keydown', (event) => {
            if (event.key !== 'Enter' || event.isComposing || event.defaultPrevented) return;
            event.preventDefault();
            onEnter();
        });
    }

    function commit() { onChange(readOp(), readVal()); }

    return { el: row, value: valueEl, commit };
}

function filterActions(container: HTMLElement, clear: () => void, apply: () => void): void {
    const actions = document.createElement('div');
    actions.className = 'pdx-dg-fp-actions';

    const clearBtn = document.createElement('pdx-button');
    clearBtn.setAttribute('variant', 'ghost');
    clearBtn.setAttribute('size', 'xs');
    uiAttr(clearBtn, 'label', () => uiString('shared', 'clear'));
    clearBtn.addEventListener('click', clear);

    const applyBtn = document.createElement('pdx-button');
    applyBtn.setAttribute('variant', 'primary');
    applyBtn.setAttribute('size', 'xs');
    uiAttr(applyBtn, 'label', () => uiString('shared', 'apply'));
    applyBtn.addEventListener('click', apply);

    actions.appendChild(clearBtn);
    actions.appendChild(applyBtn);
    container.appendChild(actions);
}

function booleanFilter(container: HTMLElement, state: FilterConditionState, callbacks: FilterPopoverCallbacks): HTMLElement {
    const group = document.createElement('div');
    group.className = 'pdx-dg-fp-enum-list';
    const name = generatedId('filter');
    for (const [value, key] of [['', 'all'], ['true', 'yes'], ['false', 'no']]) {
        const label = document.createElement('label');
        label.className = 'pdx-dg-fp-enum-item';
        const radio = document.createElement('input');
        radio.type = 'radio';
        radio.name = name;
        radio.checked = state.val1 === value;
        radio.addEventListener('change', () => { state.val1 = value; });
        const text = document.createElement('span');
        uiText(text, () => uiString('data-grid', 'filter.' + key));
        label.append(radio, text);
        group.appendChild(label);
    }
    container.appendChild(group);
    filterActions(container, callbacks.onClear, () => state.val1 ? callbacks.onApply(state) : callbacks.onClear());
    return group;
}

// ─── Build full filter popover content ─────────────────────

/** Build the dual-condition filter content inside a container element.
 *  Return the preferred keyboard target, if this editor has a value input. */
export function buildFilterPopoverContent(
    container: HTMLElement,
    field: FilterFieldInfo,
    state: FilterConditionState,
    callbacks: FilterPopoverCallbacks,
): HTMLElement | undefined {
    // Title
    const title = document.createElement('div');
    title.className = 'pdx-dg-fp-title';
    title.textContent = field.label;
    container.appendChild(title);

    // Enum/lookup filter — checkbox list (static options), searchable select (server-side optionsSource),
    // or set/excel checklist. buildEnumContent routes between them; it must run whenever ANY of these is
    // configured, not only for static `options` (otherwise an optionsSource-only field falls back to a text box).
    if (hasFilterList(field)) {
        buildEnumContent(container, field, state, callbacks);
        return;
    }

    if (simpleBoolean(field)) return booleanFilter(container, state, callbacks);
    const operators = getFieldOperators(field);

    // Build the advanced controls only on request or when restoring a pair.
    let second: ConditionRow | undefined;
    let summary: HTMLOutputElement | undefined;
    const preview = () => {
        if (summary) summary.textContent = stateToChipText(field.label, state, field.type, field.options, field);
    };
    const apply = () => {
        first.commit();
        second?.commit();
        callbacks.onApply(state);
    };
    const first = buildConditionRow(field.label, 1, operators, state.op1, state.val1, field.type, (op, val) => {
        state.op1 = op;
        state.val1 = val;
        preview();
    }, apply);
    const add = document.createElement('button');
    add.type = 'button';
    add.className = 'pdx-dg-fp-add-cond';
    uiText(add, () => uiString('shared', 'addCondition'));
    add.addEventListener('click', () => expand(true));
    container.append(first.el, add);

    function expand(focus: boolean) {
        state.hasSecond = true;
        const group = document.createElement('div');
        const join = document.createElement('div');
        join.className = 'pdx-dg-fp-logic';
        const buttons = (['and', 'or'] as const).map(logic => {
            const button = document.createElement('button');
            button.type = 'button';
            button.className = 'pdx-dg-fp-logic-btn';
            uiText(button, () => uiString('shared', logic));
            button.addEventListener('click', () => { state.logic = logic; update(); });
            join.appendChild(button);
            return button;
        });
        function update() {
            buttons[0].setAttribute('aria-pressed', String(state.logic === 'and'));
            buttons[1].setAttribute('aria-pressed', String(state.logic === 'or'));
            preview();
        }
        second = buildConditionRow(field.label, 2, operators, state.op2, state.val2, field.type, (op, val) => {
            state.op2 = op;
            state.val2 = val;
            preview();
        }, apply);
        const remove = document.createElement('button');
        remove.type = 'button';
        remove.className = add.className;
        uiText(remove, () => uiString('shared', 'removeCondition'));
        remove.addEventListener('click', () => {
            state.hasSecond = false;
            state.op2 = operators[0]?.value ?? 'contains';
            state.val2 = '';
            second = summary = undefined;
            group.remove();
            add.style.display = '';
            add.focus();
        });
        summary = document.createElement('output');
        summary.setAttribute('aria-live', 'off');
        group.append(join, second.el, remove, summary);
        add.style.display = 'none';
        add.after(group);
        update();
        if (focus) buttons[state.logic === 'and' ? 0 : 1].focus();
    }
    if (state.val2 || (state.hasSecond && isNoValueOp(state.op2))) expand(false);
    filterActions(container, callbacks.onClear, apply);
    return isNoValueOp(state.op1) ? undefined : first.value;
}

// ─── Enum filter (checkbox list) ───────────────────────────

function buildEnumContent(
    container: HTMLElement,
    field: FilterFieldInfo,
    state: FilterConditionState,
    callbacks: FilterPopoverCallbacks,
): void {
    const options = field.options ?? [];
    const isServer = !!field.optionsSource;
    const radio = field.multiple === false ? generatedId('filter') : '';
    const selectedValues = new Map<unknown, string>();
    if (state.selected) {
        for (const o of state.selected) selectedValues.set(o.value, o.label);
    } else if (state.val1) {
        const known = new Map(options.map(o => [String(o.value), o]));
        for (const key of state.val1.split('|')) {
            const item = known.get(key);
            selectedValues.set(item ? item.value : key, item?.label ?? key);
        }
    }

    // Always an INLINE checklist — never a floating dropdown inside the popover, which
    // would overlap the Apply button below it (forcing an awkward extra click). Server-
    // backed sets load on search (debounced); the current selection is pinned at the top
    // so it never scrolls out of reach while you search.
    const showSearch = isServer || !!field.searchable || !!field.setFilter || options.length > 8;
    let query = '';
    let loading = false;
    let failed = false;
    let pageOptions: { label: string; value: unknown }[] = options.slice();

    const wrap = document.createElement('div');
    wrap.className = 'pdx-dg-fp-enum';

    let searchInput: HTMLInputElement | null = null;
    if (showSearch) {
        searchInput = document.createElement('input');
        searchInput.type = 'text';
        searchInput.className = 'pdx-dg-fp-enum-search pdx-input';
        uiAttr(searchInput, 'placeholder', () => uiString('shared', 'search'));
        wrap.appendChild(searchInput);
    }

    const list = document.createElement('div');
    list.className = 'pdx-dg-fp-enum-list';
    wrap.appendChild(list);

    // Select-all only makes sense for a known, finite universe (static/set filters),
    // not for server-backed search where the full set is never fully loaded.
    let allRow: HTMLLabelElement | null = null;
    let allCb: HTMLInputElement | null = null;
    const localVisible = () => options.filter(o => !query || o.label.toLowerCase().includes(query));
    const syncAll = () => { if (allCb) { const vis = localVisible(); allCb.checked = vis.length > 0 && vis.every(o => selectedValues.has(o.value)); } };
    if (!isServer && !radio) {
        allRow = document.createElement('label');
        allRow.className = 'pdx-dg-fp-enum-item pdx-dg-fp-enum-all';
        allCb = document.createElement('input');
        allCb.type = 'checkbox';
        const allLabel = document.createElement('span');
        uiText(allLabel, () => uiString('shared', 'selectAll'));
        allRow.appendChild(allCb); allRow.appendChild(allLabel);
        allCb.addEventListener('change', () => {
            for (const o of localVisible()) { if (allCb!.checked) selectedValues.set(o.value, o.label); else selectedValues.delete(o.value); }
            renderList();
        });
    }

    const makeRow = (value: unknown, label: string): HTMLLabelElement => {
        const row = document.createElement('label');
        row.className = 'pdx-dg-fp-enum-item';
        const cb = document.createElement('input');
        cb.type = radio ? 'radio' : 'checkbox';
        if (radio) cb.name = radio;
        cb.checked = selectedValues.has(value);
        cb.addEventListener('change', () => {
            if (radio) selectedValues.clear();
            if (cb.checked) selectedValues.set(value, label);
            else selectedValues.delete(value);
            syncAll();
        });
        const span = document.createElement('span');
        span.textContent = label;
        row.appendChild(cb); row.appendChild(span);
        return row;
    };

    function renderList(): void {
        list.innerHTML = '';
        if (allRow) list.appendChild(allRow);

        if (isServer) {
            // Pinned selection first, then the current result page (minus already-pinned).
            for (const [value, label] of selectedValues) list.appendChild(makeRow(value, label));
            if (selectedValues.size) {
                const sep = document.createElement('div');
                sep.className = 'pdx-dg-fp-enum-sep';
                sep.style.cssText = 'border-top:1px solid var(--pdx-color-border,#ddd);margin:4px 0;';
                list.appendChild(sep);
            }
            for (const o of pageOptions) if (!selectedValues.has(o.value)) list.appendChild(makeRow(o.value, o.label));
            if (!pageOptions.some(o => !selectedValues.has(o.value))) {
                const msg = document.createElement('div');
                msg.className = 'pdx-dg-fp-enum-empty';
                msg.style.cssText = 'padding:6px 8px;color:var(--pdx-color-muted,#888);font-size:var(--pdx-text-xs);';
                msg.setAttribute('role', failed ? 'alert' : 'status');
                uiText(msg, () => failed ? uiString('data-grid', 'error.title') : uiString('shared', loading ? 'loading' : 'noMatches'));
                list.appendChild(msg);
            }
        } else {
            for (const o of localVisible()) list.appendChild(makeRow(o.value, o.label));
            syncAll();
        }
    }

    if (field.optionsSource && searchInput) {
        const input = searchInput;
        const next = document.createElement('button');
        next.type = 'button';
        wrap.appendChild(next);
        let offset = 0;
        let focusPage = false;
        function status(busy: boolean, error = false) {
            loading = busy;
            failed = error;
            next.disabled = busy;
            renderList();
        }
        const lookup = filterSearch(wrap, field.optionsSource, (items, more, start) => {
            pageOptions = items;
            offset = start + items.length;
            next.hidden = !more;
            uiText(next, () => uiString('pagination', 'next'));
            status(false);
            if (focusPage && (document.activeElement === next || document.activeElement === document.body)) {
                (list.querySelector<HTMLInputElement>('input:not(:checked)') ?? input).focus();
            }
        }, { onLoadError: callbacks.onLoadError, failed: () => {
            next.hidden = false;
            uiText(next, () => uiString('data-grid', 'error.retry'));
            status(false, true);
        } });
        const fetchPage = (debounce: boolean) => {
            focusPage = document.activeElement === next;
            pageOptions = [];
            status(true);
            lookup.search(input.value, debounce, offset);
        };
        const restart = () => {
            offset = 0;
            next.hidden = true;
            fetchPage(true);
        };
        input.addEventListener('input', restart);
        next.addEventListener('click', () => fetchPage(false));
        next.hidden = true;
        if (_activePopover === container) {
            const detach = _detach;
            _detach = () => { lookup.cancel(); detach?.(); };
        }
        fetchPage(false);
    } else {
        searchInput?.addEventListener('input', () => {
            query = searchInput!.value.toLowerCase();
            renderList();
        });
        renderList();
    }
    container.appendChild(wrap);

    filterActions(container, callbacks.onClear, () => {
        if (!selectedValues.size) return callbacks.onClear();
        state.selected = Array.from(selectedValues, ([value, label]) => ({ value, label }));
        if (state.op1 !== 'notin') state.op1 = radio && (state.op1 === 'eq' || state.op1 === 'neq') ? state.op1 : 'in';
        state.val1 = [...selectedValues.keys()].join('|');
        state.val2 = '';
        callbacks.onApply(state);
    });
}

// ─── Popover positioning + lifecycle ───────────────────────

let _activePopover: HTMLElement | null = null;
let owner: object | undefined;

/** Takes the open popover's outside-click and scroll listeners away, attached or still pending. */
let _detach: (() => void) | null = null;

/** Counts openings: an opening still waiting for its controls is dropped once a later one or a close happens. */
let _opening = 0;

export function closeFilterPopover(caller?: object): void {
    if (caller && caller !== owner) return;
    owner = undefined;
    _opening++;
    if (_activePopover) { _activePopover.remove(); _activePopover = null; }
    if (_detach) { _detach(); _detach = null; }
}

/**
 * Open a filter popover anchored to an element.
 *
 * At once when its controls are defined; otherwise once they are. The popover is placed by its
 * measured width, and controls that have not been upgraded yet measure nothing: opened before
 * them, it would sit tens of pixels off the funnel and grow under the pointer.
 */
export async function openFilterPopoverFor(
    field: FilterFieldInfo,
    state: FilterConditionState,
    anchorEl: HTMLElement | { getBoundingClientRect: () => DOMRect },
    callbacks: FilterPopoverCallbacks,
    options: FilterPopoverOptions = {},
): Promise<void> {
    closeFilterPopover();
    owner = options.owner;
    const opening = _opening;

    const popover = document.createElement('div');
    popover.className = 'pdx-dg-filter-popover';
    _activePopover = popover;

    // Close on a press outside or a scroll, listened for from now (#427) — while the controls are
    // still on their way too, so a press elsewhere in that moment drops the opening. The press that
    // opened the popover is older than the opening, and onPressOutside lets it pass. Every close —
    // these two, Apply, Clear, Escape, a reopen, the grid's own — goes through closeFilterPopover,
    // which detaches them.
    // A click outside puts focus where it clicked, so it is not sent back to the opener.
    const offPress = onPressOutside({
        type: 'pointerdown',
        capture: true,
        inside: (t) => popover.contains(t),
        outside: () => {
            closeFilterPopover();
            callbacks.onClose();
        },
    });
    const onScroll = (e: Event) => {
        if (popover.contains(e.target as Node)) return;
        closeFilterPopover();
        callbacks.onClose();
    };
    window.addEventListener('scroll', onScroll, true);
    _detach = () => {
        offPress();
        window.removeEventListener('scroll', onScroll, true);
    };

    const missing = filterControls(field).filter((tag) => !customElements.get(tag));
    const source = options.source;
    if (missing.length || (field.setFilter && !field.optionsSource && source?.distinctValues)) {
        try {
            if (missing.length) await Promise.all(missing.map(loadTag));
            else if (source?.distinctValues) {
                const values = await source.distinctValues(field.field);
                if (opening !== _opening) return;
                const labels = new Map(field.options?.map(o => [o.value, o.label]));
                field = { ...field, options: values.map(v => {
                    const value = v ?? null;
                    return { value, label: labels.get(value) ?? filterLabel(value, field) };
                }) };
            }
        } catch (error) {
            if (opening !== _opening) return;
            closeFilterPopover();
            callbacks.onClose();
            if (callbacks.onLoadError) {
                if (options.current?.() ?? true) callbacks.onLoadError(error);
                return;
            }
            const target = options.opener instanceof HTMLElement ? options.opener : anchorEl;
            if (target instanceof HTMLElement && (options.current?.() ?? true)) {
                target.dispatchEvent(new CustomEvent('pdx-load-error', { bubbles: true, composed: true, detail: { error } }));
            }
            return;
        }
    }
    if (opening !== _opening) return;
    if (options.current && !options.current()) { closeFilterPopover(); return; }
    show(popover, field, state, anchorEl, callbacks, options);
}

/** Build the popover's content, put it in the page and place it under its anchor. */
function show(
    popover: HTMLElement,
    field: FilterFieldInfo,
    state: FilterConditionState,
    anchorEl: HTMLElement | { getBoundingClientRect: () => DOMRect },
    callbacks: FilterPopoverCallbacks,
    options: FilterPopoverOptions,
): void {
    const opener: FilterPopoverOpener = options.opener !== undefined ? options.opener
        : anchorEl instanceof HTMLElement ? anchorEl : (document.activeElement as HTMLElement | null);
    const dismiss = () => dialog.closing(() => { closeFilterPopover(); callbacks.onClose(); });
    const value = buildFilterPopoverContent(popover, field, { ...state }, {
        onApply: (s) => dialog.closing(() => { callbacks.onApply(s); closeFilterPopover(); }),
        onClear: () => dialog.closing(() => { callbacks.onClear(); closeFilterPopover(); }),
        onClose: dismiss,
        onLoadError: callbacks.onLoadError,
    });
    const dialog = makeFilterDialog(popover, () => field.label, opener, dismiss, options.pointer ? popover : value);

    popover.style.position = 'fixed';
    popover.style.zIndex = '1000';
    document.body.appendChild(popover);
    const stop = followFilter(popover, anchorEl, typeof opener === 'function' ? opener() : opener);
    const detach = _detach;
    _detach = () => { stop(); detach?.(); };
}

// ─── Convert state to FilterDescriptor/CompositeFilter ─────

/** Chips and descriptors must agree, including open ranges and unary operators. */
function hasCondition(op: FilterOperator, value: string): boolean {
    if (isNoValueOp(op)) return true;
    return op === 'between' ? !!value?.split('|').some(p => p.trim()) : !!value;
}

/** Pass the declared field type to preserve identifiers. Untyped calls keep legacy numeric inference. */
export function stateToFilter(field: string, state: FilterConditionState, type?: FieldType): FilterDescriptor | CompositeFilter | null {
    if (state.selected) {
        const value = state.selected.map(o => o.value);
        if (!value.length) return null;
        return { field, operator: state.op1, value: state.op1 === 'eq' || state.op1 === 'neq' ? value[0] : value };
    }
    const coerceOne = (v: string): unknown => {
        if (type === 'boolean') return v === 'true';
        if (type && type !== 'number' && type !== 'currency') return v;
        const num = Number(v);
        return (!Number.isNaN(num) && v.trim() !== '') ? num : v;
    };
    const coerce = (val: string, op: FilterOperator): unknown => {
        if (!type && val === '__null__') return null;
        // set operators: pipe-separated string → array; sentinel "(Blanks)" → null
        if (op === 'in' || op === 'notin') return val.split('|').map(s => s === FILTER_BLANK ? null : s);
        // range: "min|max" → [min, max] (empty bound stays '' → open-ended at match time)
        if (op === 'between') return val.split('|').map(p => p.trim() === '' ? null : coerceOne(p));
        return coerceOne(val);
    };

    const condition = (operator: FilterOperator, v: string): FilterDescriptor | null =>
        hasCondition(operator, v) ? { field, operator, value: isNoValueOp(operator) ? null : coerce(v, operator) } : null;
    const a = condition(state.op1, state.val1);
    const b = !state.hasSecond && !state.val2 ? null : condition(state.op2, state.val2);
    return a && b ? { logic: state.logic, filters: [a, b] } : a ?? b;
}

/**
 * Format state as display text for chip.
 *
 * `options` is the field's own list, and without it a select filter shows the stored CODE where
 * the popover offered a word — `Status Equals "closed"` for a chip the user made by picking
 * «Closed», and `"closed"` again inside the accessible name built from this text. An enum is
 * stored as a code and must never be shown as one; in a localised app the popover offers «Chiuso»
 * and the chip must not answer `"closed"`.
 *
 * Optional, because every other filter in the application goes through here and a free-text value
 * must not acquire a mapping it never had.
 */
export function stateToChipText(
    label: string,
    state: FilterConditionState,
    type?: string,
    options?: { label: string; value: unknown }[],
    display?: FilterFieldInfo,
): string {
    if (state.selected?.length) {
        const names = state.selected.map(o => o.label);
        const summary = names.length > 2 ? names.slice(0, 2).join(', ') + ' +' + (names.length - 2) : names.join(', ');
        return label + ' ' + getOpLabel(state.op1, type) + ' "' + summary + '"';
    }
    const truncate = (v: string) => v.length > 15 ? v.slice(0, 15) + '...' : v;
    /** The word the user picked, or the stored value when the list cannot name it. */
    const labelOf = (v: string) =>
        options?.find(o => String(o.value) === v)?.label ?? filterLabel(v, display);
    const fmtVal = (op: FilterOperator, v: string) => {
        // `between` joins its two bounds with the same `|` a multi-select uses for its values,
        // so the OPERATOR decides which one this is — splitting on the separator alone turns a
        // date range into two failed lookups.
        if (op === 'between') return v.split('|').map(p => p.trim() ? labelOf(p.trim()) : '∞').join(' – ');
        if (op === 'in' || op === 'notin') return `"${truncate(v.split('|').map(labelOf).join(', '))}"`;
        if (type === 'boolean') return uiString('data-grid', v === 'true' ? 'filter.yes' : 'filter.no');
        return `"${display?.format || type === 'currency' ? labelOf(v) : truncate(labelOf(v))}"`;
    };
    const describe = (op: FilterOperator, v: string) => {
        if (!hasCondition(op, v)) return '';
        const name = getOpLabel(op, type);
        return isNoValueOp(op) ? name : name + ' ' + fmtVal(op, v);
    };
    const a = describe(state.op1, state.val1);
    const b = !state.hasSecond && !state.val2 ? '' : describe(state.op2, state.val2);
    if (!a && !b) return label;
    return label + ' ' + (a && b ? a + ' ' + uiString('shared', state.logic) + ' ' + b : a || b);
}
