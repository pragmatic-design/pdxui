// DevTools Overlay — injected by Vite plugin in dev mode.
// Provides: component tree, signal inspector, trace log.
// Toggle with Ctrl+Shift+D. Zero cost in production (tree-shaken).
//
// Architecture: overlay is a plain DOM panel (no framework dependency) that reads the inspector
// core installs in development, `window.__PDX_DEVTOOLS__.debug` — in the inspector's own types,
// not a private idea of that data that tests could mock while the panel showed nothing.

import { inspection, type Capture } from './inspection';
import type { SignalInfo, TraceEntry, TelemetryLevel, DevToolsHook } from '../debug/inspector';
import type { DevtoolsTreeNode, DevtoolsInspection } from '../debug/devtools-api';
import { getTelemetryLevel, setTelemetryLevel } from '../debug/inspector';

/** What the overlay reads of the inspector — `__pdx_debug`, as core installs it on the window. */
interface DebugApi {
    signals(): SignalInfo[];
    traceLog(): TraceEntry[];
    trace(enabled: boolean): void;
    readonly tracing: boolean;
}
/**
 * What it reads of the global: the agent API (v1) for the component tree, and the inspector as
 * `.debug` for signals and the trace. The panel is a client of the API an agent reads.
 */
interface DevtoolsGlobal {
    tree?(): DevtoolsTreeNode[];
    inspect?(target: number): DevtoolsInspection | null;
    props?(target: number): Record<string, unknown> | null;
    details?(target: number): Capture | null;
    connect?(hook: DevToolsHook): () => void;
    debug?: DebugApi;
}
type DevtoolsWindow = Window & {
    __PDX_DEVTOOLS__?: DevtoolsGlobal;
    __PDX_DEVTOOLS_TOGGLE__?: () => void;
};

/** The level the page ran at before the devtools raised it — said in the panel. */
let levelBefore: TelemetryLevel = 0;

let overlayEl: HTMLElement | null = null;
let isVisible = false;
let inspected: number | null = null;
const snapshot = inspection();
const events: { name: string; data: string }[] = [];
let disconnect: (() => void) | undefined;
let dirty = false;
let traceStartedHere = false;
let filter = '';
let opener: HTMLElement | null = null;
let activeTab: 'components' | 'signals' | 'trace' | 'events' = 'components';
let refreshInterval: ReturnType<typeof setInterval> | null = null;

// ─── Styles ────────────────────────────────────────────────────────

