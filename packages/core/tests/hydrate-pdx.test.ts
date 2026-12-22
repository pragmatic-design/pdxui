// A .pdx compiled to hydrate takes over the markup its server module wrote (#160, part 4b).
//
// Each row is compiled three times: for the server (ssr), for the client as it always is, and for the
// client with `hydrate`. The server's string is parsed in a document where the hydrating module's
// component is defined, under the same tag, so its host adopts the markup as it connects. The page must
// end as a mount of the client's module would, with no marker left, every element the server wrote
// still the same object, and a change of state afterwards reaching the adopted nodes.

import { describe, it, expect, beforeAll, afterEach, vi } from 'vitest';
import * as core from '../src/index';
import { compile } from '../../compiler/src/plugin';
import { renderToString } from '../src/server/render-string';
import { installHydration } from '../src/hydrate/host';
import * as hydrateEntry from '../src/hydrate/index';
import { children } from './string-parity';

interface Row {
    name: string;
    template: string;
    script?: string;
    /** Done after hydrating, and the text the page must then hold. */
    change?: { act: (host: HTMLElement) => void; shows: string };
}

let seq = 0;

/** A module compiled as a production build compiles it, run, its component defined under `tag`. */
function define(row: Row, name: string, options: { ssr?: boolean; hydrate?: boolean }): string {
    const src = `<template>${row.template}</template>\n<script>\n${row.script ?? ''}\n</script>\n`;
    const { code } = compile(src, `${name}.pdx`, [], undefined, { production: true, ...options });
    // Its imports from core and from core's hydrate entry (#1595), read off the modules here.
    const body = code.replace(/^\s*import\s*\{([^}]*)\}\s*from\s*'@pdxui\/core(?:\/hydrate)?';?\s*$/gm, 'const {$1} = __core;');
    new Function('__core', body)({ ...core, ...hydrateEntry });
    return `app-${name}`;
}

const boxes: HTMLElement[] = [];
afterEach(() => { for (const b of boxes.splice(0)) b.remove(); vi.restoreAllMocks(); });

/** The markup parsed in a detached box, then put in the document: the host connects with its subtree. */
function page(markup: string): HTMLElement {
    const box = document.createElement('div');
    box.innerHTML = markup;
    document.body.appendChild(box);
    boxes.push(box);
    return box;
}

async function settle(): Promise<void> {
    for (let i = 0; i < 3; i++) {
        await new Promise((r) => setTimeout(r, 0));
        await new Promise((r) => requestAnimationFrame(() => r(null)));
    }
}

beforeAll(() => {
    installHydration();
    if (!customElements.get('hy-pdx-card')) {
        core.component('hy-pdx-card', {
            props: { heading: core.prop('none') },
            render: (ctx) => core.html`<div class="card"><h3>${ctx.heading}</h3><slot></slot></div>`,
        });
    }
    // A prop named after a global attribute the host strips once it has read it (component.ts).
    if (!customElements.get('hy-pdx-titled')) {
        core.component('hy-pdx-titled', {
            props: { title: core.prop('') },
            render: (ctx) => core.html`<h3>${ctx.title}</h3>`,
        });
    }
});

