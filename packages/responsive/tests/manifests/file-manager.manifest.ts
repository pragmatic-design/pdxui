/**
 * MANIFEST — pdx-file-manager (#1710)
 *
 * Derived from:
 *  - source: packages/ui/src/file-manager/pdx-file-manager.pdx
 *      <pdx-file-manager view>  (.provider set in script)
 *        <div data-part="toolbar" role="toolbar">
 *          <button data-part="newFolder|upload|rename|delete"/> <div data-part="views"><button data-part="viewIcons|viewDetails"/></div>
 *          <input data-part="search" type="search"/>
 *        </div>
 *        <pdx-breadcrumb data-part="breadcrumb"/>
 *        <div data-part="columns"/>                                ← details only
 *        <div data-part="files" role="listbox" data-view>
 *          <div data-part="entry" role="option" aria-selected>
 *            <pdx-icon data-part="entryIcon"/> <span data-part="entryName"/> <span data-part="entrySize"/> <span data-part="entryModified"/>
 *        <pdx-file-manager-preview data-part="preview" role="region"/>  ← show-preview: previewImage|previewIcon, previewName, previewDetails
 *        <pdx-alert-dialog data-part="confirm"/>
 *  - CSS: packages/design/src/components/file-manager.css
 *
 * The files come from a provider. A scenario page has no module to import one from, so each
 * scenario's setup gives the element a small one in place, with fixed dates: two folders, three files.
 */
import type { ComponentManifest } from './_types';

const FM = 'section:not([hidden]) [data-test="fm"]';
const FILES = `${FM} [data-part="files"]`;
const ENTRY = (n: number) => `${FM} [data-part="entry"]:nth-of-type(${n})`;

/** Give the scenario's element a read-only provider of a folder with two folders and three files. */
const PROVIDER = `
    const entry = (name, kind, size, mime) => ({ path: '/' + name, name, kind, size, mime, modified: '2026-11-02T09:30:00Z' });
    const entries = [
        entry('Contracts', 'folder'), entry('Invoices', 'folder'),
        entry('budget.xlsx', 'file', 48213, 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'),
        entry('logo.png', 'file', 18044, 'image/png'), entry('report.pdf', 'file', 912384, 'application/pdf'),
    ];
    const el = document.querySelector('${FM}');
    el.provider = {
        async list() { return { entries: entries.map((e) => ({ ...e })) }; },
        async stat(path) { return path === '/' ? { path: '/', name: '', kind: 'folder' } : entries.find((e) => e.path === path); },
        async createFolder() { throw new Error('read-only'); },
        async rename() { throw new Error('read-only'); },
        async move() { throw new Error('read-only'); },
        async remove() { throw new Error('read-only'); },
        async upload() { throw new Error('read-only'); },
        async download() { return new Blob(); },
    };
    await new Promise((r) => setTimeout(r, 0));
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));`;

/** The same provider, whose logo.png is a picture, with logo.png selected and its preview drawn. */
const PREVIEWED = `${PROVIDER}
    el.provider = { ...el.provider, async download() { return new Blob(['<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 80"><rect width="120" height="80" rx="12" fill="#2051d8"/><circle cx="60" cy="40" r="22" fill="#f5c542"/></svg>'], { type: 'image/svg+xml' }); } };
    el.selected = ['/logo.png'];
    await new Promise((r) => {
        const drawn = () => { const img = el.querySelector('[data-part="previewImage"]'); if (img && img.complete && img.naturalWidth > 0) r(); else requestAnimationFrame(drawn); };
        drawn();
    });`;
const PANE = `${FM} [data-part="preview"]`;