const STYLES = `
  #pdx-devtools {
    position: fixed; bottom: 0; inset-inline-end: 0; width: min(480px, 100vw); height: min(620px, 65vh);
    box-sizing: border-box; text-align: start; color-scheme: dark; line-height: 1.5;
    background: #1e1e2e; color: #cdd6f4; font-family: 'Fira Code', monospace;
    font-size: 12px; border-top: 2px solid #89b4fa; border-left: 2px solid #89b4fa;
    z-index: 999999; display: flex; flex-direction: column; overflow: hidden;
    box-shadow: -4px -4px 20px rgba(0,0,0,0.5); border-radius: 8px 0 0 0;
  }
  #pdx-devtools.hidden { display: none; }
  #pdx-devtools .toolbar {
    display: flex; flex-wrap: wrap; background: #181825; padding: 4px 8px; gap: 4px;
    border-bottom: 1px solid #313244; align-items: center;
  }
  #pdx-devtools .toolbar .brand { color: #89b4fa; font-weight: 700; margin-inline-end: 4px; }
  #pdx-devtools .toolbar button {
    background: transparent; color: #a6adc8; border: none; padding: 4px 10px;
    border-radius: 4px; cursor: pointer; font-size: 11px; font-family: inherit;
  }
  #pdx-devtools .toolbar button:hover { background: #313244; color: #cdd6f4; }
  #pdx-devtools .toolbar button.active { background: #313244; color: #89b4fa; }
  #pdx-devtools .toolbar .close { margin-inline-start: auto; color: #f38ba8; }
  #pdx-devtools .content { flex: 1; overflow-y: auto; padding: 8px; }
  #pdx-devtools .row { display:flex; flex-wrap:wrap; gap:4px; align-items:center; margin-block-end:8px; }
  #pdx-devtools .row strong { margin-inline-end:auto; }
  #pdx-devtools .toolbar button, #pdx-devtools .content button, #pdx-devtools summary {
    border-radius:5px; font:inherit; min-height:32px; cursor:pointer; padding:4px 7px; box-sizing:border-box;
  }
  #pdx-devtools .content [aria-pressed=true] { background:#89b4fa; color:#181825; }
  #pdx-devtools input[type=search] {
    width:100%; min-height:34px; padding:5px 8px; border:1px solid #9399b2; border-radius:5px;
    color:#cdd6f4; background:#181825; font:inherit; box-sizing:border-box;
  }
  #pdx-devtools input::placeholder { color:#a6adc8; }
  #pdx-devtools input[data-filter] { width:calc(100% - 16px); margin:8px 8px 0; }
  #pdx-devtools :focus-visible { outline:3px solid #f9e2af; outline-offset:1px; }
  #pdx-devtools .content { overflow-wrap:anywhere; overscroll-behavior:contain; }
  #pdx-devtools .field, #pdx-devtools .dependency, #pdx-devtools [data-event] {
    border-block-end:1px solid #45475a; padding:7px 4px;
  }
  #pdx-devtools .field { display:flex; justify-content:space-between; flex-wrap:wrap; gap:4px; }
  #pdx-devtools .path { color:#94e2d5; user-select:all; }
  #pdx-devtools .dependency { display:flex; align-items:center; justify-content:space-between; gap:5px; }
  #pdx-devtools .dependency > bdi { flex:1; min-width:0; }
  #pdx-devtools .dependency > bdi:last-child { text-align:end; }
  #pdx-devtools .dependency button { max-width:32%; overflow-wrap:anywhere; color:#cba6f7; }
  #pdx-devtools .box-model { direction:ltr; border:1px dashed #fab387; text-align:center; padding:8px; }
  #pdx-devtools .box-model strong { display:block; padding:12px; background:#313244; color:#89dceb; }
  @media (max-width:380px) {
    #pdx-devtools .toolbar .brand { display:none; }
    #pdx-devtools .toolbar button { padding-inline:5px; }
  }
  #pdx-devtools .warning { color:#f38ba8; text-decoration:none; }
  #pdx-devtools .section-title { color: #89b4fa; font-size: 11px; margin: 8px 0 4px; text-transform: uppercase; letter-spacing: 0.5px; }
  #pdx-devtools .tree-item { padding: 3px 0 3px 12px; border-left: 1px solid #313244; }
  #pdx-devtools .content button { color: #89b4fa; background: #181825; border: 0; padding: 5px 8px; cursor: pointer; }
  #pdx-devtools pre { direction:ltr; text-align:left; white-space: pre-wrap; overflow-wrap: anywhere; }
  #pdx-devtools .tree-item:hover { background: #181825; }
  #pdx-devtools .tag { color: #f38ba8; }
  #pdx-devtools .attr { color: #a6e3a1; }
  #pdx-devtools .val { color: #fab387; }
  #pdx-devtools .signal-row { display: flex; justify-content: space-between; padding: 3px 4px; border-bottom: 1px solid #181825; }
  #pdx-devtools .signal-row:hover { background: #181825; }
  #pdx-devtools .signal-name { color: #cba6f7; }
  #pdx-devtools .signal-value { color: #a6e3a1; max-width: 200px; overflow: hidden; text-overflow: ellipsis; }
  #pdx-devtools .signal-subs { color: #bac2de; font-size: 11px; }
  #pdx-devtools .trace-entry { padding: 2px 4px; border-bottom: 1px solid #181825; }
  #pdx-devtools .trace-signal { color: #f9e2af; }
  #pdx-devtools .trace-old { color: #f38ba8; text-decoration: line-through; }
  #pdx-devtools .trace-new { color: #a6e3a1; }
  #pdx-devtools .empty { color: #bac2de; font-style: italic; padding: 16px; text-align: center; }
  #pdx-devtools .level-note { color: #bac2de; font-size: 11px; padding: 8px 4px 0; border-top: 1px solid #313244; margin-top: 8px; }
`;

// ─── Panel Creation ────────────────────────────────────────────────

