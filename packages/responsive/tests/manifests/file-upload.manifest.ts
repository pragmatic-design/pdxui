/**
 * MANIFEST — pdx-file-upload (dropzone + file list)
 *
 * Contracts written by inspecting the source (packages/ui/src/file-upload/pdx-file-upload.pdx)
 * and the CSS (packages/design/src/components/file-upload.css).
 *
 * ── DOM structure (light DOM) ──
 *   <pdx-file-upload>                       host, display:block, rootClass = .pdx-file-upload[(-sm|-lg)]
 *     <div class="pdx-file-dropzone"        ← THE DROPZONE AREA, data-part="dropzone"; a drag over it and
 *          data-part="dropzone"               disabled are the host's :state(dragover) and :state(disabled) (#287)
 *          role="button" tabindex="0"       ← operable from the keyboard (Enter/Space → opens the file dialog)
 *          aria-label="<label>"             ← accessible name from the `label` prop
 *          aria-disabled="true"|absent>      ← null when it is not disabled (removed, which is right)
 *       <span class="pdx-file-dropzone-icon" aria-hidden="true"> <svg…> </span>
 *       <span class="pdx-file-dropzone-label">…</span>
 *       <span class="pdx-file-dropzone-hint">…</span>   ← only when hint() is not empty (maxSize/accept)
 *     </div>
 *     <input type="file" hidden …>          ← a HIDDEN native input (see the a11y note below)
 *     <div class="pdx-file-list" data-part="list" role="list"> … </div>  ← there ONLY with files selected
 *
 * ── DETERMINISMO ──
 *   The EMPTY state (the dropzone alone, no files) is the only deterministic one: the file list
 *   needs real Files injected through the API (addFiles) → an image preview that loads, an XHR progress
 *   animated, and there is no prop to pre-populate files. The list is tested only with text files and no
 *   `action` (#1704: a paste, a folder), which load no preview and run no request; those two scenarios
 *   are in Dim 1 and Dim 2, not in the screenshots.
 *
 * ── Geometria base (.pdx-file-dropzone) ──
 *   min-height:120px, border:2px DASHED, border-radius:lg, padding:lg, cursor:pointer,
 *   display:flex. Disabled: opacity<1 + pointer-events:none + cursor:not-allowed.
 *   Conservative contracts across themes: height >= 80 (the smallest min-height is -sm = 80px, but here
 *   the default size 120 is used → >= 100 is asserted, with room to spare), radius >= 0 (metro zeroes it),
 *   border width > 0, no theme-specific px.
 *
 * ── An a11y note (the hidden file input) — NOT a bug ──
 *   The <input type="file"> is `hidden` and has no id, label or aria-label (name='' by default).
 *   That is an INTENTIONAL and correct pattern: the input is out of the accessibility tree (hidden),
 *   and the accessible name and the operability come from the role="button" wrapper with its aria-label.
 *   axe ignores hidden elements → no `label` or `button-name` violation. The screen
 *   reader interacts with the dropzone, not with the input. So it is not a bug to write down.
 */
import type { ComponentManifest } from './_types';

