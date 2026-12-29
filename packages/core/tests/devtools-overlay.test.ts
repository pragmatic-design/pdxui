// Coverage (DOM): devtools overlay — toggle, tab switching, render, initDevTools.

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { toggle, initDevTools } from '../src/devtools/overlay';

// The hook core installs, kept and put back: each test swaps it for data in the shapes core
// produces — the v1 API's `tree()`/`inspect()` for components, the inspector's
// `SignalInfo` and `TraceEntry` under `debug`. A fake in the overlay's private idea of that data
// would let a tab render nothing for real while this file passes.
// devtools-integration.test.ts runs the real inspector.
const hook = () => window as unknown as { __PDX_DEVTOOLS__?: unknown };
const real = hook().__PDX_DEVTOOLS__;

const TREE = [{ id: 1, tag: 'pdx-foo', children: [{ id: 2, tag: 'pdx-bar', children: [] }] }];

function fakeDebug(over: Record<string, unknown> = {}, api: Record<string, unknown> = {}) {
    hook().__PDX_DEVTOOLS__ = {
        tree: () => TREE,
        inspect: (id: number) => ({ id, tag: 'pdx-foo', props: id === 1 ? { title: 'one' } : {}, state: {}, deriveds: {} }),
        ...api,
        debug: {
            signals: () => [{ name: 'count', value: 5, subscriberCount: 2 }],
            traceLog: () => [{ effect: 'fx', trigger: 'count', oldValue: 0, newValue: 5, timestamp: 0 }],
            trace: () => {},
            tracing: true,
            ...over,
        },
    };
}

beforeEach(() => {
    vi.useFakeTimers();
    // NOTE: do not clear document.body — the overlay is a module-level singleton;
    // wiping the DOM would orphan it (the module var still references the detached node).
    fakeDebug();
});
afterEach(() => {
    // Ensure the overlay ends hidden (clears the refresh interval) and timers reset.
    const el = document.getElementById('pdx-devtools');
    if (el && !el.classList.contains('hidden')) toggle();
    vi.useRealTimers();
    hook().__PDX_DEVTOOLS__ = real;
});

describe('devtools overlay', () => {
    it('toggle creates the panel and renders the component tree', () => {
        toggle();
        const el = document.getElementById('pdx-devtools')!;
        expect(el).toBeTruthy();
        expect(el.classList.contains('hidden')).toBe(false);
        const content = el.querySelector('#pdx-devtools-content')!;
        expect(content.innerHTML).toContain('pdx-foo');
        expect(content.innerHTML).toContain('pdx-bar'); // nested child
        expect(content.textContent).toContain('title="one"'); // its props, from inspect()
    });

    it('switches tabs to signals and trace', () => {
        toggle(); // open
        const el = document.getElementById('pdx-devtools')!;
        const content = el.querySelector('#pdx-devtools-content')!;

        (el.querySelector('[data-tab="signals"]') as HTMLElement).click();
        expect(content.innerHTML).toContain('count');
        expect(content.innerHTML).toContain('2 subs');

        (el.querySelector('[data-tab="trace"]') as HTMLElement).click();
        expect(content.innerHTML).toContain('Trace Log');
        expect(content.innerHTML).toContain('count');
    });

    it('close button hides the panel', () => {
        toggle(); // open
        const el = document.getElementById('pdx-devtools')!;
        (el.querySelector('[data-action="close"]') as HTMLElement).click();
        expect(el.classList.contains('hidden')).toBe(true);
    });

    it('shows an empty state when no debug bridge is present', () => {
        delete hook().__PDX_DEVTOOLS__;
        toggle(); // open
        const content = document.querySelector('#pdx-devtools-content')!;
        // It names the missing hook, not the page's components.
        expect(content.innerHTML).toContain('Debug hook not found');
    });

    it('escapes app-controlled values (no XSS in the panel)', () => {
        fakeDebug({
            signals: () => [{ name: 'n', value: '<script>alert(1)</script>', subscriberCount: 0 }],
            traceLog: () => [],
        }, {
            tree: () => [{ id: 9, tag: 'pdx-x', children: [] }],
            inspect: () => ({ id: 9, tag: 'pdx-x', props: { title: '"><img src=x onerror=alert(1)>' }, state: {}, deriveds: {} }),
        });
        toggle();
        const el = document.getElementById('pdx-devtools')!;
        const content = el.querySelector('#pdx-devtools-content')!;
        // Component tab (force it — the overlay singleton may retain a prior active tab).
        (el.querySelector('[data-tab="components"]') as HTMLElement).click();
        // The REAL XSS check: no executable element was injected (a payload string can legitimately
        // appear inside an attribute value or escaped text — that's inert and serialiser-dependent).
        expect(content.querySelectorAll('img').length).toBe(0); // no live <img onerror>
        expect(content.innerHTML).toContain('&lt;img');          // shown escaped as text
        // Signals tab: a markup value must be escaped, not a live <script>.
        (el.querySelector('[data-tab="signals"]') as HTMLElement).click();
        expect(content.querySelector('script')).toBeNull();      // no executable <script> injected
        expect(content.innerHTML).toContain('&lt;script&gt;');   // value shown escaped
    });

    it('initDevTools adds a badge, a global toggle, and a keyboard shortcut', () => {
        initDevTools();
        const badge = [...document.body.querySelectorAll('div')].find(d => d.textContent === 'PDX');
        expect(badge).toBeTruthy();
        expect(typeof (window as any).__PDX_DEVTOOLS_TOGGLE__).toBe('function');

        // Ctrl+Shift+D opens the overlay
        document.dispatchEvent(new KeyboardEvent('keydown', { key: 'D', ctrlKey: true, shiftKey: true, bubbles: true }));
        expect(document.getElementById('pdx-devtools')?.classList.contains('hidden')).toBe(false);
    });
});