function createOverlay(): HTMLElement {
    // Inject styles
    const styleEl = document.createElement('style');
    styleEl.textContent = STYLES;
    document.head.appendChild(styleEl);

    const el = document.createElement('div');
    el.id = 'pdx-devtools';
    el.className = 'hidden';
    el.setAttribute('role', 'region');
    el.setAttribute('aria-label', 'PDX DevTools');
    el.innerHTML = `
        <div class="toolbar">
            <span class="brand">PDX</span>
            <button data-tab="components" class="active">Components</button>
            <button data-tab="signals">Signals</button>
            <button data-tab="trace">Trace</button>
            <button data-tab="events">Events</button>
            <button class="close" data-action="close" aria-label="Close DevTools">✕</button>
        </div>
        <input type="search" data-filter aria-label="Filter DevTools" placeholder="Filter by component, file or ID">
        <div class="content" id="pdx-devtools-content"></div>
    `;

    const search = el.querySelector<HTMLInputElement>('[data-filter]')!;
    search.oninput = () => { filter = search.value.trim().toLowerCase(); refresh(); };
    el.addEventListener('keydown', e => {
        if (e.key === 'Escape' && !e.defaultPrevented && !(e.target instanceof HTMLInputElement && e.target.value)) {
            e.preventDefault();
            e.stopPropagation();
            if (inspected !== null) el.querySelector<HTMLElement>('[data-action="back"]')?.click();
            else toggle();
        }
    });
    // A snapshot stays still while it is being read, copied or compared.
    el.addEventListener('click', e => {
        if (!(e.target instanceof HTMLElement)) return;
        if (e.target.dataset.action === 'back') {
            const id = inspected;
            inspected = null;
            snapshot.reset();
            refresh();
            (el.querySelector<HTMLElement>('[data-inspect="' + id + '"]') ?? search).focus();
            return;
        }
        const id = e.target.dataset.inspect;
        if (!id) return;
        inspected = Number(id);
        refresh();
        el.querySelector<HTMLElement>('[data-inspect]')?.focus();
    });

    // Tab switching
    el.querySelectorAll('[data-tab]').forEach(btn => {
        btn.addEventListener('click', () => {
            inspected = null;
            snapshot.reset();
            filter = search.value = '';
            stopEvents();
            activeTab = (btn as HTMLElement).dataset.tab as typeof activeTab;
            el.querySelectorAll('[data-tab]').forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            refresh();
        });
    });

    // Close button
    el.querySelector('[data-action="close"]')?.addEventListener('click', () => toggle());

    document.body.appendChild(el);
    return el;
}

// ─── Rendering ─────────────────────────────────────────────────────

function refresh(): void {
    if (!overlayEl || !isVisible) return;
    const content = overlayEl.querySelector('#pdx-devtools-content');
    if (!content) return;

    const hook = (window as DevtoolsWindow).__PDX_DEVTOOLS__;
    const debug = hook?.debug;
    if (!hook || !debug) {
        // What is missing is the HOOK, not the page's components: «No Pragmatic components
        // detected.» would be wrong on a page made only of them.
        content.innerHTML = '<div class="empty">Debug hook not found — is @pdxui/core running in dev mode? '
            + 'The panel reads window.__PDX_DEVTOOLS__, which core installs in development.</div>';
        return;
    }

    const search = overlayEl.querySelector<HTMLInputElement>('[data-filter]')!;
    search.hidden = inspected !== null;
    search.placeholder = activeTab === 'components' ? 'Filter by component, file or ID' : 'Filter ' + activeTab;
    for (const tab of overlayEl.querySelectorAll<HTMLElement>('[data-tab]')) {
        tab.setAttribute('aria-pressed', String(activeTab === tab.dataset.tab));
    }
    switch (activeTab) {
        case 'components':
            renderComponents(content as HTMLElement, hook);
            break;
        case 'signals':
            renderSignals(content as HTMLElement, debug);
            break;
        case 'events':
            renderEvents(content as HTMLElement, hook);
            break;
        case 'trace':
            renderTrace(content as HTMLElement, debug);
            break;
    }
    // The registries fill at telemetry level 2, which the devtools set when they were installed:
    // said, so the cost and the reason are not a surprise.
    const note = content.querySelector<HTMLElement>('[data-telemetry]') ?? document.createElement('div');
    note.dataset.telemetry = '';
    note.className = 'level-note';
    note.textContent = getTelemetryLevel() === 2
        ? `Telemetry level 2 (set by the devtools; the page ran at level ${levelBefore}).`
        : `Telemetry level ${getTelemetryLevel()}: the registries fill at level 2.`;
    content.appendChild(note);
}

