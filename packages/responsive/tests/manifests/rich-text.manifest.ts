/**
 * MANIFEST — pdx-rich-text
 *
 * The component: a zero-dependency WYSIWYG editor (a doc model → a DOM projection).
 *
 * ── DOM STRUCTURE (built IMPERATIVELY in an rAF, NOT in the render) ──
 *
 *   The custom element's render() is only `<slot></slot>`. The real structure is created inside
 *   ctx.track()→requestAnimationFrame (pdx-rich-text.ts:62-166): which is why the scenarios
 *   measure AFTER the mount (the runner waits for networkidle plus a timeout, as for card and toolbar).
 *
 *   HOST <pdx-rich-text>                       → the class .pdx-rich-text, added in an rAF (ts:79)
 *     │  CSS: display:flex; flex-direction:column; border; radius-md (rich-text.css:3-10)
 *     │  → the toolbar (when it is on top) sits ABOVE the editable area (a column).
 *     │
 *     ├─ <div.pdx-rt-toolbar role="toolbar" aria-label="Text formatting">   (toolbar.ts:110-113)
 *     │     · created ONLY when toolbarMode==='top' && toolbar!=='false' (ts:92-95). 'standard' by default.
 *     │     · CSS: display:flex; align-items:center; min-height:36px; border-bottom (rich-text.css:19-28)
 *     │     ├─ <div.pdx-rt-toolbar-group>          (toolbar.ts:122-123)  display:flex (css:30-34)
 *     │     │    └─ <button.pdx-rt-toolbar-btn      (toolbar.ts:135-137)  28x28 (css:43-48)
 *     │     │          type=button
 *     │     │          title / aria-label = rich-text.<name> string + shortcut, e.g. "Bold (Ctrl+B)"
 *     │     │          tabindex: 0 on the first button, -1 on the others (roving)
 *     │     │          aria-pressed="false"  ⚠ set ONLY by updateToolbarState (toolbar.ts:173),
 *     │     │                                   which runs on the doc's onUpdate, NOT on the initial render
 *     │     │                                   → at mount the buttons do NOT have aria-pressed yet.
 *     │     │       > <pdx-icon name="bold" size="16">  (icon-only: no text → the label comes from aria-label)
 *     │     ├─ <div.pdx-rt-toolbar-sep>             (a separator between groups, toolbar.ts:117-119)
 *     │     └─ … other groups and buttons (the 'standard' preset: bold italic underline | heading list | …)
 *     │
 *     └─ <div.pdx-rt-wrapper>                       (ts:82-83)  min-height:120px (css:80-84)
 *           └─ <div.pdx-rt-editor>                  (view.ts:57-58, = config.element = wrapper? NO:
 *                                                     EditorView creates its own .pdx-rt-content inside
 *                                                     `element`=wrapper; this.dom===wrapper gets
 *                                                     .pdx-rt-editor, view.ts:57-59)
 *                 └─ <div.pdx-rt-content            (view.ts:61-76)
 *                       contenteditable="true"
 *                       role="textbox"
 *                       aria-multiline="true"
 *                       spellcheck="true">
 *                       padding md/lg; min-height:100% (css:86-97)
 *                       the content = the doc's projection (<p>Hello world</p>, say)
 *
 *   A note on .pdx-rt-editor vs the wrapper: EditorView receives `element: wrapper` (ts:100-101) and calls
 *   `this.dom = config.element`, then `this.dom.classList.add('pdx-rt-editor')` (view.ts:57-59).
 *   So the SAME div carries both classes: `.pdx-rt-wrapper.pdx-rt-editor`. The
 *   `.pdx-rt-content` is its only child. The selectors below use `.pdx-rt-content`
 *   (the real textbox) and `.pdx-rt-toolbar` (the real toolbar), both names VERIFIED in the source.
 *
 * ── DETERMINISM (a critical rule) ──
 *
 *   1. A FIXED `value`: a doc JSON with a single "Hello world" paragraph is passed.
 *      The `value` model is declared `{ type: Object }` and parseValue accepts a JSONNode.
 *      The doc model's shape: { type:'doc', content:[{type:'paragraph', content:[{type:'text', text:…}]}] }.
 *      It is passed as a JSON-string ATTRIBUTE: the runtime's setProp parses it → an object.
 *      Stable content = no random layout reflow.
 *   2. THE BLINKING CARET: the .pdx-rt-content area is contenteditable → the cursor blinks and,
 *      on focus or selection, the browser draws the caret. In the visual dimension it is MASKED entirely
 *      (`mask: ['…pdx-rt-content']`), to avoid a non-deterministic diff.
 *   3. NO autofocus (false by default, ts:25) → the editor does not steal the focus on load: the initial
 *      state is stable and repeatable.
 *   4. toolbarMode defaults to 'top' and toolbar to 'standard' → the toolbar IS there without
 *      passing props; the 'minimal' preset (bold italic code) is used, to cut the number
 *      of buttons and external icons (pdx-icon) and keep the scenario lean and stable.
 *
 * ── CONTRACTS: universal on all 13 themes (NO theme-specific px) ──
 *   - the container is display flex (a column): a CSS invariant, not theme-specific.
 *   - the toolbar is there with role=toolbar and a noticeable height (min-height:36px → >=20, conservative).
 *   - area editabile dimensionata (wrapper min-height:120px → height >=80 conservativo cross-font).
 *   - composition: the toolbar ABOVE the area (toolbar.bottom <= content.top), the buttons aligned on one
 *     row in the toolbar (the same top), the area contained in the host.
 *
 * ── A REAL BUG (NOT fixed, written down) ──
 *   The contenteditable area has role="textbox" (view.ts:64) but NO accessible name:
 *   neither aria-label nor aria-labelledby is ever set. The `placeholder` prop produces only
 *   a data-placeholder for a CSS pseudo-element (ts:138, css:102-108) → that is NOT an accessible
 *   name. axe-core flags it with the "aria-input-field-name" rule (WCAG 4.1.2).
 *   So the a11y block below does NOT list the scenario among those axe scans as "expected
 *   clean"; it is included anyway BUT with a documented disableRules, so the system catches the
 *   regression the day the fix lands (see the a11y note). The proposed fix is in the report.
 */
import type { ComponentManifest } from './_types';

