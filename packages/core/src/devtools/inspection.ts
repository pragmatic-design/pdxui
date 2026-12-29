// Work exclusively on the already masked, serialisable details returned by core.
// Searching or switching views must never read a live property or measure the DOM.
import type { devtoolsApi } from '../debug/devtools-api';

export type Capture = NonNullable<ReturnType<typeof devtoolsApi.details>>;
type View = 'values' | 'changes' | 'graph' | 'layout';

function fields(snapshot: Capture) {
    const values = new Map<string, string>();
    function visit(path: string, value: unknown) {
        if (value !== null && typeof value === 'object') {
            const keys = Object.keys(value);
            if (keys.length) {
                for (const key of keys) {
                    const segment = key.replace(/~/g, '~0').replace(/\//g, '~1');
                    visit(path + '/' + segment, (value as Record<string, unknown>)[key]);
                }
                return;
            }
        }
        values.set(path, JSON.stringify(value));
    }
    for (const name of ['props', 'state', 'deriveds', 'members'] as const) {
        if (snapshot[name] && Object.keys(snapshot[name]).length) visit('/' + name, snapshot[name]);
    }
    return values;
}

function element<K extends keyof HTMLElementTagNameMap>(tag: K, content: string, className = '') {
    const node = document.createElement(tag);
    node.textContent = content;
    node.className = className;
    return node;
}

function showLayout(root: HTMLElement, box: Capture['layout'], previous?: Capture['layout']) {
    const n = (value: number) => String(Math.round(value * 100) / 100);
    const size = (b: Capture['layout']) => n(b.width) + ' × ' + n(b.height) + ' px';
    const model = element('div', '', 'box-model');
    for (const [label, value] of [['Margin', box.margin], ['Border', box.border], ['Padding', box.padding]]) {
        model.append(element('div', label + '  ' + (value || '—')));
    }
    model.append(element('strong', size(box) + ' · bounds'));
    root.append(model);
    const row = (key: string, value: string, warning = false) => {
        const line = element('div', '', 'field');
        line.append(element('span', key), element('bdi', value, warning ? 'warning' : 'val'));
        root.append(line);
    };
    if (previous) row('Previous bounds', size(previous));
    row('Viewport X / Y', n(box.x) + ' / ' + n(box.y) + ' px');
    row('Flow', [box.display, box.position, box.direction, box.writingMode].filter(Boolean).join(' · '));
    row('Sizing', box.boxSizing);
    row('Client', box.clientWidth + ' × ' + box.clientHeight + ' px');
    row('Overflow X', n(box.overflowX) + ' px · ' + box.overflowStyleX, box.overflowX > 0);
    row('Overflow Y', n(box.overflowY) + ' px · ' + box.overflowStyleY, box.overflowY > 0);
}

export function inspection() {
    // At most the current capture and its predecessor. Dropped on Back, tab switch and close.
    let previous: Capture | undefined;
    let current: Capture | undefined;
    let inspected: number | undefined;
    let view: View = 'values';
    let query = '';

    function reset() {
        current = previous = undefined;
        inspected = undefined;
        view = 'values';
        query = '';
    }

    function render(container: HTMLElement, id: number, snapshot: Capture | null) {
        if (id !== inspected) reset();
        inspected = id;
        previous = current;
        current = snapshot ?? undefined;
        const back = element('button', 'Back');
        back.dataset.action = 'back';
        const refresh = element('button', 'Refresh snapshot');
        refresh.dataset.inspect = String(id);
        const title = element('strong', snapshot ? snapshot.tag + ' #' + id : 'Component unmounted');
        const bar = element('div', '', 'row');
        bar.append(back, title, refresh);
        container.replaceChildren(bar);
        if (!snapshot) { reset(); return; }

        const nav = element('div', '', 'row');
        const search = element('input', '');
        search.type = 'search';
        search.placeholder = 'Filter paths or values';
        search.setAttribute('aria-label', 'Filter snapshot');
        search.dataset.pathFilter = '';
        search.value = query;
        const result = element('div', '');
        result.dataset.results = '';
        const status = element('div', '', 'level-note');
        status.setAttribute('role', 'status');
        status.dir = 'ltr';
        const raw = element('details', '');
        raw.append(element('summary', 'Snapshot JSON'), element('pre', JSON.stringify(snapshot, null, 2)));
        container.append(nav, search, status, result, raw);

        const values = fields(snapshot);
        const before = previous && fields(previous);
        let limit = 50;
        const draw = () => {
            result.replaceChildren();
            const needle = query.trim().toLowerCase();
            const matches = (s: string) => !needle || s.toLowerCase().includes(needle);
            for (const btn of nav.querySelectorAll('button')) btn.setAttribute('aria-pressed', String(btn.dataset.view === view));
            search.hidden = view === 'layout';
            status.textContent = '';
            if (view === 'layout') return showLayout(result, snapshot.layout, previous?.layout);
            if (view === 'changes' && !before) {
                result.textContent = 'Refresh snapshot after an edit to compare the two captures.';
                return;
            }
            let count = 0;
            if (view === 'graph') {
                for (const item of snapshot.graph) {
                    const from = item.deps.join(', ') || 'Source';
                    const to = item.subscribers.join(', ') || 'No readers';
                    if (!matches(item.name + ' ' + from + ' ' + to) || ++count > limit) continue;
                    const line = element('div', '', 'dependency');
                    line.dir = 'ltr';
                    const name = element('button', item.name);
                    name.title = 'Filter dependencies by ' + item.name;
                    name.onclick = () => {
                        query = search.value = item.name;
                        limit = 50;
                        draw();
                        search.focus();
                        search.select();
                    };
                    line.append(element('bdi', from), ' → ', name, ' → ', element('bdi', to));
                    result.append(line);
                }
            } else {
                const diff = view === 'changes' ? before : undefined;
                const keys = diff ? new Set([...values.keys(), ...diff.keys()]) : values.keys();
                for (const key of keys) {
                    const old = diff?.get(key);
                    const value = values.get(key);
                    if (diff && old === value) continue;
                    if (!matches(key + ' ' + (value ?? '') + ' ' + (old ?? '')) || ++count > limit) continue;
                    const line = element('div', '', 'field');
                    line.append(element('bdi', key, 'path'));
                    const data = element('div', '');
                    data.dir = 'ltr';
                    if (diff) data.append(element('bdi', old ?? 'Added', old === undefined ? 'attr' : 'trace-old'), ' → ');
                    data.append(element('bdi', value ?? 'Removed', value === undefined ? 'warning' : 'val'));
                    line.append(data);
                    result.append(line);
                }
            }
            status.textContent = count ? Math.min(count, limit) + ' of ' + count : 'No matches';
            if (count > limit) {
                const more = element('button', 'Show more');
                more.onclick = () => {
                    limit += 50;
                    draw();
                    const next = result.children[limit - 50] as HTMLElement;
                    next.tabIndex = -1;
                    next.focus();
                };
                result.append(more);
            }
        };
        function choose(next: View) {
            view = next;
            limit = 50;
            query = search.value = '';
            draw();
        }
        for (const [key, name] of [['values', 'Objects'], ['changes', 'Changes'], ['graph', 'Dependencies'], ['layout', 'Layout']] as const) {
            const btn = element('button', name);
            btn.dataset.view = key;
            btn.onclick = () => choose(key);
            nav.append(btn);
        }
        search.oninput = () => { query = search.value; limit = 50; draw(); };
        draw();
    }

    return { render, reset };
}