function renderComponents(container: HTMLElement, hook: DevtoolsGlobal): void {
    try {
        if (inspected !== null && hook.details) {
            snapshot.render(container, inspected, hook.details(inspected));
            return;
        }
        const tree = hook.tree?.() ?? [];
        if (tree.length === 0) {
            container.innerHTML = '<div class="empty">No components on this page.</div>';
            return;
        }

        let html = '<div class="section-title">Component Tree</div>';
        html += renderTreeNodes(tree, 0, hook) || '<div class="empty">No matches</div>';
        container.innerHTML = html;
    } catch {
        container.innerHTML = '<div class="empty">Error reading component tree.</div>';
    }
}

function renderTreeNodes(nodes: DevtoolsTreeNode[], depth: number, hook: DevtoolsGlobal): string {
    let html = '';
    for (const node of nodes) {
        if (filter && !matches(node.tag, node.file ?? '', String(node.id))) {
            html += renderTreeNodes(node.children, depth, hook);
            continue;
        }
        const indent = Math.min(depth, 6) * 16;
        // Its declared props, as `inspect()` reads them — values, not the attributes on the element.
        const props = (hook.props ? hook.props(node.id) : hook.inspect?.(node.id)?.props) ?? {};
        const attrs = Object.entries(props)
            .map(([k, v]) => `<span class="attr">${esc(k)}</span>=<span class="val">"${esc(format(v))}"</span>`)
            .join(' ');
        html += `<div class="tree-item" style="padding-inline-start:${indent + 12}px" data-id="${node.id}"${node.file ? ` title="${esc(node.file)}"` : ''}>`;
        html += `<span class="tag">&lt;${esc(node.tag)}</span>${attrs ? ' ' + attrs : ''}<span class="tag">&gt;</span>`;
        if (hook.details) html += ` <button data-inspect="${node.id}" aria-label="Inspect ${esc(node.tag)}">Inspect</button>`;
        html += `</div>`;
        if (node.children.length) {
            html += renderTreeNodes(node.children, depth + 1, hook);
        }
    }
    return html;
}

function renderSignals(container: HTMLElement, debug: DebugApi): void {
    try {
        const signals = debug.signals();
        if (!signals || signals.length === 0) {
            container.innerHTML = '<div class="empty">No signals registered.</div>';
            return;
        }

        let html = '<div class="section-title">Signals (' + signals.length + ')</div>';
        for (const s of signals) {
            const val = typeof s.value === 'object' ? JSON.stringify(s.value) : String(s.value);
            if (!matches(s.name, val)) continue;
            html += `<div class="signal-row">`;
            html += `<span class="signal-name">${esc(s.name)}</span>`;
            html += `<span class="signal-value" title="${esc(val)}">${esc(val.slice(0, 50))}</span>`;
            html += `<span class="signal-subs">${s.subscriberCount} subs</span>`;
            html += `</div>`;
        }
        container.innerHTML = html;
    } catch {
        container.innerHTML = '<div class="empty">Error reading signals.</div>';
    }
}

function matches(...values: string[]) {
    return !filter || values.some(text => text.toLowerCase().includes(filter));
}

function stopEvents(leaving = true) {
    disconnect?.();
    disconnect = undefined;
    dirty = false;
    if (leaving) updateEvents = undefined;
}