export const fileManager: ComponentManifest = {
    name: 'file-manager',
    tag: 'pdx-file-manager',
    tier: '2A',
    status: 'wip',
    imports: ['@pdxui/ui/file-manager'],

    scenarios: [
        {
            id: 'file-manager-details',
            title: 'File manager — details',
            html: `
                <div style="padding: 8px; max-width: 760px;">
                    <pdx-file-manager data-test="fm"></pdx-file-manager>
                </div>`,
            setup: PROVIDER,
        },
        {
            id: 'file-manager-icons',
            title: 'File manager — icons',
            html: `
                <div style="padding: 8px; max-width: 760px;">
                    <pdx-file-manager data-test="fm" view="icons"></pdx-file-manager>
                </div>`,
            setup: PROVIDER,
        },
        {
            id: 'file-manager-preview',
            title: 'File manager — preview pane',
            html: `
                <div style="padding: 8px; max-width: 1000px;">
                    <pdx-file-manager data-test="fm" show-preview></pdx-file-manager>
                </div>`,
            setup: PREVIEWED,
        },
        {
            id: 'file-manager-preview-narrow',
            title: 'File manager — preview pane, narrow',
            html: `
                <div style="padding: 8px; max-width: 760px;">
                    <pdx-file-manager data-test="fm" show-preview></pdx-file-manager>
                </div>`,
            setup: PREVIEWED,
        },
    ],

    contracts: {
        scenarios: {
            'file-manager-details': {
                standalone: [
                    { selector: `${FM} [data-part="newFolder"]`, description: 'a toolbar button is a touch target: at least 24px tall', height: { op: '>=', value: 24 } },
                    { selector: ENTRY(1), description: 'a row is a touch target: at least 24px tall', height: { op: '>=', value: 24 } },
                ],
                composition: [
                    {
                        description: 'a row reads name, size, date from the start, inside the list',
                        parent: FILES,
                        children: {
                            name: `${ENTRY(3)} [data-part="entryName"]`,
                            size: `${ENTRY(3)} [data-part="entrySize"]`,
                            modified: `${ENTRY(3)} [data-part="entryModified"]`,
                            row: ENTRY(3),
                        },
                        relations: [
                            { description: 'the name before the size', left: 'name.right', op: '<=', right: 'size.left', tolerance: 1 },
                            { description: 'the size before the date', left: 'size.right', op: '<=', right: 'modified.left', tolerance: 1 },
                            { description: 'the row inside the list (left)', left: 'row.left', op: '>=', right: 'parent.left', tolerance: 1 },
                            { description: 'the row inside the list (right)', left: 'row.right', op: '<=', right: 'parent.right', tolerance: 1 },
                        ],
                    },
                    {
                        description: 'the rows stack one under the other, the folders first',
                        parent: FILES,
                        children: { first: ENTRY(1), second: ENTRY(2) },
                        relations: [
                            { description: 'the second row below the first', left: 'second.top', op: '>=', right: 'first.bottom', tolerance: 1 },
                            { description: 'rows as wide as each other', left: 'second.width', op: '==', right: 'first.width', tolerance: 1 },
                        ],
                    },
                ],
            },
            'file-manager-icons': {
                composition: [
                    {
                        description: 'the tiles sit side by side, the icon above the name',
                        parent: FILES,
                        children: {
                            first: ENTRY(1),
                            second: ENTRY(2),
                            icon: `${ENTRY(1)} [data-part="entryIcon"]`,
                            name: `${ENTRY(1)} [data-part="entryName"]`,
                        },
                        relations: [
                            { description: 'the second tile to the end of the first', left: 'second.left', op: '>=', right: 'first.right', tolerance: 1 },
                            { description: 'on the same line', left: 'second.top', op: '==', right: 'first.top', tolerance: 1 },
                            { description: 'the icon above the name', left: 'icon.bottom', op: '<=', right: 'name.top', tolerance: 1 },
                        ],
                    },
                ],
            },
            'file-manager-preview': {
                standalone: [
                    { selector: `${PANE} [data-part="previewImage"]`, description: 'the picture is drawn, not an empty box', height: { op: '>=', value: 40 } },
                ],
                composition: [
                    {
                        description: 'where the file manager is wide, the pane is a column after the files, the picture above the name',
                        parent: `${FM} [data-part="body"]`,
                        children: {
                            main: `${FM} [data-part="main"]`,
                            pane: PANE,
                            image: `${PANE} [data-part="previewImage"]`,
                            name: `${PANE} [data-part="previewName"]`,
                        },
                        relations: [
                            { description: 'the pane after the files', left: 'pane.left', op: '>=', right: 'main.right', tolerance: 1 },
                            { description: 'the pane level with the files', left: 'pane.top', op: '==', right: 'main.top', tolerance: 1 },
                            { description: 'the pane inside the file manager', left: 'pane.right', op: '<=', right: 'parent.right', tolerance: 1 },
                            { description: 'the picture above the name', left: 'image.bottom', op: '<=', right: 'name.top', tolerance: 1 },
                        ],
                    },
                ],
            },
            'file-manager-preview-narrow': {
                standalone: [
                    { selector: `${PANE} [data-part="previewImage"]`, description: 'the picture is drawn, not an empty box', height: { op: '>=', value: 40 } },
                ],
                composition: [
                    {
                        description: 'where the file manager is narrow, the pane is under the files, the picture beside the name',
                        parent: `${FM} [data-part="body"]`,
                        children: {
                            main: `${FM} [data-part="main"]`,
                            pane: PANE,
                            image: `${PANE} [data-part="previewImage"]`,
                            name: `${PANE} [data-part="previewName"]`,
                        },
                        relations: [
                            { description: 'the pane under the files', left: 'pane.top', op: '>=', right: 'main.bottom', tolerance: 1 },
                            { description: 'the pane as wide as the file manager', left: 'pane.width', op: '==', right: 'parent.width', tolerance: 1 },
                            { description: 'the picture before the name', left: 'image.right', op: '<=', right: 'name.left', tolerance: 1 },
                        ],
                    },
                ],
            },
        },
    },

    a11y: {
        scenarios: ['file-manager-details', 'file-manager-icons', 'file-manager-preview', 'file-manager-preview-narrow'],
    },

    isolation: {
        scenario: 'file-manager-details',
        targets: [{ selector: FILES, tolerancePx: 10 }],
    },

    // The list is one tab stop; the arrows move through the entries and the selection follows,
    // Home and End go to the ends.
    keyboard: {
        scenario: 'file-manager-details',
        initialFocus: ENTRY(1),
        steps: [
            { key: 'ArrowDown', expectFocus: ENTRY(2), expectAttr: { selector: ENTRY(2), name: 'aria-selected', value: 'true' } },
            { key: 'End', expectFocus: ENTRY(5) },
            { key: 'Home', expectFocus: ENTRY(1), expectAttr: { selector: ENTRY(1), name: 'aria-selected', value: 'true' } },
        ],
    },

    visual: {
        scenarios: ['file-manager-details', 'file-manager-icons', 'file-manager-preview', 'file-manager-preview-narrow'],
    },
};

export default fileManager;