const rows: Row[] = [
    { name: 'static markup and text', template: '<section class="a"><h2>Title</h2><p>a &amp; b</p></section>' },
    { name: 'a signal and a prop in text', template: '<p>{{ n }} items, {{ label }}</p><button @click="n++">+</button>', script: "@prop label: string = 'Hi';\nlet n = $signal(3);", change: { act: (h) => h.querySelector('button')!.click(), shows: '4 items' } },
    { name: 'bound attributes, a class and a style', template: "<a :href=\"url\" :title=\"t\" class=\"base\" :class.on=\"on\" :style.color=\"c\">x</a><button @click=\"t = 'U'\">t</button>", script: "let url = $signal('/a'); let t = $signal('T'); let on = $signal(true); let c = $signal('red');", change: { act: (h) => h.querySelector('button')!.click(), shows: 'x' } },
    { name: '@if and @else', template: '<div>@if (open) { <p>open {{ n }}</p> } @else { <p>closed</p> }</div><button @click="open = !open">t</button>', script: 'let open = $signal(true); let n = $signal(1);', change: { act: (h) => h.querySelector('button')!.click(), shows: 'closed' } },
    { name: '@if / @else if / @else', template: '<div>@if (n === 1) { <b>one</b> } @else if (n === 2) { <b>two</b> } @else { <b>other</b> }</div><button @click="n = 1">1</button>', script: 'let n = $signal(2);', change: { act: (h) => h.querySelector('button')!.click(), shows: 'one' } },
    { name: '@for with track', template: '<ul>@for (rows as r; track r.id) { <li>{{ r.name }}</li> }</ul><button @click="rows = [rows[1]]">x</button>', script: "let rows = $signal([{ id: 1, name: 'a' }, { id: 2, name: 'b' }]);", change: { act: (h) => h.querySelector('button')!.click(), shows: 'b' } },
    { name: '@switch', template: "<div>@switch (s) { @case ('on') { <b>On</b> } @default { <b>Off</b> } }</div><button @click=\"s = 'on'\">x</button>", script: "let s = $signal('off');", change: { act: (h) => h.querySelector('button')!.click(), shows: 'On' } },
    // A page shows an HTML string it was given (rendered markdown) with :innerHTML: the server writes it
    // as the element's content, and hydration keeps it — then a new string replaces it.
    { name: ':innerHTML and :textContent', template: '<article :innerHTML="doc"></article><p :textContent="plain"></p><button @click="doc = \'<h3>next</h3>\'">x</button>', script: "let doc = $signal('<h2 id=\"a\">Doc</h2><p>one <em>two</em></p>'); let plain = $signal('<b>text</b>');", change: { act: (h) => h.querySelector('button')!.click(), shows: 'next' } },
    { name: '@show around one element', template: '@show (on) { <p>shown</p> }<button @click="on = !on">x</button>', script: 'let on = $signal(true);' },
    { name: 'a component with a prop and a slot, a binding in its slot', template: '<hy-pdx-card :heading="h"><p>body {{ n }}</p></hy-pdx-card><button @click="n++">+</button>', script: "let h = $signal('Card'); let n = $signal(1);", change: { act: (h) => h.querySelector('button')!.click(), shows: 'body 2' } },
    // A slot given static text only, as `<pdx-button>Open</pdx-button>` is: nothing in it is bound, so
    // the parent's walk never reaches the region, and its markers must still go (#1625).
    { name: 'a component whose slot holds static text only', template: '<hy-pdx-card heading="Card">Open</hy-pdx-card>' },
    // The server's host strips `title` as the client's does; the client, hydrating, must still read it.
    { name: 'a component prop named title, given as an attribute', template: '<hy-pdx-titled title="Revenue"></hy-pdx-titled>' },
    { name: 'SVG', template: '<svg viewBox="0 0 10 10"><path :d="d"></path></svg>', script: "let d = $signal('M0 0L10 10');" },
];

describe('a .pdx compiled to hydrate takes over its server markup', () => {
    for (const row of rows) {
        it(row.name, async () => {
            const n = ++seq;
            // The mount it must equal: the client's module as it always is.
            const mounted = page('');
            mounted.appendChild(document.createElement(define(row, `hm${n}`, {})));
            await settle();

            const serverTag = define(row, `hs${n}`, { ssr: true });
            const clientTag = define(row, `hc${n}`, { hydrate: true });
            const markup = renderToString(() => new Function('html', `return html\`<${serverTag}></${serverTag}>\``)(core.html))
                .split(serverTag).join(clientTag);
            const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
            // Parsed detached: the elements the server wrote, before the host takes them over.
            const box = document.createElement('div');
            box.innerHTML = markup;
            const written = Array.from(box.querySelectorAll(`${clientTag} *`));
            document.body.appendChild(box);
            boxes.push(box);
            await settle();
            expect(warn, 'the host adopted its markup instead of rendering afresh').not.toHaveBeenCalled();

            const host = box.firstElementChild as HTMLElement;
            const mountedHost = mounted.firstElementChild as HTMLElement;
            expect(children(host), `markup: ${markup}`).toBe(children(mountedHost));
            expect(host.innerHTML, 'no hydration marker is left').not.toMatch(/<!--\/?pdx(-slot)?[-:\w]*-->/);
            for (const el of written) expect(host.contains(el), `<${el.localName}> was replaced`).toBe(true);

            if (row.change) {
                row.change.act(host);
                await settle();
                expect(host.textContent).toContain(row.change.shows);
            }
        });
    }
});

describe('the module compiled to hydrate', () => {
    const src = '<template><p :title="t">{{ n }}</p>@if (n > 0) { <b>x</b> }</template>\n<script>\nlet n = $signal(1); let t = $signal(\'T\');\n</script>\n';

    it('walks the server\'s markup when it is handed it, and clones its own otherwise', () => {
        const { code } = compile(src, 'hy-shape.pdx', [], undefined, { production: true, hydrate: true });
        expect(code).toContain('hydrationRange()');
        expect(code).toContain('__hwalk');
        expect(code).toContain('staticBlock');
        expect(code).toContain('placePart(');
    });

    it('without the option, the module is as it was', () => {
        const { code } = compile(src, 'hy-shape.pdx', [], undefined, { production: true });
        expect(code).not.toContain('hydrationRange');
        expect(code).not.toContain('__hwalk');
        expect(code).not.toContain('placePart');
    });
});