function renderEvents(container: HTMLElement, hook: DevtoolsGlobal) {
    if (!hook.connect) {
        container.textContent = 'This page has no runtime event stream.';
        return;
    }
    const bar = document.createElement('div');
    bar.className = 'row';
    const record = document.createElement('button');
    record.dataset.action = 'record';
    record.textContent = disconnect ? 'Stop recording' : 'Record events';
    record.onclick = () => {
        if (disconnect) stopEvents(false);
        else disconnect = hook.connect?.({
            emit(name, payload) {
                if (events.length === 50) events.shift();
                // Core already detached and masked the payload. Keep only a short preview.
                events.push({ name, data: (JSON.stringify(payload) ?? '').slice(0, 1000) });
                dirty = true;
            },
        });
        record.textContent = disconnect ? 'Stop recording' : 'Record events';
        draw();
    };
    const clear = document.createElement('button');
    clear.textContent = 'Clear events';
    clear.onclick = () => { events.length = 0; draw(); };
    bar.append(record, clear);
    const list = document.createElement('div');
    const draw = () => {
        dirty = false;
        list.replaceChildren();
        for (let i = events.length - 1; i >= 0; i--) {
            const { name, data } = events[i];
            if (!matches(name, data)) continue;
            const row = document.createElement('div');
            row.dataset.event = '';
            const title = document.createElement('strong');
            title.textContent = name;
            title.className = 'signal-name';
            row.append(title, ' ', data);
            list.append(row);
        }
        if (!list.childElementCount) list.textContent = events.length ? 'No matches' : 'Record to see the last 50 runtime events.';
    };
    container.replaceChildren(bar, list);
    draw();
    updateEvents = draw;
}

let updateEvents: (() => void) | undefined;

function renderTrace(container: HTMLElement, debug: DebugApi): void {
    try {
        const log = debug.traceLog();
        const control = container.querySelector<HTMLButtonElement>('[data-trace-control]') ?? document.createElement('button');
        control.dataset.traceControl = '';
        const enabled = debug.tracing;
        control.dataset.action = enabled ? 'stop-trace' : 'enable-trace';
        control.textContent = enabled ? 'Stop tracing' : 'Enable Tracing';
        control.onclick = () => {
            debug.trace(!enabled);
            traceStartedHere = !enabled;
            refresh();
        };
        const list = control.nextElementSibling ?? document.createElement('div');
        // Keep the focused control in place while the trace changes.
        if (!control.parentNode) container.replaceChildren(control, list);
        if (!log.length) {
            list.textContent = enabled ? 'Tracing is on. Change something on the page.' : 'Tracing disabled.';
            return;
        }

        let html = '<div class="section-title">Trace Log (' + log.length + ' entries)</div>';
        for (let i = log.length - 1; i >= Math.max(0, log.length - 50); i--) {
            const entry = log[i];
            if (!matches(entry.trigger, entry.effect, entry.error ?? '')) continue;
            html += `<div class="trace-entry">`;
            html += `<span class="trace-signal">${esc(entry.trigger)}</span> `;
            html += `<span class="trace-old">${esc(format(entry.oldValue))}</span> → `;
            html += `<span class="trace-new">${esc(format(entry.newValue))}</span>`;
            html += ` ⚡ ${esc(entry.effect)}`;
            if (entry.error) html += ` <span class="trace-old">${esc(entry.error)}</span>`;
            html += `</div>`;
        }
        list.innerHTML = html;
    } catch {
        container.innerHTML = '<div class="empty">Error reading trace log.</div>';
    }
}

function format(value: unknown): string {
    if (value === undefined) return 'undefined';
    if (value === null) return 'null';
    if (typeof value === 'object') return JSON.stringify(value).slice(0, 40);
    return String(value);
}

