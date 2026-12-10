/**
 * MANIFEST — pdx-pdf-viewer (#1714)
 *
 * Derived from:
 *  - source: packages/ui/src/pdf-viewer/pdx-pdf-viewer.pdx
 *      <pdx-pdf-viewer zoom rotation>  (.engine and .src set in script)
 *        <div data-part="toolbar" role="toolbar">
 *          <button data-part="previous|next"/> <span data-part="pager"><input data-part="pageInput"/> <span data-part="pageCount"/></span>
 *          <button data-part="zoomOutButton"/> <pdx-select data-part="zoom"/> <button data-part="zoomInButton|rotateButton"/>
 *          <span data-part="output"><button data-part="printButton|downloadButton"/></span>
 *        </div>
 *        <div role="search"><input data-part="searchInput"/> …</div>   (while finding)
 *        <div data-part="body">
 *        <div data-part="sidePanel"> <div data-part="thumbnails"><button data-part="thumbnail" data-page="n"/>…</div> | <pdx-tree data-part="outline"/> </div>
 *        <div data-part="pages" role="region" tabindex="0">
 *          <div data-part="page" role="group" aria-label="Page n of N" data-page="n">
 *            <canvas aria-hidden="true"/> <div data-part="text"><span/>…</div>
 *  - CSS: packages/design/src/components/pdf-viewer.css
 *
 * The pages come from an engine. A scenario page has no module to import pdf.js from, and the
 * certification measures the viewer, not an engine: each scenario's setup gives the element a small
 * engine in place that draws three pages (a heading bar and four lines of grey) and gives one run of
 * text where the heading is. pdf.js itself is measured with the viewer in packages/pdf/tests/viewer.spec.ts.
 */
import type { ComponentManifest } from './_types';

const PV = 'section:not([hidden]) [data-test="pv"]';
const PAGE = (n: number) => `${PV} [data-part="page"][data-page="${n}"]`;

/** Give the scenario's element an engine of three 400 × 520 point pages, and wait for page 1 to be drawn. */
const ENGINE = `
    const el = document.querySelector('${PV}');
    const size = { width: 400, height: 520 };
    el.engine = {
        async load() {
            return {
                pageCount: 3,
                async pageSize(n) { if (n < 1 || n > 3) throw new RangeError(String(n)); return size; },
                async render(n, canvas, o) {
                    const turned = (o.rotation || 0) % 180 !== 0;
                    const w = (turned ? size.height : size.width) * o.scale, h = (turned ? size.width : size.height) * o.scale;
                    const r = o.pixelRatio || 1;
                    canvas.width = Math.floor(w * r); canvas.height = Math.floor(h * r);
                    canvas.style.width = w + 'px'; canvas.style.height = h + 'px';
                    const ctx = canvas.getContext('2d');
                    ctx.setTransform(r, 0, 0, r, 0, 0);
                    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, w, h);
                    ctx.translate(w / 2, h / 2); ctx.rotate(((o.rotation || 0) * Math.PI) / 180);
                    ctx.translate(-size.width * o.scale / 2, -size.height * o.scale / 2); ctx.scale(o.scale, o.scale);
                    ctx.fillStyle = '#333'; ctx.fillRect(40, 40, 200, 24);
                    ctx.fillStyle = '#bbb'; for (let i = 0; i < 4; i++) ctx.fillRect(40, 100 + i * 28, 320, 10);
                },
                async textRuns(n) { return [{ text: 'Page ' + n + ' heading', x: 40, y: 40, width: 200, fontSize: 24, angle: 0, endOfLine: true }]; },
                async destroy() {},
            };
        },
    };
    el.src = 'fixture.pdf';
    await new Promise((r) => {
        const drawn = () => { if (el.querySelector('[data-page="1"] canvas') && el.querySelector('[data-page="1"] [data-part="text"] span')) r(); else requestAnimationFrame(drawn); };
        drawn();
    });`;

/** On page 1: a required signature under the heading's lines, a required date beside it, an optional text above. */
const FIELDS = `
        { id: 'sig', page: 1, kind: 'signature', required: true, rect: { x: 40, y: 230, width: 180, height: 48 } },
        { id: 'when', page: 1, kind: 'date', required: true, rect: { x: 240, y: 254, width: 120, height: 24 } },
        { id: 'note', page: 1, kind: 'text', required: false, rect: { x: 40, y: 300, width: 180, height: 24 } },`;