it('captures a safe, stable snapshot and refreshes it only on request', () => {
    const details = vi.fn(() => ({ state: { title: '<em>draft</em>' }, layout: { width: 240 }, graph: [] }));
    fakeDebug({}, { details });
    toggle();
    const panel = document.getElementById('pdx-devtools')!;
    panel.querySelector<HTMLElement>('[data-tab="components"]')!.click();
    expect(details).not.toHaveBeenCalled();
    panel.querySelector<HTMLElement>('[data-inspect="1"]')!.click();
    const snapshot = panel.querySelector('pre')!;
    expect(snapshot.textContent).toContain('<em>draft</em>');
    expect(snapshot.querySelector('em')).toBeNull();
    vi.advanceTimersByTime(1800);
    expect(details).toHaveBeenCalledTimes(1);
    panel.querySelector<HTMLElement>('[data-inspect="1"]')!.click();
    expect(details).toHaveBeenCalledTimes(2);
    toggle();
    expect(panel.querySelector('pre')).toBeNull();
});

function openTools() {
    toggle();
    const panel = document.getElementById('pdx-devtools')!;
    panel.querySelector<HTMLElement>('[data-tab="components"]')!.click();
    return panel;
}

it('filters before requesting prop previews and skips full inspections while polling', () => {
    const props = vi.fn(() => ({ label: 'Save' }));
    const inspect = vi.fn();
    fakeDebug({}, { props, inspect });
    const panel = openTools();
    expect(panel.textContent).toContain('Save');
    props.mockClear();
    const search = panel.querySelector<HTMLInputElement>('[data-filter]')!;
    search.value = 'bar';
    search.dispatchEvent(new Event('input'));
    expect(panel.textContent).toContain('pdx-bar');
    expect(panel.textContent).not.toContain('pdx-foo');
    expect(props.mock.calls).toEqual([[2]]);
    vi.advanceTimersByTime(600);
    expect(inspect).not.toHaveBeenCalled();
});