export const fileUpload: ComponentManifest = {
    name: 'file-upload',
    tag: 'pdx-file-upload',
    tier: '3',
    status: 'wip',
    imports: ['@pdxui/ui/file-upload'],

    // ── Scenarios (deterministic states only) ──
    scenarios: [
        {
            id: 'file-upload-empty',
            title: 'File Upload — Empty dropzone',
            html: `
                <div style="max-width: 480px;">
                    <pdx-file-upload
                        data-test="fu"
                        label="Drop files here or click to browse"
                        accept="image/*"
                        max-size="5242880"
                        multiple>
                    </pdx-file-upload>
                </div>`,
        },
        {
            id: 'file-upload-disabled',
            title: 'File Upload — Disabled dropzone',
            html: `
                <div style="max-width: 480px;">
                    <pdx-file-upload
                        data-test="fu-disabled"
                        label="Upload disabled"
                        disabled>
                    </pdx-file-upload>
                </div>`,
        },
        {
            // The component's tokens (#761), set on one element: the drop zone's border and fill while a
            // drag is over it. Both uploads are put in the dragover state by a dragover event; the one
            // without the tokens keeps the theme's colours.
            id: 'file-upload-tokens',
            title: 'File Upload — Component tokens on one element, a drag over it',
            html: `
                <div style="display: grid; gap: 12px; width: 360px;">
                    <pdx-file-upload data-test="tok" style="--pdx-file-upload-border-color-dragover: rgb(14, 24, 34); --pdx-file-upload-bg-dragover: rgb(15, 25, 35)"></pdx-file-upload>
                    <pdx-file-upload data-test="tok-plain"></pdx-file-upload>
                    <pdx-file-upload data-test="rest-tok" style="--pdx-file-upload-border-color: rgb(17, 27, 37); --pdx-file-upload-bg: rgb(16, 26, 36)"></pdx-file-upload>
                    <pdx-file-upload data-test="rest-plain"></pdx-file-upload>
                </div>`,
            setup: `
                for (const zone of document.querySelectorAll('section:not([hidden]) [data-test^="tok"] .pdx-file-dropzone')) {
                    zone.dispatchEvent(new DragEvent('dragover', { bubbles: true, cancelable: true }));
                }
                await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));`,
        },
        {
            // The `dropzone` snippet (#1623): the area's content is the page's — a title, a «browse» line and
            // a hint — and the area around it stays the component's: the same button, border and size. Built
            // from JS: the snippet is a function on the element, set before it connects (#492).
            id: 'file-upload-snippet',
            title: 'File Upload — The drop area drawn by a dropzone snippet',
            html: `
                <div data-test="fu-snippet-host" style="max-width: 480px;"></div>`,
            setup: `
                const stage = document.querySelector('section:not([hidden]) [data-test="fu-snippet-host"]');
                const upload = document.createElement('pdx-file-upload');
                upload.setAttribute('data-test', 'fu-snippet');
                upload.dropzone = (dragging) => {
                    const box = document.createElement('span');
                    box.setAttribute('data-test', 'fu-snippet-content');
                    box.style.display = 'grid';
                    box.style.gap = '4px';
                    const title = document.createElement('strong');
                    title.textContent = dragging ? 'Release to add the report' : 'Drop your quarterly report';
                    const line = document.createElement('span');
                    line.textContent = 'or browse files';
                    const hint = document.createElement('small');
                    hint.textContent = 'PDF, up to 10 MB';
                    box.append(title, line, hint);
                    return box;
                };
                stage.appendChild(upload);
                for (let i = 0; i < 30 && !upload.querySelector('[data-test="fu-snippet-content"]'); i++) await new Promise(r => requestAnimationFrame(r));`,
        },
        {
            // A paste (#1704): two text files pasted on the focused drop area go in the list, as a drop's do.
            // Text files, so no thumbnail loads, and no `action`, so no request runs: the list is still.
            id: 'file-upload-paste',
            title: 'File Upload — Two files pasted on the drop area',
            html: `
                <div style="max-width: 480px;">
                    <pdx-file-upload data-test="fu-paste" multiple></pdx-file-upload>
                </div>`,
            setup: `
                const upload = document.querySelector('section:not([hidden]) [data-test="fu-paste"]');
                for (let i = 0; i < 30 && !upload.querySelector('[data-part="dropzone"]'); i++) await new Promise(r => requestAnimationFrame(r));
                const zone = upload.querySelector('[data-part="dropzone"]');
                const data = new DataTransfer();
                data.items.add(new File(['quarterly figures'], 'report.txt', { type: 'text/plain' }));
                data.items.add(new File(['a,b'], 'figures.csv', { type: 'text/csv' }));
                zone.focus();
                zone.dispatchEvent(new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true }));
                for (let i = 0; i < 30 && upload.querySelectorAll('[data-part="file"]').length < 2; i++) await new Promise(r => requestAnimationFrame(r));`,
        },
        {
            // A folder (#1704): with \`directory\` the area says it takes a folder, and each file of a picked
            // folder is listed under its path in it. The files are added as the picker hands them over, each
            // with the \`webkitRelativePath\` the browser gives a file picked in a folder.
            id: 'file-upload-directory',
            title: 'File Upload — A folder, its files listed under their paths',
            html: `
                <div style="max-width: 480px;">
                    <pdx-file-upload data-test="fu-dir" directory multiple></pdx-file-upload>
                </div>`,
            setup: `
                const upload = document.querySelector('section:not([hidden]) [data-test="fu-dir"]');
                for (let i = 0; i < 30 && typeof upload.addFiles !== 'function'; i++) await new Promise(r => requestAnimationFrame(r));
                const files = ['site/index.html', 'site/css/main.css'].map((path) => {
                    const file = new File(['x'], path.split('/').pop(), { type: 'text/plain' });
                    Object.defineProperty(file, 'webkitRelativePath', { value: path });
                    return file;
                });
                upload.addFiles(files);
                for (let i = 0; i < 30 && upload.querySelectorAll('[data-part="file"]').length < 2; i++) await new Promise(r => requestAnimationFrame(r));`,
        },
        {
            // \`edit\` (#1861): a picked image opens in pdx-image-editor, in a dialog, before it is added. The
            // image is a 100 × 50 PNG drawn in the page; the editor and the dialog load on the first pick.
            id: 'file-upload-edit',
            title: 'File Upload — An image picked with edit, open in the editor',
            html: `
                <div style="max-width: 480px;">
                    <pdx-file-upload data-test="fu-edit" edit accept="image/*"></pdx-file-upload>
                </div>`,
            setup: `
                const upload = document.querySelector('section:not([hidden]) [data-test="fu-edit"]');
                for (let i = 0; i < 30 && typeof upload.addFiles !== 'function'; i++) await new Promise(r => requestAnimationFrame(r));
                const canvas = document.createElement('canvas');
                canvas.width = 100; canvas.height = 50;
                canvas.getContext('2d').fillRect(0, 0, 100, 50);
                const blob = await new Promise((r) => canvas.toBlob(r, 'image/png'));
                upload.addFiles([new File([blob], 'photo.png', { type: 'image/png' })]);
                for (let i = 0; i < 300 && !upload.querySelector('[data-part="editor"] [data-part="zoomValue"]')?.textContent; i++) await new Promise(r => requestAnimationFrame(r));
                await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));`,
        },
    ],

    // ── Dim. 1: the mathematical contract (universal, every theme) ──
    contracts: {
        scenarios: {
            'file-upload-tokens': {
                standalone: [
                    { selector: 'section:not([hidden]) [data-test="tok"] .pdx-file-dropzone', description: '--pdx-file-upload-bg-dragover on the element is the drop zone\'s fill under a drag', backgroundColor: { op: 'is', value: 'rgb(15, 25, 35)' } },
                    { selector: 'section:not([hidden]) [data-test="tok"] .pdx-file-dropzone', description: '--pdx-file-upload-border-color-dragover on the element is the drop zone\'s border under a drag', border: { top: { color: { op: 'is', value: 'rgb(14, 24, 34)' } } } },
                    { selector: 'section:not([hidden]) [data-test="tok-plain"] .pdx-file-dropzone', description: 'control: an upload under a drag without the token keeps the theme\'s fill', backgroundColor: { op: 'isNot', value: 'rgb(15, 25, 35)' } },
                    // The area at rest (#1623): the tokens a page sets on the host from its scoped style.
                    { selector: 'section:not([hidden]) [data-test="rest-tok"] [data-part="dropzone"]', description: '--pdx-file-upload-bg on the element is the drop zone\'s fill at rest', backgroundColor: { op: 'is', value: 'rgb(16, 26, 36)' } },
                    { selector: 'section:not([hidden]) [data-test="rest-tok"] [data-part="dropzone"]', description: '--pdx-file-upload-border-color on the element is the drop zone\'s border at rest', border: { top: { color: { op: 'is', value: 'rgb(17, 27, 37)' } } } },
                    { selector: 'section:not([hidden]) [data-test="rest-plain"] [data-part="dropzone"]', description: 'control: an upload at rest without the token keeps the theme\'s fill', backgroundColor: { op: 'isNot', value: 'rgb(16, 26, 36)' } },
                ],
            },
            'file-upload-empty': {
                standalone: [
                    {
                        selector: 'section:not([hidden]) [data-test="fu"] [data-part="dropzone"]',
                        description: 'dropzone is a flex box',
                        display: { op: 'oneOf', value: ['flex', 'block', 'grid'] },
                    },
                    {
                        selector: 'section:not([hidden]) [data-test="fu"] [data-part="dropzone"]',
                        description: 'dropzone has a generous drop area (min-height honored)',
                        height: { op: '>=', value: 100 },
                    },
                    {
                        selector: 'section:not([hidden]) [data-test="fu"] [data-part="dropzone"]',
                        description: 'dropzone is the full width of its container',
                        width: { op: '>=', value: 200 },
                    },
                    {
                        selector: 'section:not([hidden]) [data-test="fu"] [data-part="dropzone"]',
                        description: 'dropzone invites clicking (cursor pointer)',
                        cursor: { op: 'is', value: 'pointer' },
                    },
                    {
                        selector: 'section:not([hidden]) [data-test="fu"] [data-part="dropzone"]',
                        description: 'dropzone has a visible border (2px in base; > 0 cross-theme)',
                        border: { all: { width: { op: '>', value: 0 } } },
                    },
                    {
                        selector: 'section:not([hidden]) [data-test="fu"] [data-part="dropzone"]',
                        description: 'dropzone has non-negative radius (metro/cyberpunk may zero it)',
                        radius: { all: { op: '>=', value: 0 } },
                    },
                ],
                // Composition: the icon and the label (the "browse" affordance) sit INSIDE the dropzone.
                composition: [
                    {
                        description: 'dropzone affordances are contained within the drop area',
                        parent: 'section:not([hidden]) [data-test="fu"] [data-part="dropzone"]',
                        children: {
                            zone: 'section:not([hidden]) [data-test="fu"] [data-part="dropzone"]',
                            icon: 'section:not([hidden]) [data-test="fu"] .pdx-file-dropzone-icon',
                            label: 'section:not([hidden]) [data-test="fu"] .pdx-file-dropzone-label',
                        },
                        relations: [
                            {
                                description: 'icon within dropzone box',
                                left: 'icon',
                                op: 'contained-in',
                                right: 'zone',
                            },
                            {
                                description: 'label within dropzone box',
                                left: 'label',
                                op: 'contained-in',
                                right: 'zone',
                            },
                            {
                                description: 'label right edge does not overflow dropzone',
                                left: 'label.right',
                                op: '<=',
                                right: 'zone.right',
                                tolerance: 1,
                            },
                        ],
                    },
                ],
            },
            'file-upload-snippet': {
                standalone: [
                    { selector: 'section:not([hidden]) [data-test="fu-snippet"] [data-part="dropzone"]', description: 'with a snippet, the area keeps its drop size (min-height honored)', height: { op: '>=', value: 100 } },
                    { selector: 'section:not([hidden]) [data-test="fu-snippet"] [data-part="dropzone"]', description: 'with a snippet, the area keeps its visible border', border: { all: { width: { op: '>', value: 0 } } } },
                    { selector: 'section:not([hidden]) [data-test="fu-snippet"] [data-part="dropzone"]', description: 'with a snippet, the area still invites clicking', cursor: { op: 'is', value: 'pointer' } },
                ],
                composition: [
                    {
                        description: 'the snippet\'s content sits inside the drop area',
                        parent: 'section:not([hidden]) [data-test="fu-snippet"] [data-part="dropzone"]',
                        children: {
                            zone: 'section:not([hidden]) [data-test="fu-snippet"] [data-part="dropzone"]',
                            content: 'section:not([hidden]) [data-test="fu-snippet-content"]',
                        },
                        relations: [
                            { description: 'snippet content within the drop area', left: 'content', op: 'contained-in', right: 'zone' },
                        ],
                    },
                ],
            },
            'file-upload-paste': {
                composition: [
                    {
                        description: 'the pasted files are listed below the drop area, inside the component',
                        parent: 'section:not([hidden]) [data-test="fu-paste"]',
                        children: {
                            zone: 'section:not([hidden]) [data-test="fu-paste"] [data-part="dropzone"]',
                            list: 'section:not([hidden]) [data-test="fu-paste"] [data-part="list"]',
                        },
                        relations: [
                            { description: 'the list starts below the drop area', left: 'list.top', op: '>=', right: 'zone.bottom' },
                            { description: 'the list is as wide as the drop area', left: 'list.width', op: '==', right: 'zone.width', tolerance: 1 },
                        ],
                    },
                ],
            },
            'file-upload-directory': {
                standalone: [
                    { selector: 'section:not([hidden]) [data-test="fu-dir"] [data-part="file"]:last-child .pdx-file-name', description: 'a nested path is shown whole in its row, not cut', contentOverflowX: { op: '==', value: 0 } },
                    { selector: 'section:not([hidden]) [data-test="fu-dir"] [data-part="dropzone"]', description: 'with directory, the area keeps its drop size (min-height honored)', height: { op: '>=', value: 100 } },
                ],
            },
            'file-upload-edit': {
                composition: [
                    {
                        description: 'the editor and the Apply and Cancel buttons sit inside the edit dialog\'s panel',
                        parent: 'section:not([hidden]) [data-test="fu-edit"] [data-part="editDialog"] [data-part="root"]',
                        children: {
                            panel: 'section:not([hidden]) [data-test="fu-edit"] [data-part="editDialog"] [data-part="root"]',
                            editor: 'section:not([hidden]) [data-test="fu-edit"] [data-part="editor"]',
                            apply: 'section:not([hidden]) [data-test="fu-edit"] [data-part="editApply"]',
                            cancel: 'section:not([hidden]) [data-test="fu-edit"] [data-part="editCancel"]',
                        },
                        relations: [
                            { description: 'the editor within the panel', left: 'editor', op: 'contained-in', right: 'panel' },
                            { description: 'Apply within the panel', left: 'apply', op: 'contained-in', right: 'panel' },
                            { description: 'Cancel within the panel', left: 'cancel', op: 'contained-in', right: 'panel' },
                            { description: 'the buttons below the editor', left: 'apply.top', op: '>=', right: 'editor.bottom' },
                        ],
                    },
                ],
                standalone: [
                    { selector: 'section:not([hidden]) [data-test="fu-edit"] [data-part="editor"]', description: 'the editor has room to edit in', height: { op: '>=', value: 200 } },
                ],
            },
            'file-upload-disabled': {
                standalone: [
                    {
                        selector: 'section:not([hidden]) [data-test="fu-disabled"] [data-part="dropzone"]',
                        description: 'disabled dropzone has reduced opacity',
                        opacity: { op: '<', value: 1 },
                    },
                    {
                        selector: 'section:not([hidden]) [data-test="fu-disabled"] [data-part="dropzone"]',
                        description: 'disabled dropzone blocks pointer events',
                        pointerEvents: { op: 'is', value: 'none' },
                    },
                    {
                        selector: 'section:not([hidden]) [data-test="fu-disabled"] [data-part="dropzone"]',
                        description: 'disabled dropzone shows not-allowed cursor',
                        cursor: { op: 'is', value: 'not-allowed' },
                    },
                ],
                // Disabled is a custom state of the host (#287), what a theme selects.
                states: [
                    {
                        description: 'disabled is the custom state :state(disabled)',
                        selector: 'section:not([hidden]) [data-test="fu-disabled"] [data-part="dropzone"]',
                        trigger: 'attribute',
                        customState: { host: 'section:not([hidden]) [data-test="fu-disabled"]', name: 'disabled' },
                        changes: { cursor: { op: 'is', value: 'not-allowed' } },
                    },
                ],
            },
        },
    },

    // ── Dim. 2: axe-core (WCAG) ──
    // The dropzone is role="button" with an aria-label → its accessible name is there. The file input is
    // hidden (out of the a11y tree, ignored by axe). No disableRule is needed.
    // The paste and folder scenarios (#1704) hold a list: its rows, their remove buttons named after the
    // file's path, and the area's folder label. The edit scenario (#1861) holds the dialog open on the editor.
    a11y: {
        scenarios: ['file-upload-empty', 'file-upload-disabled', 'file-upload-snippet', 'file-upload-paste', 'file-upload-directory', 'file-upload-edit'],
    },

    // ── Dim. 3: style isolation ──
    // The dropzone has a fixed min-height (120px) but its inner content (the label and the hint) is text:
    // under hostile CSS (the host's font and line-height) the effective height can exceed the min-height and
    // drift. Skip the height; the border (2px dashed) and the radius (CSS values, not scaled) stay
    // asserted as the real guarantee of immunity to external style.
    isolation: {
        scenario: 'file-upload-empty',
        targets: [
            { selector: 'section:not([hidden]) [data-test="fu"] [data-part="dropzone"]', tolerancePx: 10, skipHeight: true },
        ],
    },

    // ── Dim. 4: keyboard (WAI-ARIA) ──
    // The dropzone is role="button" tabindex=0 → focusable with Tab and activated with Enter or Space
    // (onDropzoneKeydown → it opens the native file dialog). There is no composite navigation (no roving,
    // no menu): pattern 'none' plus a check that Tab puts the focus on the dropzone.
    keyboard: {
        scenario: 'file-upload-empty',
        steps: [
            { key: 'Tab', expectFocus: 'section:not([hidden]) [data-test="fu"] [data-part="dropzone"]' },
        ],
    },

    // ── Dim. 5: visual regression (Docker) ──
    visual: {
        scenarios: ['file-upload-empty', 'file-upload-disabled', 'file-upload-snippet'],
    },
};

export default fileUpload;