function beforeAdoption(template: string, script: string, arriveLate = false) {
    const row = { name: 'early', template, script };
    const name = 'late' + ++seq;
    const client = 'app-' + name;
    const server = define(row, 'initial' + seq, { ssr: true });
    const markup = renderToString(() => new Function('html', `return html\`<${server}></${server}>\``)(core.html))
        .replaceAll(server, client);
    const arrive = () => define(row, name, { hydrate: true });
    if (!arriveLate) arrive();
    const box = document.createElement('div');
    box.innerHTML = markup;
    boxes.push(box);
    return { box, markup, arrive, mount: () => document.body.appendChild(box) };
}

it.each([
    ['input', '<input ::value="s">', 'typed'],
    ['textarea', '<textarea ::value="s"></textarea>', 'typed'],
    ['select', '<select ::value="s"><option value="a">A</option><option value="b">B</option></select>', 'b'],
])('preserves %s edits made before upgrade', async (tag, template, typed) => {
    const { box, arrive, mount } = beforeAdoption(template + '<p>{{ s }}</p>', "let s = $signal('a');", true);
    mount();
    const field = box.querySelector<HTMLInputElement>(tag)!;
    field.value = typed;
    field.dispatchEvent(new Event(tag === 'select' ? 'change' : 'input', { bubbles: true }));
    arrive();
    await settle();
    expect(box.querySelector(tag)).toBe(field);
    expect(field.value).toBe(typed);
    expect(box.querySelector('p')!.textContent).toBe(typed);
});

it.each(['input', 'change', 'keydown', 'focusin'])('keeps %s live outside a late definition', async event => {
    const { box, mount, arrive } = beforeAdoption(`<div @${event}="n++"><input></div><p>{{ n }}</p>`, 'let n = $signal(0);', true);
    mount();
    const outer = vi.fn();
    const capture = vi.fn();
    box.addEventListener(event, capture, true);
    box.addEventListener(event, outer);
    const field = box.querySelector('input')!;
    const alreadyLive = vi.fn();
    field.addEventListener(event, alreadyLive);
    if (event === 'focusin') field.focus();
    else field.dispatchEvent(new Event(event, { bubbles: true }));
    expect(outer).toHaveBeenCalledOnce();
    expect(capture).toHaveBeenCalledOnce();
    arrive();
    await settle();
    expect(box.querySelector('p')!.textContent).toBe('1');
    expect(outer).toHaveBeenCalledOnce();
    expect(capture).toHaveBeenCalledOnce();
    expect(alreadyLive).toHaveBeenCalledOnce();
});

it('replays a key through local capture, target and bubble with the original type, key and once semantics', async () => {
    const { box, mount, arrive } = beforeAdoption(
        '<div @keydown.capture="log(1, $event)" @keydown="log(3, $event)"><input @keydown.enter.once="log(2, $event)"></div><p>{{ out }}</p>',
        `let out = $signal('');
        function log(n: number, e: KeyboardEvent) {
            if (e.type === 'keydown' && e.key === 'Enter' && e.target instanceof HTMLInputElement
                && e.currentTarget === (n === 2 ? e.target : e.target.parentNode)) out += n;
        }`, true);
    mount();
    const field = box.querySelector('input')!;
    const send = () => field.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, key: 'Enter' }));
    const capture = vi.fn();
    box.addEventListener('keydown', capture, true);
    send();
    send();
    arrive();
    await settle();
    expect(box.querySelector('p')!.textContent).toBe('12313');
    send();
    await settle();
    expect(box.querySelector('p')!.textContent).toBe('1231313');
    expect(capture).toHaveBeenCalledTimes(3);
});

it('replays a delegated key on its own row without notifying live ancestors again', async () => {
    const { box, mount, arrive } = beforeAdoption(
        '<div>@for (items as item; track item) { <input @keydown.enter="n += item"> }</div><p>{{ n }}</p>',
        'const items = [1, 2]; let n = $signal(0);', true);
    mount();
    const capture = vi.fn();
    box.addEventListener('keydown', capture, true);
    box.querySelectorAll('input')[1].dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, key: 'Enter' }));
    arrive();
    await settle();
    expect(box.querySelector('p')!.textContent).toBe('2');
    expect(capture).toHaveBeenCalledOnce();
});