/** Escape app-controlled values before putting them in innerHTML (prevents XSS in the panel). */
function esc(value: unknown): string {
    return String(value)
        .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

// ─── Toggle ────────────────────────────────────────────────────────

/**
 * Show or hide the DevTools overlay, creating it on first use.
 *
 * While visible it polls every 500ms; hiding it stops the interval, so a panel left open does not
 * quietly cost a re-read of the signal registry forever. Also bound to Ctrl+Shift+D by
 * {@link initDevTools}.
 */
export function toggle(): void {
    if (!overlayEl) overlayEl = createOverlay();

    isVisible = !isVisible;
    overlayEl.classList.toggle('hidden', !isVisible);

    if (isVisible) {
        opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
        // Focus the fixed toolbar before building the tree. Focusing after inserting
        // hundreds of rows forces the browser to lay out all of them synchronously.
        overlayEl.querySelector<HTMLElement>('[data-tab].active')?.focus({ preventScroll: true });
        refresh();
        // Auto-refresh every 500ms while visible
        refreshInterval = setInterval(() => {
            if (activeTab === 'events') {
                if (dirty) updateEvents?.();
            } else if (activeTab === 'trace' || (inspected === null && !overlayEl?.querySelector('.content button:focus'))) refresh();
        }, 500);
    } else {
        inspected = null;
        snapshot.reset();
        stopEvents();
        events.length = 0;
        if (traceStartedHere) (window as DevtoolsWindow).__PDX_DEVTOOLS__?.debug?.trace(false);
        traceStartedHere = false;
        filter = overlayEl.querySelector<HTMLInputElement>('[data-filter]')!.value = '';
        if (overlayEl.contains(document.activeElement)) opener?.focus({ preventScroll: true });
        opener = null;
        overlayEl.querySelector('#pdx-devtools-content')?.replaceChildren();
        if (refreshInterval) { clearInterval(refreshInterval); refreshInterval = null; }
    }
}

function shortcut(e: KeyboardEvent) {
    if (!e.defaultPrevented && !e.repeat && e.ctrlKey && e.shiftKey && e.key.toLowerCase() === 'd') {
        e.preventDefault();
        toggle();
    }
}

// ─── Init ──────────────────────────────────────────────────────────

/**
 * Install the DevTools overlay: the Ctrl+Shift+D shortcut and the global handle.
 *
 * Call it from a development entry point only. It is behind `@pdxui/core/devtools` rather than
 * the barrel precisely so a production bundle that never imports it never carries the panel, its
 * polling or its DOM.
 */
export function initDevTools(): void {
    if (document.querySelector('[data-pdx-devtools-badge]')) return;
    // Level 2 before the app builds anything: a signal registers itself when it is CREATED, so a
    // level raised when the panel opens finds the registries empty (the inspector says so). The
    // plugin puts this script before the app's. Dev-only, as this whole module is.
    levelBefore = getTelemetryLevel();
    if (levelBefore < 2) setTelemetryLevel(2);

    // Keyboard shortcut: Ctrl+Shift+D
    document.addEventListener('keydown', shortcut);

    // Make toggle available globally for other tools
    (window as DevtoolsWindow).__PDX_DEVTOOLS_TOGGLE__ = toggle;

    // Small floating badge
    const badge = document.createElement('div');
    badge.style.cssText = 'position:fixed;bottom:8px;right:8px;background:#89b4fa;color:#1e1e2e;padding:4px 10px;border-radius:12px;font:bold 11px system-ui;cursor:pointer;z-index:999998;opacity:0.7;transition:opacity 0.2s;';
    badge.textContent = 'PDX';
    badge.dataset.pdxDevtoolsBadge = '';
    badge.tabIndex = 0;
    badge.setAttribute('role', 'button');
    badge.setAttribute('aria-label', 'PDX DevTools');
    badge.setAttribute('aria-keyshortcuts', 'Control+Shift+D');
    badge.addEventListener('keydown', e => {
        if (!e.repeat && (e.key === 'Enter' || e.key === ' ')) {
            e.preventDefault();
            toggle();
        }
    });
    badge.title = 'Pragmatic DevTools (Ctrl+Shift+D)';
    badge.addEventListener('click', toggle);
    badge.addEventListener('mouseenter', () => badge.style.opacity = '1');
    badge.addEventListener('mouseleave', () => badge.style.opacity = '0.7');
    // Not on a phone layout. Fixed in the bottom-right corner, the badge sits on an app's bottom
    // navigation: a tap on its last item would open the devtools instead. The shortcut
    // above still opens the panel everywhere; the query is followed, so a resize shows or hides it.
    const phone = window.matchMedia?.(BADGE_HIDDEN_QUERY);
    badge.hidden = !!phone?.matches;
    phone?.addEventListener?.('change', (e) => { badge.hidden = e.matches; });
    document.body.appendChild(badge);
}

/** Where the badge would cover the app: a touch device, or a window narrower than a tablet. */
const BADGE_HIDDEN_QUERY = '(pointer: coarse), (max-width: 767px)';