it('searches stable object paths, compares changes and follows dependencies without another capture', () => {
    let count = 2;
    const details = vi.fn(() => ({
        id: 1, tag: 'pdx-foo', state: { 'items/a~b': [{ count }], ...(count === 2 ? { old: 1 } : { added: 5 }) },
        deriveds: { total: count * 2 }, props: { label: '<em>draft</em>' },
        graph: [{ name: 'total', deps: ['foo:items'], subscribers: ['render'] }],
        members: [{ name: 'save', kind: 'action' }],
        layout: { width: 240, height: 38, x: 6, y: 4, direction: 'rtl', display: 'flex', overflowX: 40, overflowY: 0 },
    }));
    fakeDebug({}, { details });
    const panel = openTools();
    const click = (key: string) => panel.querySelector<HTMLElement>(key)!.click();
    click('[data-inspect="1"]');
    const filter = panel.querySelector<HTMLInputElement>('[data-path-filter]')!;
    filter.value = 'count';
    filter.dispatchEvent(new Event('input'));
    expect(panel.querySelector('[data-results]')!.textContent).toContain('/state/items~1a~0b/0/count');
    expect(panel.querySelector('[data-results]')!.textContent).not.toContain('label');
    expect(panel.querySelector('em')).toBeNull();
    click('[data-view="graph"]');
    expect(panel.querySelector('[data-results]')!.textContent).toMatch(/foo:items.*total.*render/);
    click('[data-view="layout"]');
    expect(panel.querySelector('[data-results]')!.textContent).toContain('240 × 38');
    expect(panel.querySelector('[data-results]')!.textContent).toContain('40 px');
    expect(details).toHaveBeenCalledTimes(1);
    count = 4;
    click('[data-inspect="1"]');
    click('[data-view="changes"]');
    const changes = panel.querySelector('[data-results]')!;
    expect(changes.textContent).toMatch(/count.*2.*4/);
    expect(changes.textContent).toContain('/state/added');
    expect(changes.textContent).toContain('/state/old');
    expect(changes.textContent).not.toContain('label');
    expect(details).toHaveBeenCalledTimes(2);
    const refresh = panel.querySelector<HTMLElement>('[data-inspect="1"]')!;
    refresh.dataset.inspect = '2';
    count = 9;
    refresh.click();
    click('[data-view="changes"]');
    expect(panel.querySelector('[data-results]')!.textContent).toContain('Refresh snapshot');
    click('[data-action="back"]');
    expect(panel.querySelector('pre')).toBeNull();
    click('[data-inspect="1"]');
    click('[data-view="changes"]');
    expect(panel.querySelector('[data-results]')!.textContent).toContain('Refresh snapshot');
});

it('records runtime events on request, bounds the log and disconnects on close', () => {
    let publish!: (event: string, value: unknown) => void;
    const stop = vi.fn();
    const connect = vi.fn(({ emit }) => { publish = emit; return stop; });
    fakeDebug({}, { connect });
    const panel = openTools();
    const click = (key: string) => panel.querySelector<HTMLElement>(key)!.click();
    click('[data-tab="events"]');
    expect(connect).not.toHaveBeenCalled();
    click('[data-action="record"]');
    for (let i = 0; i < 80; i++) publish('signal:change', { name: 'order-' + i, value: '<img>' });
    vi.advanceTimersByTime(600);
    expect(panel.querySelectorAll('[data-event]')).toHaveLength(50);
    expect(panel.textContent).not.toContain('order-0');
    expect(panel.textContent).toContain('order-79');
    expect(panel.querySelector('img')).toBeNull();
    click('[data-action="record"]');
    expect(stop).toHaveBeenCalledTimes(1);
    click('[data-action="record"]');
    publish('component:mount', { tag: 'app-restarted' });
    vi.advanceTimersByTime(600);
    expect(panel.textContent).toContain('app-restarted');
    toggle();
    expect(stop).toHaveBeenCalledTimes(2);
    expect(panel.textContent).not.toContain('order-79');
});

it('can stop tracing even when the log has entries', () => {
    const trace = vi.fn();
    fakeDebug({ trace, tracing: true });
    const panel = openTools();
    panel.querySelector<HTMLElement>('[data-tab="trace"]')!.click();
    panel.querySelector<HTMLElement>('[data-action="stop-trace"]')!.click();
    expect(trace).toHaveBeenCalledWith(false);
});

it('keeps one keyboard shortcut and one accessible launcher when initialised twice', () => {
    initDevTools();
    initDevTools();
    expect(document.querySelectorAll('[data-pdx-devtools-badge]')).toHaveLength(1);
    const badge = document.querySelector<HTMLElement>('[data-pdx-devtools-badge]')!;
    expect(badge.getAttribute('role')).toBe('button');
    expect(badge.tabIndex).toBe(0);
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'd', ctrlKey: true, shiftKey: true, bubbles: true }));
    expect(document.getElementById('pdx-devtools')!.classList.contains('hidden')).toBe(false);
});

it('keeps focus on the same trace control across a polling refresh', () => {
    const panel = openTools();
    panel.querySelector<HTMLElement>('[data-tab="trace"]')!.click();
    const button = panel.querySelector<HTMLButtonElement>('[data-action="stop-trace"]')!;
    button.focus();
    vi.advanceTimersByTime(600);
    expect(document.activeElement).toBe(button);
});