describe.each(['interaction', 'viewport'])('a key before the %s module', trigger => {
    it.each(['host', 'block'])('activates the late %s', async kind => {
        const host = kind === 'host';
        const field = '<input @keydown="n++">';
        const { box, mount, arrive } = beforeAdoption(
            (host ? field : `@hydrate (${trigger}) { ${field} }`) + '<p>{{ n }}</p>',
            (host ? `@hydrate ${trigger};\n` : '') + 'let n = $signal(0);', true);
        mount();
        const seen = vi.fn();
        box.addEventListener('keydown', seen, true);
        const input = box.querySelector('input')!;
        input.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, key: 'x' }));
        arrive();
        await settle();
        expect(box.querySelector('p')!.textContent).toBe('1');
        expect(seen).toHaveBeenCalledOnce();
        input.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, key: 'y' }));
        await settle();
        expect(box.querySelector('p')!.textContent).toBe('2');
        expect(seen).toHaveBeenCalledTimes(2);
    });
});

// A router moves the focus to the page it shows, before the page's chunk has arrived. That focus is
// an early event on the host, and only a host waiting for `interaction` is taken over by it.
it.each([['timer(600000)', true], ['interaction', false]])('a focus before the %s module leaves it waiting: %s', async (trigger, waits) => {
    const { box, mount, arrive } = beforeAdoption('<button @click="n++">{{ n }}</button>', `@hydrate ${trigger};\nlet n = $signal(0);`, true);
    mount();
    const host = box.firstElementChild as HTMLElement;
    host.tabIndex = -1;
    host.focus();
    expect(document.activeElement).toBe(host);
    arrive();
    await settle();
    expect(host.hasAttribute('data-pdx-ssr')).toBe(waits);
});

it.each(['input', 'change', 'keydown'])('delivers the activating %s once', async event => {
    const { box, mount } = beforeAdoption(`<input @${event}="n++"><p>{{ n }}</p>`, '@hydrate interaction;\nlet n = $signal(0);');
    const outer = vi.fn();
    box.addEventListener(event, outer);
    mount();
    const input = box.querySelector('input')!;
    input.dispatchEvent(new Event(event, { bubbles: true }));
    await settle();
    expect(box.querySelector('p')!.textContent).toBe('1');
    expect(outer).toHaveBeenCalledOnce();
});

it.each(['checkbox', 'radio'])('writes the initial %s selection before JS runs', type => {
    const group = type === 'checkbox' ? "['b']" : "'b'";
    const { box, mount } = beforeAdoption(`<input ::group="s" value="b" type="${type}" name="g"><input type="${type}" name="g" value="c" ::group="s">`, `let s = $signal(${group});`);
    const fields = [...box.querySelectorAll('input')];
    expect(fields.map(f => f.checked)).toEqual([true, false]);
    expect(box.querySelector('[group]')).toBeNull();
    mount();
    expect(box.querySelector('input')).toBe(fields[0]);
    expect(fields.map(f => f.checked)).toEqual([true, false]);
});

it('adopts textarea interpolation as text without exposing comments', () => {
    const { box, markup, mount } = beforeAdoption('<textarea>{{ s }}</textarea>', "let s = $signal('a & b');");
    expect(markup).toContain('<textarea>a &amp; b</textarea>');
    const area = box.querySelector('textarea')!;
    expect(area.value).toBe('a & b');
    mount();
    expect(box.querySelector('textarea')).toBe(area);
    expect(area.value).toBe('a & b');
});

it('keeps table nodes when HTML parsing adds a tbody', () => {
    const { box, mount } = beforeAdoption('<table><tr><td>{{ s }}</td></tr><tr><td>end</td></tr></table>', "let s = $signal('text');");
    const table = box.querySelector('table')!;
    const row = table.rows[0];
    if (!table.tBodies.length) table.createTBody().append(...table.querySelectorAll('tr'));
    mount();
    expect(box.querySelector('table')).toBe(table);
    expect(table.rows[0]).toBe(row);
    expect(row.textContent).toBe('text');
});

it('connects ::group to the only model after a late upgrade', async () => {
    const tag = 'late-rating-' + ++seq;
    const host = document.createElement(define({ name: 'parent', template: `<${tag} ::group="s"></${tag}><p>{{ s }}</p>`,
        script: "let s = $signal('a');" }, 'parent' + seq, {}));
    page('').appendChild(host);
    const child = host.querySelector(tag) as HTMLElement & { rating: string };
    core.component(tag, { models: { rating: core.model('default') },
        render: ctx => core.html`<button @click=${() => ctx.rating.set('b')}>Set</button>` });
    await settle();
    expect(child.rating).toBe('a');
    child.querySelector('button')!.click();
    expect(host.querySelector('p')!.textContent).toBe('b');
});