export const pdfViewer: ComponentManifest = {
    name: 'pdf-viewer',
    tag: 'pdx-pdf-viewer',
    tier: '2A',
    status: 'wip',
    imports: ['@pdxui/ui/pdf-viewer'],

    scenarios: [
        {
            id: 'pdf-viewer-default',
            title: 'PDF viewer — fit width',
            html: `
                <div style="padding: 8px; max-width: 760px;">
                    <pdx-pdf-viewer data-test="pv" style="block-size: 460px"></pdx-pdf-viewer>
                </div>`,
            setup: ENGINE,
        },
        {
            id: 'pdf-viewer-rotated',
            title: 'PDF viewer — 75%, turned a quarter',
            html: `
                <div style="padding: 8px; max-width: 760px;">
                    <pdx-pdf-viewer data-test="pv" zoom="0.75" rotation="90" style="block-size: 460px"></pdx-pdf-viewer>
                </div>`,
            setup: ENGINE,
        },
        {
            id: 'pdf-viewer-tools',
            title: 'PDF viewer — the thumbnails beside the pages, a word found',
            html: `
                <div style="padding: 8px; max-width: 760px;">
                    <pdx-pdf-viewer data-test="pv" panel="thumbnails" style="block-size: 460px"></pdx-pdf-viewer>
                </div>`,
            setup: `${ENGINE}
    el.find('heading');
    await new Promise((r) => {
        const marked = () => { if (el.querySelector('mark[data-current]') && el.querySelector('[data-part="thumbnail"][data-page="1"] canvas')) r(); else requestAnimationFrame(marked); };
        marked();
    });`,
        },
        {
            id: 'pdf-viewer-sign',
            title: 'PDF viewer — signing: a signature, a date, an optional text filled in',
            html: `
                <div style="padding: 8px; max-width: 760px;">
                    <pdx-pdf-viewer data-test="pv" mode="sign" zoom="1" style="block-size: 460px"></pdx-pdf-viewer>
                </div>`,
            setup: `${ENGINE}
    el.fields = [${FIELDS}];
    // The text is filled in, not the date: today's date would change the baseline every day.
    await new Promise((r) => {
        const placed = () => {
            const input = el.querySelector('[data-field="note"] input');
            if (input) { input.value = 'Approved'; input.dispatchEvent(new Event('input', { bubbles: true })); r(); } else requestAnimationFrame(placed);
        };
        placed();
    });
    await new Promise((r) => {
        const filled = () => { if (el.querySelector('[data-field="note"][data-filled]')) r(); else requestAnimationFrame(filled); };
        filled();
    });`,
        },
        {
            id: 'pdf-viewer-design',
            title: 'PDF viewer — placing fields: the field bar, a field selected with its handles',
            html: `
                <div style="padding: 8px; max-width: 760px;">
                    <pdx-pdf-viewer data-test="pv" mode="design" zoom="1" style="block-size: 460px"></pdx-pdf-viewer>
                </div>`,
            setup: `${ENGINE}
    el.fields = [${FIELDS}];
    el.selectField('sig');
    await new Promise((r) => {
        const handles = () => { if (el.querySelector('.pdx-transform-handle')) r(); else requestAnimationFrame(handles); };
        handles();
    });`,
        },
    ],

    contracts: {
        scenarios: {
            'pdf-viewer-default': {
                standalone: [
                    { selector: `${PV} [data-part="next"]`, description: 'a toolbar button is a touch target: at least 24px tall', height: { op: '>=', value: 24 } },
                    { selector: `${PV} [data-part="pages"]`, description: 'the pages take the height the toolbar leaves', height: { op: '>=', value: 300 } },
                ],
                composition: [
                    {
                        description: 'fit width: page 1 fills the pages area less its padding, page 2 under it',
                        parent: `${PV} [data-part="pages"]`,
                        children: { first: PAGE(1), second: PAGE(2), canvas: `${PAGE(1)} canvas` },
                        relations: [
                            { description: 'the page inside the area (left)', left: 'first.left', op: '>', right: 'parent.left', tolerance: 0 },
                            { description: 'the page inside the area (right)', left: 'first.right', op: '<', right: 'parent.right', tolerance: 0 },
                            { description: 'page 2 below page 1', left: 'second.top', op: '>', right: 'first.bottom', tolerance: 0 },
                            { description: 'the canvas covers its page', left: 'canvas.width', op: '==', right: 'first.width', tolerance: 1 },
                        ],
                    },
                    {
                        description: 'the text layer\'s run lies over the heading the page draws',
                        parent: PAGE(1),
                        children: { run: `${PAGE(1)} [data-part="text"] span` },
                        relations: [
                            { description: 'the run starts at 40 of 400 points in', left: 'run.left', op: '>', right: 'parent.left', tolerance: 0 },
                            { description: 'the run inside the page', left: 'run.right', op: '<', right: 'parent.right', tolerance: 0 },
                        ],
                    },
                ],
            },
            'pdf-viewer-rotated': {
                composition: [
                    {
                        description: 'a quarter turn: the page is wider than high, and its text reads downwards',
                        parent: PAGE(1),
                        children: { run: `${PAGE(1)} [data-part="text"] span` },
                        relations: [
                            { description: 'the turned page is wider than high', left: 'parent.width', op: '>', right: 'parent.height', tolerance: 0 },
                            { description: 'the run is higher than wide', left: 'run.height', op: '>', right: 'run.width', tolerance: 0 },
                        ],
                    },
                ],
            },
            'pdf-viewer-tools': {
                standalone: [
                    { selector: `${PV} [data-part="searchInput"]`, description: 'the find field is a touch target: at least 24px tall', height: { op: '>=', value: 24 } },
                ],
                composition: [
                    {
                        description: 'the side panel lies beside the pages, its thumbnails inside it',
                        parent: `${PV} [data-part="body"]`,
                        children: { panel: `${PV} [data-part="sidePanel"]`, pages: `${PV} [data-part="pages"]`, thumb: `${PV} [data-part="thumbnail"][data-page="1"]` },
                        relations: [
                            { description: 'the panel ends where the pages begin', left: 'panel.right', op: '<=', right: 'pages.left', tolerance: 1 },
                            { description: 'the panel as tall as the pages', left: 'panel.height', op: '==', right: 'pages.height', tolerance: 1 },
                            { description: 'the thumbnail inside the panel (left)', left: 'thumb.left', op: '>=', right: 'panel.left', tolerance: 0 },
                            { description: 'the thumbnail inside the panel (right)', left: 'thumb.right', op: '<=', right: 'panel.right', tolerance: 0 },
                        ],
                    },
                    {
                        description: 'the match is marked over the run it was found in',
                        parent: `${PAGE(1)} [data-part="text"] span`,
                        children: { mark: `${PAGE(1)} mark[data-current]` },
                        relations: [
                            { description: 'the mark starts inside the run', left: 'mark.left', op: '>', right: 'parent.left', tolerance: 0 },
                            { description: 'the mark ends inside the run', left: 'mark.right', op: '<=', right: 'parent.right', tolerance: 1 },
                        ],
                    },
                ],
            },
            'pdf-viewer-sign': {
                standalone: [
                    { selector: `${PV} [data-part="nextFieldButton"]`, description: 'a field step is a touch target: at least 24px tall', height: { op: '>=', value: 24 } },
                    { selector: `${PV} [data-part="finish"]`, description: 'finish is a touch target: at least 24px tall', height: { op: '>=', value: 24 } },
                ],
                composition: [
                    {
                        description: 'at 100% a field is its points in pixels, where the page puts them',
                        parent: PAGE(1),
                        children: { sig: `${PAGE(1)} [data-field="sig"]`, when: `${PAGE(1)} [data-field="when"]` },
                        relations: [
                            { description: 'the signature 180 points wide', left: 'sig.width', op: '==', right: '180', tolerance: 1 },
                            { description: 'the signature 48 points high', left: 'sig.height', op: '==', right: '48', tolerance: 1 },
                            { description: 'the signature 40 points in', left: 'sig.left', op: '==', right: 'parent.left + 40', tolerance: 1 },
                            { description: 'the signature 230 points down', left: 'sig.top', op: '==', right: 'parent.top + 230', tolerance: 1 },
                            { description: 'the date beside the signature, on the same baseline', left: 'when.bottom', op: '==', right: 'sig.bottom', tolerance: 1 },
                        ],
                    },
                ],
            },
            'pdf-viewer-design': {
                composition: [
                    {
                        description: 'the selected field is framed with its handles, the frame on the field',
                        parent: `${PAGE(1)} [data-field="sig"]`,
                        children: { frame: `${PAGE(1)} .pdx-transform-frame` },
                        relations: [
                            { description: 'the frame starts where the field does (left)', left: 'frame.left', op: '==', right: 'parent.left', tolerance: 1 },
                            { description: 'the frame starts where the field does (top)', left: 'frame.top', op: '==', right: 'parent.top', tolerance: 1 },
                            { description: 'the frame as wide as the field', left: 'frame.width', op: '==', right: 'parent.width', tolerance: 1 },
                        ],
                    },
                ],
            },
        },
    },

    a11y: {
        scenarios: ['pdf-viewer-default', 'pdf-viewer-rotated', 'pdf-viewer-tools', 'pdf-viewer-sign', 'pdf-viewer-design'],
    },

    isolation: {
        scenario: 'pdf-viewer-default',
        targets: [{ selector: `${PV} [data-part="pages"]`, tolerancePx: 10 }],
    },

    // The pages are one tab stop; N and P go to the next and previous page, R turns them.
    keyboard: {
        scenario: 'pdf-viewer-default',
        initialFocus: `${PV} [data-part="pages"]`,
        steps: [
            { key: 'n', expectFocus: `${PV} [data-part="pages"]`, expectEvent: { selector: PV, name: 'page-change' } },
            { key: 'p', expectEvent: { selector: PV, name: 'page-change' } },
            { key: 'r', expectEvent: { selector: PV, name: 'rotation-change' } },
            { key: 'Control+f', expectFocus: `${PV} [data-part="searchInput"]` },
            { key: 'Escape', expectFocus: `${PV} [data-part="pages"]` },
        ],
    },

    visual: {
        scenarios: ['pdf-viewer-default', 'pdf-viewer-rotated', 'pdf-viewer-tools', 'pdf-viewer-sign', 'pdf-viewer-design'],
    },
};

export default pdfViewer;