// A deterministic JSON doc model: a single "Hello world" paragraph.
// Passed as a JSON-string attribute (the `value` prop is type:Object → the runtime parses it).
const VALUE = JSON.stringify({
    type: 'doc',
    content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Hello world' }] }],
}).replace(/"/g, '&quot;');

// A mention and a mail-merge variable (#1699), chips in the text, and a sentence that ends in a space:
// the scenario types `@ma` there.
const MENTIONS = JSON.stringify({
    type: 'doc',
    content: [{ type: 'paragraph', content: [
        { type: 'text', text: 'Ask ' },
        { type: 'mention', attrs: { id: 'u3', label: 'Luca Verdi', trigger: '@' } },
        { type: 'text', text: ' about ' },
        { type: 'variable', attrs: { key: 'order.total' } },
        { type: 'text', text: ' and ' },
    ] }],
}).replace(/"/g, '&quot;');

// A YouTube and a Vimeo video (#1872) between two paragraphs.
const VIDEOS = JSON.stringify({
    type: 'doc',
    content: [
        { type: 'paragraph', content: [{ type: 'text', text: 'Watch both.' }] },
        { type: 'embed', attrs: { provider: 'youtube', id: 'aqz-KE-bpKQ' } },
        { type: 'embed', attrs: { provider: 'vimeo', id: '1084537' } },
        { type: 'paragraph', content: [{ type: 'text', text: 'Then answer.' }] },
    ],
}).replace(/"/g, '&quot;');

// The people the mention scenarios suggest: `@ma` finds the first two.
const PEOPLE = `[{ id: 'u1', label: 'Mara Rossi' }, { id: 'u2', label: 'Marco Bianchi' }, { id: 'u3', label: 'Luca Verdi' }]`;

// A document longer than the 160px the fullscreen scenario allows (#1868): twelve numbered paragraphs.
const LONG = JSON.stringify({
    type: 'doc',
    content: Array.from({ length: 12 }, (_, i) => ({
        type: 'paragraph', content: [{ type: 'text', text: `Paragraph ${i + 1} of a document longer than the editor is tall.` }],
    })),
}).replace(/"/g, '&quot;');

// A document taller than the page scrolls by in the sticky scenario (#1869): forty-eight paragraphs.
const TALL = JSON.stringify({
    type: 'doc',
    content: Array.from({ length: 48 }, (_, i) => ({
        type: 'paragraph', content: [{ type: 'text', text: `Paragraph ${i + 1} of a document the page scrolls through.` }],
    })),
}).replace(/"/g, '&quot;');

const MORE_MENU = '.pdx-rt-menu[role="menu"]';

// A highlighted word (#1521): a <mark> took a fixed yellow and the page's text, 1.14:1 in dark.
// A code block with a language, so its tokens are highlighted: every token type of the tokenizer
// appears once, for the rendered-text check in both schemes (#1915).
const CODE = JSON.stringify({
    type: 'doc',
    content: [{ type: 'codeBlock', attrs: { language: 'typescript' }, content: [
        { type: 'text', text: '// Totals the cart\nexport function total(items: Array<number>): number {\n  const tax = 0.2;\n  return items.reduce((a, b) => a + b, 0) * (1 + tax) + "€".length;\n}' },
    ] }],
}).replace(/"/g, '&quot;');

const HIGHLIGHTED = JSON.stringify({
    type: 'doc',
    content: [{ type: 'paragraph', content: [
        { type: 'text', text: 'Read the ' },
        { type: 'text', text: 'highlighted', marks: [{ type: 'highlight' }] },
        { type: 'text', text: ' word.' },
    ] }],
}).replace(/"/g, '&quot;');

// A paragraph, then one indented two steps (#1855): the second starts two of the theme's xl spaces in.
const INDENTED = JSON.stringify({
    type: 'doc',
    content: [
        { type: 'paragraph', content: [{ type: 'text', text: 'Plain' }] },
        { type: 'paragraph', attrs: { indent: 2 }, content: [{ type: 'text', text: 'Indented' }] },
    ],
}).replace(/"/g, '&quot;');

// A list in every style (#1856), in this order: bullets as disc (no style), circle, square, then a bullet
// list whose nested list is square where rich-text.css draws a nested list's circle; numbers as decimal
// (no style), lower-alpha, and upper-roman from III.
const listOf = (type: string, attrs: Record<string, unknown>, text: string, nested?: object): object => ({
    type, attrs, content: [{ type: 'listItem', content: [{ type: 'paragraph', content: [{ type: 'text', text }] }, ...(nested ? [nested] : [])] }],
});
const LIST_STYLES = JSON.stringify({
    type: 'doc',
    content: [
        listOf('bulletList', {}, 'Disc'),
        listOf('bulletList', { listStyle: 'circle' }, 'Circle'),
        listOf('bulletList', { listStyle: 'square' }, 'Square'),
        listOf('bulletList', {}, 'Outer', listOf('bulletList', { listStyle: 'square' }, 'Nested square')),
        listOf('orderedList', { start: 1 }, 'Decimal'),
        listOf('orderedList', { start: 1, listStyle: 'lower-alpha' }, 'Lower alpha'),
        listOf('orderedList', { start: 3, listStyle: 'upper-roman' }, 'Upper roman from III'),
    ],
}).replace(/"/g, '&quot;');

// A table as the toolbar edits it (#1862): columns of 20%, 40% and 40%, a header cell merged across the
// first two, a header column whose second row is a row header, and a cell with a background.
const tcell = (text: string, attrs: Record<string, unknown> = {}): object => ({
    type: 'tableCell', attrs: { header: false, colspan: 1, rowspan: 1, ...attrs }, content: [{ type: 'paragraph', content: [{ type: 'text', text }] }],
});
const TABLE = JSON.stringify({
    type: 'doc',
    content: [
        { type: 'table', attrs: { colWidths: [20, 40, 40] }, content: [
            { type: 'tableRow', content: [tcell('Merged', { header: true, colspan: 2 }), tcell('Third', { header: true })] },
            { type: 'tableRow', content: [tcell('Row', { header: true }), tcell('Wide'), tcell('Tinted', { background: 'rgb(255, 240, 180)' })] },
        ] },
        { type: 'paragraph', content: [{ type: 'text', text: 'After the table.' }] },
    ],
}).replace(/"/g, '&quot;');

// Text's size and font and a block's line height (#1863): each value of the three lists, in a paragraph
// of each line height and a loose heading.
const span = (text: string, mark: string, attrs: Record<string, unknown>): object => ({ type: 'text', text, marks: [{ type: mark, attrs }] });
const FONTS = JSON.stringify({
    type: 'doc',
    content: [
        { type: 'paragraph', attrs: { lineHeight: 'loose' }, content: [
            { type: 'text', text: 'Loose with ' }, span('large', 'fontSize', { size: 'large' }), { type: 'text', text: ', ' },
            span('small', 'fontSize', { size: 'small' }), { type: 'text', text: ', ' },
            span('heading', 'fontFamily', { family: 'heading' }), { type: 'text', text: ' and ' },
            span('mono', 'fontFamily', { family: 'mono' }), { type: 'text', text: ' text.' },
        ] },
        { type: 'paragraph', content: [{ type: 'text', text: 'The content\'s own line height.' }] },
        { type: 'paragraph', attrs: { lineHeight: 'tight' }, content: [{ type: 'text', text: 'A tight paragraph.' }] },
        { type: 'paragraph', attrs: { lineHeight: 'normal' }, content: [{ type: 'text', text: 'A normal paragraph.' }] },
        { type: 'heading', attrs: { level: 2, lineHeight: 'loose' }, content: [{ type: 'text', text: 'A loose heading' }] },
    ],
}).replace(/"/g, '&quot;');

export const richText: ComponentManifest = {
    name: 'rich-text',
    tag: 'pdx-rich-text',
    tier: '3',
    status: 'wip',
    imports: ['@pdxui/ui/rich-text'],

    // ── Scenarios ──
    // A fixed-width wrapper (560px), to guarantee the toolbar stable horizontal room
    // (the 28x28 buttons plus the icons stay on one row). The 'minimal' preset = bold italic code (3 buttons),
    // to cut the dependency on external pdx-icons and keep the measurement lean. A FIXED value (see above).
    scenarios: [
        {
            // rich-text-mark-contrast.spec.ts measures the mark in both schemes.
            id: 'rich-text-highlight',
            title: 'Rich text — a highlighted word',
            html: `
                <div style="width: 560px; max-width: 100%;">
                    <pdx-rich-text
                        data-test="rt-mark"
                        toolbar="minimal"
                        value="${HIGHLIGHTED}"
                        aria-label="Article body"
                    ></pdx-rich-text>
                </div>`,
        },
        {
            id: 'rich-text-code',
            title: 'Rich text — a highlighted code block',
            html: `
                <div style="width: 560px; max-width: 100%;">
                    <pdx-rich-text
                        data-test="rt-code"
                        toolbar="minimal"
                        value="${CODE}"
                        aria-label="Snippet"
                    ></pdx-rich-text>
                </div>`,
        },
        {
            // A paragraph's indent (#1855), left to right and right to left. The ruler is two of the
            // theme's xl spaces wide: the indent the contract expects, whatever the theme sets it to.
            id: 'rich-text-indent',
            title: 'Rich text — an indented paragraph, LTR and RTL',
            html: `
                <div data-test="ruler" style="width: calc(var(--pdx-space-xl) * 2); height: 1px;"></div>
                <div style="width: 560px; max-width: 100%;">
                    <pdx-rich-text data-test="rt-ltr" toolbar="minimal" value="${INDENTED}" aria-label="Notes"></pdx-rich-text>
                </div>
                <div dir="rtl" style="width: 560px; max-width: 100%;">
                    <pdx-rich-text data-test="rt-rtl" toolbar="minimal" value="${INDENTED}" aria-label="Notes"></pdx-rich-text>
                </div>`,
        },
        {
            // A list's style (#1856): every style the toolbar offers, drawn by every theme.
            id: 'rich-text-list-styles',
            title: 'Rich text — bullet and numbered list styles',
            html: `
                <div style="width: 560px; max-width: 100%;">
                    <pdx-rich-text data-test="rt-lists" toolbar="minimal" value="${LIST_STYLES}" aria-label="Lists"></pdx-rich-text>
                </div>`,
        },
        {
            // A table with a merged cell, stored column widths, a row header and a cell background (#1862).
            id: 'rich-text-table-merged',
            title: 'Rich text — a table with a merged cell and column widths',
            html: `
                <div style="width: 560px; max-width: 100%;">
                    <pdx-rich-text data-test="rt-table" toolbar="minimal" value="${TABLE}" aria-label="Plans"></pdx-rich-text>
                </div>`,
        },
        {
            // Size, font and line height from the theme's tokens (#1863), in the editor and in its saved HTML
            // outside it. The references draw each token directly, so the contract holds whatever each
            // theme sets it to.
            id: 'rich-text-fonts',
            title: 'Rich text — font size, font and line height from the theme',
            html: `
                <p style="margin: 0;">
                    <span data-test="ref-lg" style="font-size: var(--pdx-text-lg);">Large</span>
                    <span data-test="ref-sm" style="font-size: var(--pdx-text-sm);">Small</span>
                    <span data-test="ref-heading" style="font-family: var(--pdx-font-heading);">Heading</span>
                    <span data-test="ref-mono" style="font-family: var(--pdx-font-mono);">Mono</span>
                </p>
                <div style="width: 560px; max-width: 100%;">
                    <pdx-rich-text data-test="rt-fonts" toolbar="minimal" value="${FONTS}" aria-label="Notes"></pdx-rich-text>
                </div>
                <div data-test="saved">
                    <p data-pdx-leading="loose">Saved, loose, <span data-pdx-size="large">large</span> and <span data-pdx-font="mono">mono</span>.</p>
                </div>`,
        },
        {
            // Two videos from the allow-list (#1872). Not scanned by axe nor shot in Dim 5: the players
            // would load from YouTube and Vimeo in every theme. rich-text-embed.spec.ts measures it with
            // the two players' hosts answered by a stub: the iframe's attributes and its 16:9 frame.
            id: 'rich-text-video',
            title: 'Rich text — a YouTube and a Vimeo video',
            html: `
                <div style="width: 560px; max-width: 100%;">
                    <pdx-rich-text data-test="rt-video" toolbar="bold italic | video" value="${VIDEOS}"
                        aria-label="Lesson"></pdx-rich-text>
                </div>`,
        },
        {
            // The HTML source view open (#1867): an editable textarea where the editing area was, the
            // toolbar's other items unavailable.
            id: 'rich-text-source',
            title: 'Rich text — the editable HTML source view',
            html: `
                <div style="width: 560px; max-width: 100%;">
                    <pdx-rich-text data-test="rt-source" toolbar="bold italic | undo redo | source" value="${VALUE}"
                        aria-label="Notes"></pdx-rich-text>
                </div>`,
            setup: `
                const el = document.querySelector('section:not([hidden]) [data-test="rt-source"]');
                while (!el.querySelector('.pdx-rt-toolbar-btn[data-command="toggleSource"]')) {
                    await new Promise(r => requestAnimationFrame(r));
                }
                el.execCommand('toggleSource');
                // Its module is a chunk loaded the first time it opens.
                while (!el.querySelector('textarea.pdx-rt-source')) {
                    await new Promise(r => requestAnimationFrame(r));
                }
                await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));`,
        },
        {
            id: 'rich-text-basic',
            title: 'Rich text — toolbar (top) + contenteditable editor',
            html: `
                <div style="width: 560px; max-width: 100%;">
                    <pdx-rich-text
                        data-test="rt"
                        toolbar="minimal"
                        value="${VALUE}"
                        aria-label="Article body"
                    ></pdx-rich-text>
                </div>`,
        },
        {
            // The character count (#1865): «Hello world» under a limit of 50, and a 20-character value set
            // from outside past a limit of 10 — the host over-limit, the count in the danger ink.
            id: 'rich-text-count',
            title: 'Rich text — the character count, within the limit and past it',
            html: `
                <div style="width: 560px; max-width: 100%; display: grid; gap: 16px;">
                    <pdx-rich-text
                        data-test="rt-count"
                        toolbar="minimal"
                        value="${VALUE}"
                        maxlength="50"
                        show-count
                        aria-label="Summary"
                    ></pdx-rich-text>
                    <pdx-rich-text
                        data-test="rt-over"
                        toolbar="minimal"
                        output="html"
                        maxlength="10"
                        show-count
                        aria-label="Title"
                    ></pdx-rich-text>
                </div>`,
            setup: `
                document.querySelector('section:not([hidden]) [data-test="rt-over"]').value = '<p>Twenty characters!!</p>';
                await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));`,
        },
        {
            // The heading and list items are menu buttons (#417): the heading menu, open. Its three
            // items each draw their own icon and name, and axe reads the menu's roles.
            id: 'rich-text-menu',
            title: 'Rich text — the heading menu of the toolbar, open',
            // Room under the toolbar for the open menu: Paragraph and H1–H6 since #1855.
            html: `
                <div style="width: 560px; max-width: 100%; min-height: 340px;">
                    <pdx-rich-text
                        data-test="rt-menu"
                        toolbar="heading list"
                        value="${VALUE}"
                        aria-label="Article body"
                    ></pdx-rich-text>
                </div>`,
            setup: `
                const trigger = document.querySelector('section:not([hidden]) [data-test="rt-menu"] .pdx-rt-toolbar-btn[data-menu="heading"]');
                if (trigger) trigger.click();
                await new Promise(r => requestAnimationFrame(r));`,
        },
        {
            // The link (#1697), table and colour (#1696) buttons, closed: the keyboard sequence opens them.
            // People to mention (#1699): the sequence types `@ma` in the text and walks the list.
            id: 'rich-text-panels',
            title: 'Rich text — the link, table and colour buttons',
            html: `
                <div style="width: 560px; max-width: 100%;">
                    <pdx-rich-text
                        data-test="rt-panels"
                        toolbar="bold link table textColor insertSymbol"
                        value="${VALUE}"
                        aria-label="Article body"
                    ></pdx-rich-text>
                </div>`,
            setup: `
                const el = document.querySelector('section:not([hidden]) [data-test="rt-panels"]');
                el.mentionSource = ${PEOPLE};`,
        },
        {
            // A mention and a variable in the text (#1699), and `@ma` typed at its end: the suggestion
            // list opens under the caret with the two people it matches.
            id: 'rich-text-mentions',
            title: 'Rich text — a mention, a variable, and the suggestions of @ma',
            html: `
                <div style="width: 560px; max-width: 100%; min-height: 260px;">
                    <pdx-rich-text
                        data-test="rt-mentions"
                        toolbar="bold variable"
                        value="${MENTIONS}"
                        aria-label="Article body"
                    ></pdx-rich-text>
                </div>`,
            setup: `
                const el = document.querySelector('section:not([hidden]) [data-test="rt-mentions"]');
                el.mentionSource = ${PEOPLE};
                el.variables = [{ key: 'order.total', label: 'Total', group: 'Order' }];
                while (!el.querySelector('.pdx-rt-content .pdx-rt-variable')) {
                    await new Promise(r => requestAnimationFrame(r));
                }
                const content = el.querySelector('.pdx-rt-content');
                content.focus();
                const p = content.querySelector('p');
                const range = document.createRange();
                range.setStart(p.lastChild, p.lastChild.textContent.length);
                getSelection().removeAllRanges();
                getSelection().addRange(range);
                // The model takes the selection on selectionchange, which the browser queues.
                await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
                for (const data of '@ma') {
                    content.dispatchEvent(new KeyboardEvent('keydown', { key: data, bubbles: true, cancelable: true }));
                    content.dispatchEvent(new InputEvent('beforeinput', { inputType: 'insertText', data, bubbles: true, cancelable: true }));
                }
                while (document.querySelectorAll('.pdx-rt-suggestions [role="option"]').length < 2) {
                    await new Promise(r => requestAnimationFrame(r));
                }
                await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));`,
        },
        {
            // The table button's size grid, open: 8×8 cells under the button, the first lit.
            id: 'rich-text-table-grid',
            title: 'Rich text — the table size grid, open',
            html: `
                <div style="width: 560px; max-width: 100%; min-height: 300px;">
                    <pdx-rich-text
                        data-test="rt-grid"
                        toolbar="table"
                        value="${VALUE}"
                        aria-label="Article body"
                    ></pdx-rich-text>
                </div>`,
            setup: `
                const trigger = document.querySelector('section:not([hidden]) [data-test="rt-grid"] .pdx-rt-toolbar-btn[data-panel="table"]');
                if (trigger) trigger.click();
                await new Promise(r => requestAnimationFrame(r));`,
        },
        {
            // The text colour panel, open: the theme's swatches, Remove color, and pdx-color-picker.
            id: 'rich-text-colors',
            title: 'Rich text — the text colour panel, open',
            html: `
                <div style="width: 560px; max-width: 100%; min-height: 420px;">
                    <pdx-rich-text
                        data-test="rt-colors"
                        toolbar="textColor"
                        value="${VALUE}"
                        aria-label="Article body"
                    ></pdx-rich-text>
                </div>`,
            setup: `
                const trigger = document.querySelector('section:not([hidden]) [data-test="rt-colors"] .pdx-rt-toolbar-btn[data-panel="textColor"]');
                if (trigger) trigger.click();
                await customElements.whenDefined('pdx-color-picker');
                await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));`,
        },
        {
            // The link popover (#1697), opened with Ctrl+K on "world": it opens under the selection.
            id: 'rich-text-link-popover',
            title: 'Rich text — the link popover, open on a selection',
            html: `
                <div style="width: 560px; max-width: 100%; min-height: 360px;">
                    <pdx-rich-text
                        data-test="rt-link"
                        toolbar="bold link image"
                        value="${VALUE}"
                        aria-label="Article body"
                    ></pdx-rich-text>
                </div>`,
            setup: `
                const content = document.querySelector('section:not([hidden]) [data-test="rt-link"] .pdx-rt-content');
                const text = document.createTreeWalker(content, NodeFilter.SHOW_TEXT).nextNode();
                content.focus();
                const range = document.createRange();
                range.setStart(text, 6);
                range.setEnd(text, 11);
                getSelection().removeAllRanges();
                getSelection().addRange(range);
                // The model takes the selection on selectionchange, which the browser queues.
                await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
                content.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', ctrlKey: true, bubbles: true, cancelable: true }));
                // Open once the address field has the focus, which the popover gives it when shown.
                while (!document.activeElement?.matches('.pdx-rt-link-form [name="href"]')) {
                    await new Promise(r => requestAnimationFrame(r));
                }
                await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));`,
        },
        {
            // The image popover (#1697) after Insert with an address and no alt: the alt is refused.
            id: 'rich-text-image-popover',
            title: 'Rich text — the image popover, an empty alt refused',
            html: `
                <div style="width: 560px; max-width: 100%; min-height: 460px;">
                    <pdx-rich-text
                        data-test="rt-image"
                        toolbar="bold link image"
                        value="${VALUE}"
                        aria-label="Article body"
                    ></pdx-rich-text>
                </div>`,
            setup: `
                const trigger = document.querySelector('section:not([hidden]) [data-test="rt-image"] .pdx-rt-toolbar-btn[data-panel="image"]');
                if (trigger) trigger.click();
                while (!document.activeElement?.matches('.pdx-rt-image-form input')) {
                    await new Promise(r => requestAnimationFrame(r));
                }
                const form = document.querySelector('.pdx-rt-image-form');
                form.querySelector('[name="src"]').value = 'https://example.com/cat.png';
                form.requestSubmit();
                await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));`,
        },
        {
            // The image popover with a file provider (#1712): its Upload tab, Insert with no file and no
            // alt, both refused. A scenario page has no module to import a provider from: a stub in place.
            id: 'rich-text-image-upload',
            title: 'Rich text — the image popover with a provider, Upload with nothing chosen',
            html: `
                <div style="width: 560px; max-width: 100%; min-height: 520px;">
                    <pdx-rich-text
                        data-test="rt-upload"
                        toolbar="bold link image"
                        value="${VALUE}"
                        aria-label="Article body"
                    ></pdx-rich-text>
                </div>`,
            setup: `
                const el = document.querySelector('section:not([hidden]) [data-test="rt-upload"]');
                el.provider = {
                    async list() { return { entries: [] }; },
                    async stat(path) { return { path, name: '', kind: 'folder' }; },
                    async createFolder() {}, async rename() {}, async move() {}, async remove() {},
                    async upload() { throw new Error('not in a scenario'); },
                    async download() { return new Blob(); },
                };
                const trigger = el.querySelector('.pdx-rt-toolbar-btn[data-panel="image"]');
                if (trigger) trigger.click();
                let tab = null;
                while (!(tab = [...document.querySelectorAll('.pdx-rt-image-popover [role="tab"]')].find(t => t.textContent === 'Upload'))) {
                    await new Promise(r => requestAnimationFrame(r));
                }
                tab.click();
                const form = document.querySelector('.pdx-rt-image-upload');
                form.requestSubmit();
                await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));`,
        },
        {
            // The find panel (#1864), opened with Ctrl+H in replace mode, «o» searched: two matches in
            // «Hello world», drawn as highlights, the panel at the top of the editing area.
            id: 'rich-text-find',
            title: 'Rich text — the find and replace panel, open',
            html: `
                <div style="width: 560px; max-width: 100%;">
                    <pdx-rich-text
                        data-test="rt-find"
                        toolbar="bold find"
                        value="${VALUE}"
                        aria-label="Article body"
                    ></pdx-rich-text>
                </div>`,
            setup: `
                const content = document.querySelector('section:not([hidden]) [data-test="rt-find"] .pdx-rt-content');
                content.focus();
                content.dispatchEvent(new KeyboardEvent('keydown', { key: 'h', code: 'KeyH', ctrlKey: true, bubbles: true, cancelable: true }));
                while (!document.activeElement?.matches('.pdx-rt-find [name="find"]')) {
                    await new Promise(r => requestAnimationFrame(r));
                }
                const field = document.activeElement;
                field.value = 'o';
                field.dispatchEvent(new Event('input', { bubbles: true }));
                await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));`,
        },
        {
            // The symbol panel (#1866), opened from its button: the search, the Symbols and Emoji tabs,
            // and the character groups, Currency first, the focus in the search.
            id: 'rich-text-symbols',
            title: 'Rich text — the special characters panel, open',
            html: `
                <div style="width: 560px; max-width: 100%; min-height: 480px;">
                    <pdx-rich-text
                        data-test="rt-symbols"
                        toolbar="bold insertSymbol"
                        value="${VALUE}"
                        aria-label="Article body"
                    ></pdx-rich-text>
                </div>`,
            setup: `
                const trigger = document.querySelector('section:not([hidden]) [data-test="rt-symbols"] .pdx-rt-toolbar-btn[data-panel="symbol"]');
                if (trigger) trigger.click();
                while (!document.activeElement?.matches('.pdx-rt-symbol-popover [name="symbolSearch"]')) {
                    await new Promise(r => requestAnimationFrame(r));
                }
                await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));`,
        },
        {
            // Fullscreen (#1868), turned on from its button: the editor over the window, its toolbar at
            // the top and the text under it down to the bottom, past the 160px max-height it has inline.
            // rich-text-editing.spec.ts measures it against the viewport, Escape, and the print.
            id: 'rich-text-fullscreen',
            title: 'Rich text — fullscreen',
            html: `
                <div style="width: 560px; max-width: 100%;">
                    <pdx-rich-text
                        data-test="rt-fullscreen"
                        toolbar="bold italic | fullscreen print"
                        max-height="160px"
                        value="${LONG}"
                        aria-label="Article body"
                    ></pdx-rich-text>
                </div>`,
            setup: `
                const el = document.querySelector('section:not([hidden]) [data-test="rt-fullscreen"]');
                while (!el.querySelector('.pdx-rt-toolbar-btn[data-command="toggleFullscreen"]')) {
                    await new Promise(r => requestAnimationFrame(r));
                }
                el.querySelector('.pdx-rt-toolbar-btn[data-command="toggleFullscreen"]').click();
                await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));`,
        },
        {
            // The full toolbar as wide as the page (#1869): one row at 1280px with every button, and
            // one row at 390px with a More button for the groups that do not fit.
            id: 'rich-text-toolbar-overflow',
            title: 'Rich text — the full toolbar, as wide as the page',
            html: `
                <div style="width: 100%;">
                    <pdx-rich-text
                        data-test="rt-overflow"
                        toolbar="full"
                        value="${VALUE}"
                        aria-label="Article body"
                    ></pdx-rich-text>
                </div>`,
        },
        {
            // The full toolbar in 360px (#1869): the first two groups, and the More menu for the rest.
            // The keyboard walks the menu through every hidden item.
            id: 'rich-text-toolbar-more',
            title: 'Rich text — the full toolbar in 360px, with its More menu',
            html: `
                <div style="width: 360px; max-width: 100%;">
                    <pdx-rich-text
                        data-test="rt-more"
                        toolbar="full"
                        value="${VALUE}"
                        aria-label="Article body"
                    ></pdx-rich-text>
                </div>`,
        },
        {
            // sticky-toolbar under an app's fixed 48px header (#1869), the page scrolled by 1000px: the
            // toolbar stops under the header while the text goes on under it.
            id: 'rich-text-sticky',
            title: 'Rich text — a sticky toolbar under a fixed header, the page scrolled',
            html: `
                <div data-test="rt-header" style="position: fixed; top: 0; left: 0; right: 0; height: 48px; background: var(--pdx-color-surface); z-index: 2;"></div>
                <div style="width: 560px; max-width: 100%; padding-top: 48px; padding-bottom: 1200px;">
                    <pdx-rich-text
                        data-test="rt-sticky"
                        sticky-toolbar
                        toolbar="bold italic"
                        value="${TALL}"
                        style="--pdx-rt-sticky-offset: 48px;"
                        aria-label="Article body"
                    ></pdx-rich-text>
                </div>`,
            setup: `
                const el = document.querySelector('section:not([hidden]) [data-test="rt-sticky"]');
                while (!el.querySelector('.pdx-rt-content p')) {
                    await new Promise(r => requestAnimationFrame(r));
                }
                window.scrollTo(0, 1000);
                await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));`,
        },
        {
            // The keyboard shortcuts dialog (#1871), opened from the keyboard: Alt+0 in the text.
            id: 'rich-text-shortcuts',
            title: 'Rich text — Alt+0 opens the keyboard shortcuts',
            html: `
                <div style="width: 560px; max-width: 100%;">
                    <pdx-rich-text data-test="rt-shortcuts" toolbar="bold italic" value="${VALUE}"
                        aria-label="Notes"></pdx-rich-text>
                </div>`,
        },
        {
            // The same dialog open, for axe, the geometry of its rows, and its look in every theme.
            id: 'rich-text-shortcuts-open',
            title: 'Rich text — the keyboard shortcuts dialog',
            html: `
                <div style="width: 560px; max-width: 100%;">
                    <pdx-rich-text data-test="rt-shortcuts-open" toolbar="bold italic" value="${VALUE}"
                        aria-label="Notes"></pdx-rich-text>
                </div>`,
            setup: `
                const el = document.querySelector('section:not([hidden]) [data-test="rt-shortcuts-open"]');
                while (!el.querySelector('.pdx-rt-content p')) {
                    await new Promise(r => requestAnimationFrame(r));
                }
                el.execCommand('showShortcuts');
                while (!document.querySelector('.pdx-rt-shortcuts-dialog .pdx-rt-shortcuts-row')) {
                    await new Promise(r => requestAnimationFrame(r));
                }
                await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));`,
        },
    ],

    // ── Dim. 1: the mathematical contract (universal, every theme) ──
    contracts: {
        scenarios: {
            'rich-text-highlight': {
                standalone: [
                    {
                        selector: 'section:not([hidden]) [data-test="rt-mark"] .pdx-rt-content mark',
                        description: 'a highlighted word reads on its highlight (#1521)',
                        contrast: { op: '>=', value: 4.5 },
                    },
                ],
            },
            'rich-text-code': {
                standalone: [
                    {
                        selector: 'section:not([hidden]) [data-test="rt-code"] .pdx-hl-keyword',
                        description: 'a highlighted keyword reads on the code block (#1915)',
                        contrast: { op: '>=', value: 4.5 },
                    },
                    {
                        selector: 'section:not([hidden]) [data-test="rt-code"] .pdx-hl-function',
                        description: 'a highlighted function name reads on the code block (#1915)',
                        contrast: { op: '>=', value: 4.5 },
                    },
                ],
            },
            'rich-text-count': {
                standalone: [
                    {
                        selector: 'section:not([hidden]) [data-test="rt-count"] [data-part="count"]',
                        description: 'the count reads on the editor (AA)',
                        contrast: { op: '>=', value: 4.5 },
                    },
                    {
                        selector: 'section:not([hidden]) [data-test="rt-over"] [data-part="count"]',
                        description: 'the count past the limit reads in the danger ink (AA)',
                        contrast: { op: '>=', value: 4.5 },
                    },
                ],
                composition: [
                    {
                        description: 'the count sits under the editing area, inside the host, at its end edge',
                        parent: 'section:not([hidden]) [data-test="rt-count"]',
                        children: {
                            host: 'section:not([hidden]) [data-test="rt-count"]',
                            field: 'section:not([hidden]) [data-test="rt-count"] [data-part="field"]',
                            count: 'section:not([hidden]) [data-test="rt-count"] [data-part="count"]',
                        },
                        relations: [
                            { description: 'count within host', left: 'count', op: 'contained-in', right: 'host' },
                            { description: 'count under the field', left: 'field.bottom', op: '<=', right: 'count.top' },
                        ],
                    },
                ],
            },
            'rich-text-basic': {
                standalone: [
                    {
                        // Host: a column layout (toolbar above, editor below).
                        selector: 'section:not([hidden]) [data-test="rt"]',
                        description: 'rich-text host renders as a (column) flex container',
                        display: { op: 'oneOf', value: ['flex', 'inline-flex'] },
                    },
                    {
                        // Host: a measurable height (toolbar min 36px + wrapper min 120px).
                        selector: 'section:not([hidden]) [data-test="rt"]',
                        description: 'rich-text host has a measurable height (toolbar + editor)',
                        height: { op: '>=', value: 120 },
                    },
                    {
                        // The toolbar is there and has a height (min-height:36px → >=20, conservative).
                        selector: 'section:not([hidden]) [data-test="rt"] [data-part="toolbar"]',
                        description: 'toolbar is present with a measurable height',
                        height: { op: '>=', value: 20 },
                    },
                    {
                        // The toolbar is a flex container (a row of buttons).
                        selector: 'section:not([hidden]) [data-test="rt"] [data-part="toolbar"]',
                        description: 'toolbar renders as flex',
                        display: { op: 'oneOf', value: ['flex', 'inline-flex'] },
                    },
                    {
                        // Area editabile dimensionata (wrapper min-height:120px → conservativo >=80
                        // to absorb the font and line-height differences across themes).
                        selector: 'section:not([hidden]) [data-test="rt"] [data-part="input"]',
                        description: 'editable content area has a usable height',
                        height: { op: '>=', value: 80 },
                    },
                    {
                        // The editable area takes the component's full width.
                        selector: 'section:not([hidden]) [data-test="rt"] [data-part="input"]',
                        description: 'editable content area has a measurable width',
                        width: { op: '>', value: 100 },
                    },
                ],
                composition: [
                    {
                        // The toolbar sits ABOVE the editable area (flex-direction:column).
                        description: 'toolbar sits above the editable content area',
                        parent: 'section:not([hidden]) [data-test="rt"]',
                        children: {
                            toolbar: 'section:not([hidden]) [data-test="rt"] [data-part="toolbar"]',
                            content: 'section:not([hidden]) [data-test="rt"] [data-part="input"]',
                        },
                        relations: [
                            {
                                description: 'toolbar.bottom <= content.top (toolbar stacked above editor)',
                                left: 'toolbar.bottom',
                                op: '<=',
                                right: 'content.top',
                                tolerance: 2,
                            },
                        ],
                    },
                    {
                        // The editable area is contained in the host (no geometric overflow).
                        description: 'editable content area is contained within the host',
                        parent: 'section:not([hidden]) [data-test="rt"]',
                        children: {
                            host: 'section:not([hidden]) [data-test="rt"]',
                            content: 'section:not([hidden]) [data-test="rt"] [data-part="input"]',
                        },
                        relations: [
                            { description: 'content within host', left: 'content', op: 'contained-in', right: 'host' },
                        ],
                    },
                    {
                        // The format buttons are aligned on the toolbar's row
                        // (align-items:center, one row). The first two buttons are compared.
                        description: 'toolbar format buttons are aligned on the same row',
                        parent: 'section:not([hidden]) [data-test="rt"] [data-part="toolbar"]',
                        children: {
                            toolbar: 'section:not([hidden]) [data-test="rt"] [data-part="toolbar"]',
                            first: 'section:not([hidden]) [data-test="rt"] .pdx-rt-toolbar-btn:nth-of-type(1)',
                            second: 'section:not([hidden]) [data-test="rt"] .pdx-rt-toolbar-btn:nth-of-type(2)',
                        },
                        relations: [
                            { description: 'first button within toolbar', left: 'first', op: 'contained-in', right: 'toolbar' },
                            { description: 'buttons share the same top (single row)', left: 'first.top', op: '==', right: 'second.top', tolerance: 2 },
                        ],
                    },
                ],
            },
            'rich-text-table-grid': {
                standalone: [
                    {
                        // A cell is a target: 18px drawn, the grid's 3px gap around it (WCAG 2.5.8 spacing).
                        selector: '.pdx-rt-panel .pdx-rt-size-cell[aria-label="1 × 1"]',
                        description: 'a size-grid cell is at least 16px square',
                        width: { op: '>=', value: 16 },
                        height: { op: '>=', value: 16 },
                    },
                ],
                composition: [
                    {
                        description: 'the size grid opens under the table button, its last cell inside the panel',
                        parent: 'body',
                        children: {
                            trigger: 'section:not([hidden]) [data-test="rt-grid"] .pdx-rt-toolbar-btn[data-panel="table"]',
                            panel: '.pdx-rt-panel',
                            last: '.pdx-rt-panel .pdx-rt-size-cell[aria-label="8 × 8"]',
                        },
                        relations: [
                            { description: 'panel.top >= trigger.bottom', left: 'panel.top', op: '>=', right: 'trigger.bottom' },
                            { description: 'last cell within the panel', left: 'last', op: 'contained-in', right: 'panel' },
                        ],
                    },
                ],
            },
            'rich-text-list-styles': {
                // The marker each list item draws, as the browser computes it under each theme's CSS.
                standalone: [
                    ['ul:nth-of-type(1) > li', 'disc', 'a bullet list with no style draws discs'],
                    ['ul:nth-of-type(2) > li', 'circle', 'a circle bullet list draws circles'],
                    ['ul:nth-of-type(3) > li', 'square', 'a square bullet list draws squares'],
                    ['ul:nth-of-type(4) > li > ul > li', 'square', 'a nested square list draws squares, not the nested circle'],
                    ['ol:nth-of-type(1) > li', 'decimal', 'a numbered list with no style draws decimals'],
                    ['ol:nth-of-type(2) > li', 'lower-alpha', 'a lower-alpha list draws a, b, c'],
                    ['ol:nth-of-type(3) > li', 'upper-roman', 'an upper-roman list draws I, II, III'],
                ].map(([path, style, description]) => ({
                    selector: `[data-test="rt-lists"] .pdx-rt-content > ${path}`,
                    description,
                    listStyleType: { op: 'is' as const, value: style },
                })),
            },
            'rich-text-table-merged': {
                composition: [
                    {
                        description: 'a merged cell spans its two columns, and the columns keep their stored widths',
                        parent: 'body',
                        children: {
                            merged: '[data-test="rt-table"] .pdx-rt-table-row:nth-child(1) > .pdx-rt-table-cell:nth-child(1)',
                            third: '[data-test="rt-table"] .pdx-rt-table-row:nth-child(1) > .pdx-rt-table-cell:nth-child(2)',
                            first: '[data-test="rt-table"] .pdx-rt-table-row:nth-child(2) > .pdx-rt-table-cell:nth-child(1)',
                            second: '[data-test="rt-table"] .pdx-rt-table-row:nth-child(2) > .pdx-rt-table-cell:nth-child(2)',
                            last: '[data-test="rt-table"] .pdx-rt-table-row:nth-child(2) > .pdx-rt-table-cell:nth-child(3)',
                        },
                        relations: [
                            { description: 'the merged cell starts where the first column does', left: 'merged.left', op: '==', right: 'first.left', tolerance: 1 },
                            { description: 'the merged cell ends where the second column does', left: 'merged.right', op: '==', right: 'second.right', tolerance: 1 },
                            { description: 'the cell after it is in the third column', left: 'third.left', op: '==', right: 'last.left', tolerance: 1 },
                            { description: 'a 40% column is twice a 20% one', left: 'second.width', op: '==', right: 'first.width + first.width', tolerance: 2 },
                            { description: 'two 40% columns are equal', left: 'last.width', op: '==', right: 'second.width', tolerance: 1 },
                        ],
                    },
                ],
            },
            // The source view (#1867): its text reads on it, and it takes the editing area's place.
            'rich-text-source': {
                standalone: [
                    {
                        selector: 'section:not([hidden]) [data-test="rt-source"] textarea.pdx-rt-source',
                        description: 'the HTML reads on the source view (AA)',
                        contrast: { op: '>=', value: 4.5 },
                    },
                    {
                        selector: 'section:not([hidden]) [data-test="rt-source"] textarea.pdx-rt-source',
                        description: 'the source view is as tall as an empty editing area at least',
                        height: { op: '>=', value: 120 },
                    },
                ],
                composition: [
                    {
                        description: 'the source view fills the frame under the toolbar, the editing area hidden',
                        parent: 'section:not([hidden]) [data-test="rt-source"]',
                        children: {
                            host: 'section:not([hidden]) [data-test="rt-source"]',
                            toolbar: 'section:not([hidden]) [data-test="rt-source"] .pdx-rt-toolbar',
                            source: 'section:not([hidden]) [data-test="rt-source"] textarea.pdx-rt-source',
                        },
                        relations: [
                            { description: 'inside the host', left: 'source', op: 'contained-in', right: 'host' },
                            { description: 'under the toolbar', left: 'toolbar.bottom', op: '<=', right: 'source.top' },
                            { description: 'as wide as the toolbar', left: 'source.width', op: '==', right: 'toolbar.width', tolerance: 2 },
                        ],
                    },
                ],
            },
            'rich-text-fonts': {
                composition: [
                    {
                        description: 'a size or font is its token, a loose block twice its font size, the others in order — in the editor and in saved HTML',
                        parent: 'body',
                        children: {
                            refLg: '[data-test="ref-lg"]',
                            refSm: '[data-test="ref-sm"]',
                            refHeading: '[data-test="ref-heading"]',
                            refMono: '[data-test="ref-mono"]',
                            large: '[data-test="rt-fonts"] .pdx-rt-content [data-pdx-size="large"]',
                            small: '[data-test="rt-fonts"] .pdx-rt-content [data-pdx-size="small"]',
                            heading: '[data-test="rt-fonts"] .pdx-rt-content [data-pdx-font="heading"]',
                            mono: '[data-test="rt-fonts"] .pdx-rt-content [data-pdx-font="mono"]',
                            loose: '[data-test="rt-fonts"] .pdx-rt-content p[data-pdx-leading="loose"]',
                            plain: '[data-test="rt-fonts"] .pdx-rt-content p:not([data-pdx-leading])',
                            tight: '[data-test="rt-fonts"] .pdx-rt-content p[data-pdx-leading="tight"]',
                            normal: '[data-test="rt-fonts"] .pdx-rt-content p[data-pdx-leading="normal"]',
                            looseHeading: '[data-test="rt-fonts"] .pdx-rt-content h2[data-pdx-leading="loose"]',
                            savedLoose: '[data-test="saved"] p[data-pdx-leading="loose"]',
                            savedLarge: '[data-test="saved"] [data-pdx-size="large"]',
                            savedMono: '[data-test="saved"] [data-pdx-font="mono"]',
                        },
                        relations: [
                            { description: 'large text is --pdx-text-lg', left: 'large.fontSize', op: '==', right: 'refLg.fontSize', tolerance: 0.1 },
                            { description: 'small text is --pdx-text-sm', left: 'small.fontSize', op: '==', right: 'refSm.fontSize', tolerance: 0.1 },
                            { description: 'heading text is in --pdx-font-heading', left: 'heading.fontFamily', op: '==', right: 'refHeading.fontFamily' },
                            { description: 'mono text is in --pdx-font-mono', left: 'mono.fontFamily', op: '==', right: 'refMono.fontFamily' },
                            { description: 'a loose paragraph is twice its font size', left: 'loose.lineHeight', op: '==', right: 'loose.fontSize + loose.fontSize', tolerance: 0.5 },
                            { description: 'a loose heading is twice its font size, over its own line height', left: 'looseHeading.lineHeight', op: '==', right: 'looseHeading.fontSize + looseHeading.fontSize', tolerance: 0.5 },
                            { description: 'tight is below normal', left: 'tight.lineHeight', op: '<', right: 'normal.lineHeight' },
                            { description: 'normal is below the content\'s own', left: 'normal.lineHeight', op: '<', right: 'plain.lineHeight' },
                            { description: 'the content\'s own is below loose', left: 'plain.lineHeight', op: '<', right: 'loose.lineHeight' },
                            { description: 'saved HTML: large is --pdx-text-lg outside the editor', left: 'savedLarge.fontSize', op: '==', right: 'refLg.fontSize', tolerance: 0.1 },
                            { description: 'saved HTML: mono is --pdx-font-mono outside the editor', left: 'savedMono.fontFamily', op: '==', right: 'refMono.fontFamily' },
                            { description: 'saved HTML: loose is twice its font size outside the editor', left: 'savedLoose.lineHeight', op: '==', right: 'savedLoose.fontSize + savedLoose.fontSize', tolerance: 0.5 },
                        ],
                    },
                ],
            },
            'rich-text-indent': {
                composition: [
                    {
                        description: 'an indent of 2 starts two xl spaces in from the start edge, in either direction',
                        parent: 'body',
                        children: {
                            ruler: '[data-test="ruler"]',
                            ltrPlain: '[data-test="rt-ltr"] .pdx-rt-content p:not([data-pdx-indent])',
                            ltrIndented: '[data-test="rt-ltr"] .pdx-rt-content p[data-pdx-indent="2"]',
                            rtlPlain: '[data-test="rt-rtl"] .pdx-rt-content p:not([data-pdx-indent])',
                            rtlIndented: '[data-test="rt-rtl"] .pdx-rt-content p[data-pdx-indent="2"]',
                        },
                        relations: [
                            { description: 'LTR: the left edge moves in by the ruler', left: 'ltrIndented.left - ltrPlain.left', op: '==', right: 'ruler.width' },
                            { description: 'LTR: the right edge stays', left: 'ltrIndented.right', op: '==', right: 'ltrPlain.right' },
                            { description: 'RTL: the right edge moves in by the ruler', left: 'rtlPlain.right - rtlIndented.right', op: '==', right: 'ruler.width' },
                            { description: 'RTL: the left edge stays', left: 'rtlIndented.left', op: '==', right: 'rtlPlain.left' },
                        ],
                    },
                ],
            },
            'rich-text-colors': {
                standalone: [
                    {
                        selector: '.pdx-rt-panel .pdx-rt-swatch[aria-label="Danger"]',
                        description: 'a swatch is a 24px target',
                        width: { op: '>=', value: 24 },
                        height: { op: '>=', value: 24 },
                    },
                ],
                composition: [
                    {
                        description: 'the colour picker sits inside the panel',
                        parent: 'body',
                        children: {
                            panel: '.pdx-rt-panel',
                            picker: '.pdx-rt-panel pdx-color-picker',
                        },
                        relations: [
                            { description: 'picker within the panel', left: 'picker', op: 'contained-in', right: 'panel' },
                        ],
                    },
                ],
            },
            'rich-text-link-popover': {
                standalone: [
                    {
                        selector: '.pdx-rt-link-form .pdx-rt-popover-apply',
                        description: 'Apply is a 24px target at least',
                        height: { op: '>=', value: 24 },
                    },
                ],
                composition: [
                    {
                        // Placed against the selection ("world"), not the toolbar: under it, from its start.
                        description: 'the link popover opens under the selected word, its form inside it',
                        parent: 'body',
                        children: {
                            selection: '.pdx-rt-popover-anchor',
                            content: 'section:not([hidden]) [data-test="rt-link"] [data-part="input"]',
                            popover: '.pdx-rt-link-popover .pdx-popover-float',
                            form: '.pdx-rt-link-form',
                        },
                        relations: [
                            { description: 'the anchor is the selection, inside the editing area', left: 'selection', op: 'contained-in', right: 'content' },
                            { description: 'popover.top >= selection.bottom', left: 'popover.top', op: '>=', right: 'selection.bottom' },
                            { description: 'popover starts at the selection', left: 'popover.left', op: '==', right: 'selection.left', tolerance: 2 },
                            { description: 'form within the popover', left: 'form', op: 'contained-in', right: 'popover' },
                        ],
                    },
                ],
            },
            'rich-text-mentions': {
                standalone: [
                    {
                        // A chip's text in the colour's ink on its soft tint: readable in every theme and scheme.
                        selector: 'section:not([hidden]) [data-test="rt-mentions"] .pdx-rt-mention',
                        description: 'a mention reads on its chip',
                        contrast: { op: '>=', value: 4.5 },
                    },
                    {
                        selector: 'section:not([hidden]) [data-test="rt-mentions"] .pdx-rt-variable',
                        description: 'a variable reads on its chip',
                        contrast: { op: '>=', value: 4.5 },
                    },
                    {
                        selector: '.pdx-rt-suggestions [role="option"]:nth-child(1)',
                        description: 'a suggestion is a 24px target at least',
                        height: { op: '>=', value: 24 },
                    },
                ],
                composition: [
                    {
                        // Placed at the caret, after the text typed: under the line, right of the variable
                        // chip that precedes it — not at the editor's start.
                        description: 'the suggestions open under the line, at the caret',
                        parent: 'body',
                        children: {
                            line: 'section:not([hidden]) [data-test="rt-mentions"] .pdx-rt-content p',
                            variable: 'section:not([hidden]) [data-test="rt-mentions"] .pdx-rt-variable',
                            list: '.pdx-rt-suggestions',
                            first: '.pdx-rt-suggestions [role="option"]:nth-child(1)',
                        },
                        relations: [
                            { description: 'list.top >= line.bottom', left: 'list.top', op: '>=', right: 'line.bottom', tolerance: 1 },
                            { description: 'list.left > variable.right', left: 'list.left', op: '>', right: 'variable.right' },
                            { description: 'first suggestion within the list', left: 'first', op: 'contained-in', right: 'list' },
                        ],
                    },
                ],
            },
            'rich-text-image-popover': {
                standalone: [
                    {
                        // The reason, in the danger colour's ink: readable on the popover's surface.
                        selector: '.pdx-rt-image-form .pdx-rt-popover-error:not([hidden])',
                        description: 'the refusal of an empty alt reads on the popover',
                        contrast: { op: '>=', value: 4.5 },
                    },
                ],
                composition: [
                    {
                        description: 'the image form and its refusal sit inside the popover',
                        parent: 'body',
                        children: {
                            popover: '.pdx-rt-image-popover .pdx-popover-float',
                            form: '.pdx-rt-image-form',
                            error: '.pdx-rt-image-form .pdx-rt-popover-error:not([hidden])',
                        },
                        relations: [
                            { description: 'form within the popover', left: 'form', op: 'contained-in', right: 'popover' },
                            { description: 'refusal within the form', left: 'error', op: 'contained-in', right: 'form' },
                        ],
                    },
                ],
            },
            'rich-text-image-upload': {
                standalone: [
                    {
                        // Both refusals, a missing file and a missing alt, in the danger colour's ink.
                        selector: '.pdx-rt-image-upload .pdx-rt-popover-error:not([hidden])',
                        description: 'the refusals of the upload form read on the popover',
                        contrast: { op: '>=', value: 4.5 },
                    },
                    {
                        // The drop zone's hint, muted: still a text to read.
                        selector: '.pdx-rt-image-upload .pdx-rt-image-drop',
                        description: 'the drop zone says what it takes, readably',
                        contrast: { op: '>=', value: 4.5 },
                        height: { op: '>=', value: 40 },
                    },
                ],
                composition: [
                    {
                        description: 'the upload form, its drop zone and its refusal sit inside the popover',
                        parent: 'body',
                        children: {
                            popover: '.pdx-rt-image-popover .pdx-popover-float',
                            form: '.pdx-rt-image-upload',
                            drop: '.pdx-rt-image-upload .pdx-rt-image-drop',
                            error: '.pdx-rt-image-upload .pdx-rt-popover-error:not([hidden])',
                        },
                        relations: [
                            { description: 'form within the popover', left: 'form', op: 'contained-in', right: 'popover' },
                            { description: 'drop zone within the form', left: 'drop', op: 'contained-in', right: 'form' },
                            { description: 'refusal within the form', left: 'error', op: 'contained-in', right: 'form' },
                        ],
                    },
                ],
            },
            'rich-text-find': {
                standalone: [
                    {
                        // The count, in the muted colour, on the panel's inset ground.
                        selector: 'section:not([hidden]) [data-test="rt-find"] .pdx-rt-find-count',
                        description: 'the count of matches reads on the panel',
                        contrast: { op: '>=', value: 4.5 },
                    },
                    {
                        selector: 'section:not([hidden]) [data-test="rt-find"] .pdx-rt-find [data-action="next"]',
                        description: 'the panel\'s icon buttons are 28px targets',
                        height: { op: '>=', value: 28 },
                        width: { op: '>=', value: 28 },
                    },
                ],
                composition: [
                    {
                        description: 'the panel sits at the top of the editing area, inside its frame, above the text',
                        parent: 'body',
                        children: {
                            frame: 'section:not([hidden]) [data-test="rt-find"] [data-part="field"]',
                            panel: 'section:not([hidden]) [data-test="rt-find"] .pdx-rt-find',
                            find: 'section:not([hidden]) [data-test="rt-find"] .pdx-rt-find [name="find"]',
                            replace: 'section:not([hidden]) [data-test="rt-find"] .pdx-rt-find [name="replace"]',
                            text: 'section:not([hidden]) [data-test="rt-find"] [data-part="input"]',
                        },
                        relations: [
                            { description: 'panel within the frame', left: 'panel', op: 'contained-in', right: 'frame' },
                            { description: 'panel at the frame\'s top', left: 'panel.top', op: '==', right: 'frame.top', tolerance: 1 },
                            { description: 'search field within the panel', left: 'find', op: 'contained-in', right: 'panel' },
                            { description: 'replace row under the search row', left: 'replace.top', op: '>=', right: 'find.bottom' },
                            { description: 'the text starts under the panel', left: 'text.top', op: '>=', right: 'panel.bottom', tolerance: 1 },
                        ],
                    },
                ],
            },
            'rich-text-symbols': {
                standalone: [
                    {
                        // A group's name, in the muted colour, on the popover's surface.
                        selector: '.pdx-rt-symbol-popover .pdx-rt-symbol-heading',
                        description: 'a group heading reads on the popover',
                        contrast: { op: '>=', value: 4.5 },
                    },
                    {
                        selector: '.pdx-rt-symbol-popover .pdx-rt-symbol[aria-label="Euro sign"]',
                        description: 'a character is a 28px target or larger',
                        height: { op: '>=', value: 28 },
                        width: { op: '>=', value: 28 },
                    },
                ],
                composition: [
                    {
                        description: 'the search, the tabs and the grid sit in the popover, in that order',
                        parent: 'body',
                        children: {
                            popover: '.pdx-rt-symbol-popover .pdx-popover-float',
                            search: '.pdx-rt-symbol-popover [name="symbolSearch"]',
                            tabs: '.pdx-rt-symbol-popover [role="tablist"]',
                            panel: '.pdx-rt-symbol-popover [role="tabpanel"]:not([hidden])',
                            heading: '.pdx-rt-symbol-popover .pdx-rt-symbol-heading',
                            first: '.pdx-rt-symbol-popover .pdx-rt-symbol[aria-label="Euro sign"]',
                            second: '.pdx-rt-symbol-popover .pdx-rt-symbol[aria-label="Pound sign"]',
                        },
                        relations: [
                            { description: 'search within the popover', left: 'search', op: 'contained-in', right: 'popover' },
                            { description: 'tabs under the search', left: 'tabs.top', op: '>=', right: 'search.bottom' },
                            { description: 'panel under the tabs', left: 'panel.top', op: '>=', right: 'tabs.bottom' },
                            { description: 'panel within the popover', left: 'panel', op: 'contained-in', right: 'popover' },
                            // A page's own `section { padding }` once pushed every group in (#1866).
                            { description: 'the groups line up with the search', left: 'heading.left', op: '==', right: 'search.left', tolerance: 1 },
                            { description: 'the first character under its heading, close', left: 'first.top', op: '<=', right: 'heading.bottom', tolerance: 8 },
                            { description: 'the characters run in a row', left: 'second.top', op: '==', right: 'first.top', tolerance: 1 },
                        ],
                    },
                ],
            },
            'rich-text-fullscreen': {
                composition: [
                    {
                        description: 'fullscreen: the editor spans the page, the text fills it under the toolbar',
                        parent: 'body',
                        children: {
                            page: 'html',
                            host: 'section:not([hidden]) [data-test="rt-fullscreen"]',
                            toolbar: 'section:not([hidden]) [data-test="rt-fullscreen"] [data-part="toolbar"]',
                            field: 'section:not([hidden]) [data-test="rt-fullscreen"] [data-part="field"]',
                        },
                        relations: [
                            // Not the 560px of the box it sits in.
                            { description: 'as wide as the page', left: 'host.width', op: '==', right: 'page.width', tolerance: 1 },
                            { description: 'the toolbar at the top', left: 'toolbar.top', op: '==', right: 'host.top', tolerance: 1 },
                            { description: 'the text under the toolbar', left: 'field.top', op: '>=', right: 'toolbar.bottom', tolerance: 1 },
                            // Not the 160px max-height it has inline.
                            { description: 'the text down to the bottom', left: 'field.bottom', op: '==', right: 'host.bottom', tolerance: 2 },
                        ],
                    },
                ],
            },
            // One row (#1869): at most its 36px min-height plus its 8px of padding; a second row of
            // 28px buttons is past it. At 1280px every button fits and the More button is hidden; at
            // 390px the row keeps its height and the More button shows.
            'rich-text-toolbar-overflow': {
                standalone: [
                    {
                        selector: 'section:not([hidden]) [data-test="rt-overflow"] [data-part="toolbar"]',
                        description: 'the full toolbar is one row',
                        height: { op: '<=', value: 44 },
                    },
                    {
                        selector: 'section:not([hidden]) [data-test="rt-overflow"] [data-menu="more"]',
                        description: 'with room for every button, no More button',
                        display: { op: 'is', value: 'none' },
                    },
                ],
                responsive: [
                    {
                        selector: 'section:not([hidden]) [data-test="rt-overflow"] [data-part="toolbar"]',
                        description: 'the full toolbar is one row on a phone',
                        viewport: 390,
                        expect: { height: { op: '<=', value: 44 } },
                    },
                    {
                        selector: 'section:not([hidden]) [data-test="rt-overflow"] [data-menu="more"]',
                        description: 'the More button shows on a phone',
                        viewport: 390,
                        expect: { display: { op: 'is', value: 'flex' }, width: { op: '>=', value: 24 } },
                    },
                ],
            },
            'rich-text-toolbar-more': {
                standalone: [
                    {
                        selector: 'section:not([hidden]) [data-test="rt-more"] [data-part="toolbar"]',
                        description: 'in 360px the full toolbar is one row',
                        height: { op: '<=', value: 44 },
                    },
                ],
                composition: [
                    {
                        description: 'the More button ends the row, inside the toolbar',
                        parent: 'section:not([hidden]) [data-test="rt-more"]',
                        children: {
                            toolbar: 'section:not([hidden]) [data-test="rt-more"] [data-part="toolbar"]',
                            bold: 'section:not([hidden]) [data-test="rt-more"] .pdx-rt-toolbar-btn[data-command="toggleBold"]',
                            more: 'section:not([hidden]) [data-test="rt-more"] [data-menu="more"]',
                        },
                        relations: [
                            { description: 'the More button inside the toolbar', left: 'more', op: 'contained-in', right: 'toolbar' },
                            { description: 'on the row of the first button', left: 'more.top', op: '==', right: 'bold.top', tolerance: 1 },
                            { description: 'after the first button', left: 'more.left', op: '>', right: 'bold.right' },
                        ],
                    },
                ],
            },
            // The toolbar under the fixed header, the page scrolled by 1000px (#1869).
            'rich-text-sticky': {
                composition: [
                    {
                        description: 'sticky-toolbar: the toolbar stops under the header while the text scrolls on',
                        parent: 'body',
                        children: {
                            header: '[data-test="rt-header"]',
                            host: 'section:not([hidden]) [data-test="rt-sticky"]',
                            toolbar: 'section:not([hidden]) [data-test="rt-sticky"] [data-part="toolbar"]',
                        },
                        relations: [
                            { description: 'the page has scrolled the editor up past the header', left: 'host.top', op: '<', right: 'header.bottom' },
                            { description: 'the toolbar at the offset, under the header', left: 'toolbar.top', op: '==', right: 'header.bottom', tolerance: 1 },
                            { description: 'the toolbar as wide as its editor', left: 'toolbar.width', op: '==', right: 'host.width', tolerance: 2 },
                        ],
                    },
                ],
            },
            // The shortcuts dialog (#1871): a name and its keys on one line, the keys after the name.
            'rich-text-shortcuts-open': {
                composition: [
                    {
                        description: 'a shortcut\'s keys are on its name\'s line, after it, inside the row',
                        parent: 'body',
                        children: {
                            panel: '.pdx-rt-shortcuts-dialog [role="dialog"]',
                            row: '.pdx-rt-shortcuts-dialog .pdx-rt-shortcuts-row',
                            name: '.pdx-rt-shortcuts-dialog .pdx-rt-shortcuts-row > dt',
                            keys: '.pdx-rt-shortcuts-dialog .pdx-rt-shortcuts-row > dd',
                        },
                        relations: [
                            { description: 'the row inside the dialog', left: 'row', op: 'contained-in', right: 'panel' },
                            { description: 'the keys inside the row', left: 'keys', op: 'contained-in', right: 'row' },
                            { description: 'the keys after the name', left: 'keys.left', op: '>', right: 'name.right' },
                            { description: 'on the name\'s line', left: 'keys.top', op: '<', right: 'name.bottom' },
                        ],
                    },
                    {
                        // The dialog gives the list its height; the groups must not spread to fill it.
                        description: 'a group ends where its list ends: no empty space before the next group',
                        parent: '.pdx-rt-shortcuts-dialog [role="dialog"]',
                        children: {
                            group: '.pdx-rt-shortcuts-dialog .pdx-rt-shortcuts-group:nth-child(1)',
                            list: '.pdx-rt-shortcuts-dialog .pdx-rt-shortcuts-group:nth-child(1) > dl',
                        },
                        relations: [
                            { description: 'the first group\'s bottom is its list\'s bottom', left: 'group.bottom', op: '==', right: 'list.bottom', tolerance: 2 },
                        ],
                    },
                ],
            },
        },
    },

    // ── Dim. 2: axe-core ──
    // role="toolbar"+aria-label are fine. The buttons are icon-only but they have aria-labels (toolbar.ts:140) → fine.
    // .pdx-rt-content is a role=textbox, so it needs a name: pdx-rich-text sets aria-label
    // on it (from label/placeholder, falling back to 'Rich text editor'). No disableRule.
    a11y: {
        scenarios: ['rich-text-basic', 'rich-text-menu', 'rich-text-panels', 'rich-text-table-grid', 'rich-text-colors',
            'rich-text-link-popover', 'rich-text-image-popover', 'rich-text-mentions', 'rich-text-find', 'rich-text-symbols',
            'rich-text-fullscreen', 'rich-text-toolbar-more', 'rich-text-sticky', 'rich-text-shortcuts-open',
            'rich-text-count', 'rich-text-image-upload', 'rich-text-source'],
    },

    // ── Dim. 3: style isolation ──
    // The target is the editable area: it has a geometric box (a full width, a fixed padding) → the width and radius drift
    // are measurable under hostile CSS. skipHeight: its height is CONTENT-DRIVEN (the min-height plus the sum of the
    // content, sensitive to the host's line-height) → not a clean invariant across platforms.
    // The width stays asserted as the immunity guarantee.
    isolation: {
        scenario: 'rich-text-basic',
        targets: [
            { selector: 'section:not([hidden]) [data-test="rt"] [data-part="input"]', tolerancePx: 10, skipHeight: true },
        ],
    },

    // ── Dim. 4: keyboard ──
    // The toolbar is a WAI-ARIA toolbar: one tab stop on its first button, arrows and
    // Home/End inside it, and the next Tab leaves into the editing area. With every button at
    // tabindex -1, Tab would go straight to the text and the toolbar would be mouse-only.
    // Then out of the text both ways: an editor that swallows every Tab and Shift+Tab, in a
    // list or not, traps the focus. Shift+Tab goes back to the toolbar's tab stop; Tab leaves the
    // element (nothing on the page follows it, so focus falls to the body).
    // The link button and Ctrl+K open the link popover with the focus in its address field, and Escape
    // gives the focus back to the text (#1697). The table and colour buttons open their panel from the
    // keyboard (#1696): ArrowDown or Enter, focus in the panel, the arrows across the size grid, Escape
    // back to the button.
    keyboard: [{
        scenario: 'rich-text-panels',
        steps: [
            { key: 'Tab', expectFocus: 'section:not([hidden]) [data-test="rt-panels"] .pdx-rt-toolbar-btn[data-command="toggleBold"]' },
            { key: 'ArrowRight', expectFocus: 'section:not([hidden]) [data-test="rt-panels"] .pdx-rt-toolbar-btn[data-panel="link"]' },
            { key: 'Enter', expectFocus: '.pdx-rt-link-form [name="href"]' },
            { key: 'Escape', expectFocus: 'section:not([hidden]) [data-test="rt-panels"] [data-part="input"]' },
            { key: 'Control+k', expectFocus: '.pdx-rt-link-form [name="href"]' },
            { key: 'Escape', expectFocus: 'section:not([hidden]) [data-test="rt-panels"] [data-part="input"]' },
            { key: 'Shift+Tab', expectFocus: 'section:not([hidden]) [data-test="rt-panels"] .pdx-rt-toolbar-btn[data-panel="link"]' },
            { key: 'ArrowRight', expectFocus: 'section:not([hidden]) [data-test="rt-panels"] .pdx-rt-toolbar-btn[data-panel="table"]' },
            { key: 'ArrowDown', expectFocus: '.pdx-rt-panel .pdx-rt-size-cell[aria-label="1 × 1"]' },
            { key: 'ArrowRight', expectFocus: '.pdx-rt-panel .pdx-rt-size-cell[aria-label="1 × 2"]' },
            { key: 'ArrowDown', expectFocus: '.pdx-rt-panel .pdx-rt-size-cell[aria-label="2 × 2"]' },
            {
                key: 'Escape',
                expectFocus: 'section:not([hidden]) [data-test="rt-panels"] .pdx-rt-toolbar-btn[data-panel="table"]',
                expectAttr: { selector: 'section:not([hidden]) [data-test="rt-panels"] .pdx-rt-toolbar-btn[data-panel="table"]', name: 'aria-expanded', value: 'false' },
            },
            { key: 'End', expectFocus: 'section:not([hidden]) [data-test="rt-panels"] .pdx-rt-toolbar-btn[data-panel="symbol"]' },
            { key: 'ArrowLeft', expectFocus: 'section:not([hidden]) [data-test="rt-panels"] .pdx-rt-toolbar-btn[data-panel="textColor"]' },
            { key: 'Enter', expectFocus: '.pdx-rt-panel .pdx-rt-swatch' },
            { key: 'Escape', expectFocus: 'section:not([hidden]) [data-test="rt-panels"] .pdx-rt-toolbar-btn[data-panel="textColor"]' },
            // The symbol panel (#1866): the focus in its search, ↓ into the grid, the arrows across it,
            // Enter inserts the character and gives the focus back to the text.
            { key: 'ArrowRight', expectFocus: 'section:not([hidden]) [data-test="rt-panels"] .pdx-rt-toolbar-btn[data-panel="symbol"]' },
            { key: 'Enter', expectFocus: '.pdx-rt-symbol-popover [name="symbolSearch"]' },
            { key: 'ArrowDown', expectFocus: '.pdx-rt-symbol-popover .pdx-rt-symbol[aria-label="Euro sign"]' },
            { key: 'ArrowRight', expectFocus: '.pdx-rt-symbol-popover .pdx-rt-symbol[aria-label="Pound sign"]' },
            { key: 'Enter', expectFocus: 'section:not([hidden]) [data-test="rt-panels"] [data-part="input"]' },
            // Opened again and closed with Escape: the focus goes back to the text.
            { key: 'Shift+Tab', expectFocus: 'section:not([hidden]) [data-test="rt-panels"] .pdx-rt-toolbar-btn[data-panel="symbol"]' },
            { key: 'Enter', expectFocus: '.pdx-rt-symbol-popover [name="symbolSearch"]' },
            { key: 'Escape', expectFocus: 'section:not([hidden]) [data-test="rt-panels"] [data-part="input"]' },
            { key: 'Shift+Tab', expectFocus: 'section:not([hidden]) [data-test="rt-panels"] .pdx-rt-toolbar-btn[data-panel="symbol"]' },
            { key: 'ArrowRight', expectFocus: 'section:not([hidden]) [data-test="rt-panels"] .pdx-rt-toolbar-btn[data-command="toggleBold"]' },
            { key: 'Tab', expectFocus: 'section:not([hidden]) [data-test="rt-panels"] [data-part="input"]' },
            { key: 'Shift+Tab', expectFocus: 'section:not([hidden]) [data-test="rt-panels"] .pdx-rt-toolbar-btn[data-command="toggleBold"]' },
            { key: 'Tab', expectFocus: 'section:not([hidden]) [data-test="rt-panels"] [data-part="input"]' },
            // Ctrl+F opens the find panel (#1864) with the focus in its field, and Escape gives it back.
            { key: 'Control+f', expectFocus: 'section:not([hidden]) [data-test="rt-panels"] .pdx-rt-find [name="find"]' },
            { key: 'Escape', expectFocus: 'section:not([hidden]) [data-test="rt-panels"] [data-part="input"]' },
            // `@ma` opens the mention suggestions (#1699): the text keeps the focus and points at the
            // active option, which ↓ moves; Escape closes the list. A trigger opens at the start of a
            // word, and the caret is right after the £ the symbol panel inserted: a space first.
            { key: 'Space', expectFocus: 'section:not([hidden]) [data-test="rt-panels"] [data-part="input"]' },
            { key: '@', expectFocus: 'section:not([hidden]) [data-test="rt-panels"] [data-part="input"]' },
            { key: 'm' },
            {
                key: 'a',
                expectActiveDescendant: { selector: 'section:not([hidden]) [data-test="rt-panels"] [data-part="input"]', target: '.pdx-rt-suggestions [role="option"]:nth-child(1)' },
            },
            {
                key: 'ArrowDown',
                expectFocus: 'section:not([hidden]) [data-test="rt-panels"] [data-part="input"]',
                expectActiveDescendant: { selector: 'section:not([hidden]) [data-test="rt-panels"] [data-part="input"]', target: '.pdx-rt-suggestions [role="option"]:nth-child(2)' },
            },
            { key: 'Escape', expectFocus: 'section:not([hidden]) [data-test="rt-panels"] [data-part="input"]' },
            // With the list open, Tab would pick a suggestion and keep the focus: leaving proves it closed.
            { key: 'Tab', expectFocus: 'body' },
        ],
    }, {
        // The More menu (#1869), in 360px: End reaches it after the buttons the row shows, Enter opens
        // it on its first item, and ↓ walks every hidden item that can run, in the toolbar's order;
        // the ones that cannot (outdent on a paragraph with no indent, #1855; undo and redo with nothing to
        // undo) are there and unavailable, and the arrows pass them, as in every menu of the library. The
        // twenty-third item, the shortcuts dialog (#1871), is the last (the video button, #1872, is the thirteenth); ↓ wraps. Escape gives the focus back to the More button, a
        // menu item of it opens its own menu from there, and Tab leaves the toolbar for the text.
        scenario: 'rich-text-toolbar-more',
        steps: [
            { key: 'Tab', expectFocus: 'section:not([hidden]) [data-test="rt-more"] .pdx-rt-toolbar-btn[data-command="toggleBold"]' },
            { key: 'End', expectFocus: 'section:not([hidden]) [data-test="rt-more"] [data-menu="more"]' },
            {
                key: 'Enter',
                expectFocus: `${MORE_MENU} [role="menuitem"]:nth-child(1)`,
                expectAttr: { selector: 'section:not([hidden]) [data-test="rt-more"] [data-menu="more"]', name: 'aria-expanded', value: 'true' },
            },
            { key: 'ArrowDown', expectFocus: `${MORE_MENU} [role="menuitem"]:nth-child(2)` },
            { key: 'ArrowDown', expectFocus: `${MORE_MENU} [role="menuitem"]:nth-child(3)` },
            { key: 'ArrowDown', expectFocus: `${MORE_MENU} [role="menuitem"]:nth-child(4)` },
            { key: 'ArrowDown', expectFocus: `${MORE_MENU} [role="menuitem"]:nth-child(5)` },
            { key: 'ArrowDown', expectFocus: `${MORE_MENU} [role="menuitem"]:nth-child(6)` },
            { key: 'ArrowDown', expectFocus: `${MORE_MENU} [role="menuitem"]:nth-child(7)` },
            {
                key: 'ArrowDown',
                expectFocus: `${MORE_MENU} [role="menuitem"]:nth-child(9)`,
                expectAttr: { selector: `${MORE_MENU} [role="menuitem"]:nth-child(8)`, name: 'aria-disabled', value: 'true' },
            },
            { key: 'ArrowDown', expectFocus: `${MORE_MENU} [role="menuitem"]:nth-child(10)` },
            { key: 'ArrowDown', expectFocus: `${MORE_MENU} [role="menuitem"]:nth-child(11)` },
            { key: 'ArrowDown', expectFocus: `${MORE_MENU} [role="menuitem"]:nth-child(12)` },
            { key: 'ArrowDown', expectFocus: `${MORE_MENU} [role="menuitem"]:nth-child(13)` },
            { key: 'ArrowDown', expectFocus: `${MORE_MENU} [role="menuitem"]:nth-child(14)` },
            { key: 'ArrowDown', expectFocus: `${MORE_MENU} [role="menuitem"]:nth-child(15)` },
            { key: 'ArrowDown', expectFocus: `${MORE_MENU} [role="menuitem"]:nth-child(16)` },
            {
                key: 'ArrowDown',
                expectFocus: `${MORE_MENU} [role="menuitem"]:nth-child(19)`,
                expectAttr: { selector: `${MORE_MENU} [role="menuitem"]:nth-child(18)`, name: 'aria-disabled', value: 'true' },
            },
            { key: 'ArrowDown', expectFocus: `${MORE_MENU} [role="menuitem"]:nth-child(20)` },
            { key: 'ArrowDown', expectFocus: `${MORE_MENU} [role="menuitem"]:nth-child(21)` },
            { key: 'ArrowDown', expectFocus: `${MORE_MENU} [role="menuitem"]:nth-child(22)` },
            { key: 'ArrowDown', expectFocus: `${MORE_MENU} [role="menuitem"]:nth-child(23):last-child` },
            { key: 'ArrowDown', expectFocus: `${MORE_MENU} [role="menuitem"]:nth-child(1)` },
            {
                key: 'Escape',
                expectFocus: 'section:not([hidden]) [data-test="rt-more"] [data-menu="more"]',
                expectAttr: { selector: 'section:not([hidden]) [data-test="rt-more"] [data-menu="more"]', name: 'aria-expanded', value: 'false' },
            },
            // ↓ opens it too; Enter on its first item, Font size (#1863), opens the size menu from the More
            // button, on its checked choice, Normal: a radio menu opens on the current one (#1855).
            { key: 'ArrowDown', expectFocus: `${MORE_MENU} [role="menuitem"]:nth-child(1)` },
            {
                key: 'Enter',
                expectFocus: '.pdx-rt-menu[role="menu"] [role="menuitemradio"][aria-checked="true"]:nth-child(2):has(pdx-icon[name="text-size"])',
                expectAttr: { selector: 'section:not([hidden]) [data-test="rt-more"] [data-menu="more"]', name: 'aria-expanded', value: 'true' },
            },
            { key: 'Escape', expectFocus: 'section:not([hidden]) [data-test="rt-more"] [data-menu="more"]' },
            { key: 'Tab', expectFocus: 'section:not([hidden]) [data-test="rt-more"] [data-part="input"]' },
        ],
    }, {
        // The keyboard shortcuts dialog (#1871): Alt+0 in the text opens it with the focus inside, Tab
        // stays inside (its close button is its only stop), and Escape closes it and gives the focus
        // back to the text.
        scenario: 'rich-text-shortcuts',
        steps: [
            { key: 'Tab', expectFocus: 'section:not([hidden]) [data-test="rt-shortcuts"] .pdx-rt-toolbar-btn[data-command="toggleBold"]' },
            { key: 'Tab', expectFocus: 'section:not([hidden]) [data-test="rt-shortcuts"] [data-part="input"]' },
            { key: 'Alt+0', expectFocus: '.pdx-rt-shortcuts-dialog [data-part="close"]' },
            { key: 'Tab', expectFocus: '.pdx-rt-shortcuts-dialog [data-part="close"]' },
            { key: 'Shift+Tab', expectFocus: '.pdx-rt-shortcuts-dialog [data-part="close"]' },
            { key: 'Escape', expectFocus: 'section:not([hidden]) [data-test="rt-shortcuts"] [data-part="input"]' },
        ],
    }],

    // ── Dim. 5: visual regression (Docker) ──
    // One scenario: the whole layout (the toolbar plus the editor with fixed content) per theme.
    // A MASK on the editable area: the contenteditable caret blinks → not deterministic.
    // Of the two popovers (#1697) only the image one: it holds every part the link one has but
    // Remove — field, refusal in the danger ink, checkbox, primary and ghost buttons. The popover is
    // fixed and, with material's taller inputs, runs past the section: it is shot in the viewport.
    visual: {
        scenarios: ['rich-text-basic', 'rich-text-menu', 'rich-text-table-grid', 'rich-text-colors',
            'rich-text-image-popover', 'rich-text-mentions', 'rich-text-find', 'rich-text-symbols', 'rich-text-fullscreen',
            // The full toolbar in 360px, its More button at the end of the row (#1869).
            'rich-text-toolbar-more',
            // The character count, within the limit and past it (#1865).
            'rich-text-count',
            // The keyboard shortcuts dialog (#1871).
            'rich-text-shortcuts-open',
            // The image popover's Upload tab with a provider, both refusals shown (#1712).
            'rich-text-image-upload',
            // A table with a merged cell, column widths, a row header and a cell background (#1862).
            'rich-text-table-merged',
            // Size, font and line height from the theme (#1863).
            'rich-text-fonts',
            // The editable HTML source view, open (#1867).
            'rich-text-source'],
        // The suggestions (#1699) are fixed against the viewport, as the popovers are, and so is the
        // editor in fullscreen (#1868) and the shortcuts dialog (#1871).
        viewportScenarios: ['rich-text-image-popover', 'rich-text-mentions', 'rich-text-symbols', 'rich-text-fullscreen',
            'rich-text-shortcuts-open', 'rich-text-image-upload'],
        // Not on the mentions scenario: its suggestion list overlaps the text, and a mask would hide the
        // names; the runner shoots with `caret: 'hide'`, which is what the caret needs.
        mask: ['section:not([hidden]) [data-test="rt"] [data-part="input"]'],
    },
};

export default richText;
