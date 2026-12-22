/**
 * MANIFEST — pdx-image-editor (#1713)
 *
 * Derived from:
 *  - source: packages/ui/src/image-editor/pdx-image-editor.pdx
 *      <pdx-image-editor tool zoom aspect crop-shape readonly>  (.src set in script)
 *        <div data-part="toolbar" role="toolbar">
 *          <button data-part="toolButton" data-tool="crop|rotate|flip|resize|adjust|filter|annotate|redact" aria-pressed/>…
 *          <button data-part="undoButton|redoButton"/> <button data-part="zoomOutButton"/> <span data-part="zoomValue"/>
 *          <button data-part="zoomInButton|fitButton"/> <button data-part="resetButton"/>
 *        </div>
 *        <div data-part="stage"> <canvas data-part="canvas" role="img" tabindex="0"/> <div data-part="crop"/> (cropping) </div>
 *        <div data-part="panel" role="group"> the open tool's controls, a view of its own (image-editor-*.pdx):
 *          adjust: <pdx-slider data-part="adjustSlider" data-adjust="…"/> ×10, filter: <div data-part="filterList"
 *          role="listbox"> <button data-part="filterOption" role="option" data-filter="…"/>… </div> </div>
 *  - CSS: packages/design/src/components/image-editor.css
 *      the host is a size container: under 37.5rem the stage comes first, then the toolbar, then the panel.
 *
 * The image is drawn by each scenario's setup: a 400 × 200 PNG of four coloured quadrants, made in the
 * page, so no file is served and the pixels are the same on every machine.
 */
import type { ComponentManifest } from './_types';

const IE = 'section:not([hidden]) [data-test="ie"]';

/** Give the scenario's editor its image, and wait until it is read and drawn. */
const IMAGE = `
    const el = document.querySelector('${IE}');
    const c = document.createElement('canvas');
    c.width = 400; c.height = 200;
    const g = c.getContext('2d');
    for (const [fill, x, y] of [['#d33', 0, 0], ['#2a2', 200, 0], ['#33c', 0, 100], ['#db2', 200, 100]]) { g.fillStyle = fill; g.fillRect(x, y, 200, 100); }
    const loaded = new Promise((r) => el.addEventListener('pdx-load', r, { once: true }));
    el.src = await new Promise((r) => c.toBlob(r, 'image/png'));
    await loaded;
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));`;

export const imageEditor: ComponentManifest = {
    name: 'image-editor',
    tag: 'pdx-image-editor',
    tier: '2A',
    status: 'wip',
    imports: ['@pdxui/ui/image-editor'],

    scenarios: [
        {
            id: 'image-editor-default',
            title: 'Image editor — the image fitted, every tool offered',
            // 800 px: the eight tools, the history, the zoom and Reset fill ~741 px of one row in
            // material, so a narrower page wraps Reset — by design, but then the isolation run would
            // measure the host's border on this wrapper narrowing the row, not a leak (#1859).
            html: `
                <div style="padding: 8px; max-width: 800px;">
                    <pdx-image-editor data-test="ie" label="Product photo" style="block-size: 420px"></pdx-image-editor>
                </div>`,
            setup: IMAGE,
        },
        {
            id: 'image-editor-crop',
            title: 'Image editor — cropping, locked square with a round guide',
            html: `
                <div style="padding: 8px; max-width: 760px;">
                    <pdx-image-editor data-test="ie" label="Avatar" tool="crop" crop-shape="circle" style="block-size: 420px"></pdx-image-editor>
                </div>`,
            setup: `${IMAGE}
    await new Promise((r) => {
        const placed = () => { if (el.querySelector('[data-part="crop"]')) r(); else requestAnimationFrame(placed); };
        placed();
    });`,
        },
        {
            id: 'image-editor-narrow',
            title: 'Image editor — 390 px wide: the toolbar under the image, the rotate panel docked',
            html: `
                <div style="padding: 8px; width: 390px; box-sizing: border-box;">
                    <pdx-image-editor data-test="ie" label="Receipt" tool="rotate" style="block-size: 520px"></pdx-image-editor>
                </div>`,
            setup: IMAGE,
        },
        {
            id: 'image-editor-adjust',
            title: 'Image editor — the adjust panel open, brightness and saturation moved (#1857)',
            html: `
                <div style="padding: 8px; max-width: 760px;">
                    <pdx-image-editor data-test="ie" label="Product photo" tool="adjust" style="block-size: 480px"></pdx-image-editor>
                </div>`,
            setup: `${IMAGE}
    el.edits = { ...el.edits, adjust: { brightness: 20, saturation: -40 } };
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));`,
        },
        {
            id: 'image-editor-filter',
            title: 'Image editor — the filter panel open, sepia chosen (#1857)',
            html: `
                <div style="padding: 8px; max-width: 760px;">
                    <pdx-image-editor data-test="ie" label="Product photo" tool="filter" style="block-size: 480px"></pdx-image-editor>
                </div>`,
            setup: `${IMAGE}
    el.edits = { ...el.edits, filter: 'sepia' };
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));`,
        },
        {
            id: 'image-editor-annotate',
            title: 'Image editor — the annotate panel open, four annotations, the rectangle selected (#1858)',
            html: `
                <div style="padding: 8px; max-width: 760px;">
                    <pdx-image-editor data-test="ie" label="Screenshot" style="block-size: 480px"></pdx-image-editor>
                </div>`,
            setup: `${IMAGE}
    // Open the tool from its rendered toolbar. The image can finish decoding
    // before either the named glyphs or the optional panel has arrived.
    await customElements.whenDefined('pdx-image-editor-annotate-panel');
    await new Promise((resolve) => {
        const ready = () => {
            const buttons = el.querySelectorAll('[data-tool]');
            if (buttons.length && [...buttons].every((b) => b.querySelector('svg'))) resolve();
            else requestAnimationFrame(ready);
        };
        ready();
    });
    el.querySelector('[data-tool="annotate"]').click();
    const stroke = { stroke: '#111111', strokeWidth: 4 };
    el.edits = { ...el.edits, annotations: [
        { id: 'box', kind: 'rect', x: 40, y: 30, width: 120, height: 60, rotation: 0, fill: null, ...stroke },
        { id: 'ring', kind: 'ellipse', x: 240, y: 120, width: 110, height: 60, rotation: 0, fill: '#ffffff', ...stroke },
        { id: 'arrow', kind: 'arrow', x1: 190, y1: 60, x2: 260, y2: 120, ...stroke },
        { id: 'note', kind: 'text', x: 40, y: 130, width: 120, height: 30, rotation: 0, text: 'Check', color: '#111111', fontSize: 24, fontFamily: 'sans-serif', bold: true },
    ] };
    await new Promise((r) => {
        const placed = () => { if (el.querySelectorAll('[data-part="annotation"]').length === 4) r(); else requestAnimationFrame(placed); };
        placed();
    });
    // Selected from the keyboard, as a person would: right then left, back where it was.
    const box = el.querySelector('[data-part="annotation"][data-id="box"]');
    box.focus();
    for (const key of ['ArrowRight', 'ArrowLeft']) box.dispatchEvent(new KeyboardEvent('keydown', { key, code: key, bubbles: true, cancelable: true }));
    box.blur();
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));`,
        },
        {
            id: 'image-editor-redact',
            title: 'Image editor — the redact panel open, a filled and a pixelated region, the filled one selected (#1859)',
            html: `
                <div style="padding: 8px; max-width: 760px;">
                    <pdx-image-editor data-test="ie" label="Screenshot" tool="redact" style="block-size: 480px"></pdx-image-editor>
                </div>`,
            setup: `${IMAGE}
    el.edits = { ...el.edits, redactions: [
        { id: 'name', mode: 'fill', x: 40, y: 30, width: 140, height: 40 },
        { id: 'face', mode: 'pixelate', x: 160, y: 80, width: 120, height: 90 },
    ] };
    await new Promise((r) => {
        const placed = () => { if (el.querySelectorAll('[data-part="redaction"]').length === 2) r(); else requestAnimationFrame(placed); };
        placed();
    });
    // Selected from the keyboard, as a person would: right then left, back where it was.
    const name = el.querySelector('[data-part="redaction"][data-id="name"]');
    name.focus();
    for (const key of ['ArrowRight', 'ArrowLeft']) name.dispatchEvent(new KeyboardEvent('keydown', { key, code: key, bubbles: true, cancelable: true }));
    name.blur();
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));`,
        },
    ],

    contracts: {
        scenarios: {
            'image-editor-default': {
                standalone: [
                    {
                        selector: `${IE} [data-part="stage"]`,
                        description: 'the stage keeps room for the image',
                        height: { op: '>=', value: 128 },
                    },
                    {
                        selector: `${IE} [data-part="toolButton"][data-tool="crop"]`,
                        description: 'a tool button is a touch target',
                        height: { op: '>=', value: 24 },
                    },
                ],
                composition: [
                    {
                        description: 'the toolbar sits above the image, and the canvas fills the stage',
                        parent: 'body',
                        children: {
                            toolbar: `${IE} [data-part="toolbar"]`,
                            stage: `${IE} [data-part="stage"]`,
                            canvas: `${IE} [data-part="canvas"]`,
                        },
                        relations: [
                            { description: 'toolbar.bottom <= stage.top', left: 'toolbar.bottom', op: '<=', right: 'stage.top' },
                            { description: 'canvas width ≈ stage width', left: 'canvas.width', op: '>=', right: 'stage.width', tolerance: 2 },
                            { description: 'canvas height ≈ stage height', left: 'canvas.height', op: '>=', right: 'stage.height', tolerance: 2 },
                        ],
                    },
                ],
            },
            'image-editor-crop': {
                composition: [
                    {
                        description: 'the crop box lies on the stage, and is square',
                        parent: 'body',
                        children: {
                            stage: `${IE} [data-part="stage"]`,
                            crop: `${IE} [data-part="crop"]`,
                        },
                        relations: [
                            { description: 'crop.left >= stage.left', left: 'crop.left', op: '>=', right: 'stage.left' },
                            { description: 'crop.right <= stage.right', left: 'crop.right', op: '<=', right: 'stage.right' },
                            { description: 'crop.width ≈ crop.height', left: 'crop.width', op: '==', right: 'crop.height', tolerance: 1 },
                        ],
                    },
                ],
            },
            'image-editor-narrow': {
                standalone: [
                    {
                        // The straighten slider is a flex item of a field that sized to its content:
                        // docked, it shrank to nothing and its thumb lay over the value.
                        selector: `${IE} [data-part="straightenSlider"] [data-part="track"]`,
                        description: 'the docked straighten slider keeps a track to drag along',
                        width: { op: '>=', value: 120 },
                    },
                    {
                        // One strip that scrolls sideways, not two rows that split the zoom group.
                        selector: `${IE} [data-part="toolbar"]`,
                        description: 'the narrow toolbar is one row',
                        height: { op: '<=', value: 60 },
                    },
                ],
                composition: [
                    {
                        description: 'under 600 px: the image, then the toolbar, then the panel docked at the bottom',
                        parent: 'body',
                        children: {
                            host: IE,
                            toolbar: `${IE} [data-part="toolbar"]`,
                            stage: `${IE} [data-part="stage"]`,
                            panel: `${IE} [data-part="panel"]`,
                        },
                        relations: [
                            { description: 'stage.bottom <= toolbar.top', left: 'stage.bottom', op: '<=', right: 'toolbar.top' },
                            { description: 'toolbar.bottom <= panel.top', left: 'toolbar.bottom', op: '<=', right: 'panel.top' },
                            { description: 'panel.bottom ≈ host.bottom', left: 'panel.bottom', op: '>=', right: 'host.bottom', tolerance: 1 },
                        ],
                    },
                ],
            },
            'image-editor-adjust': {
                standalone: [
                    {
                        selector: `${IE} [data-part="adjustSlider"][data-adjust="vignette"] [data-part="track"]`,
                        description: 'an adjustment slider keeps a track to drag along',
                        width: { op: '>=', value: 96 },
                    },
                    {
                        // Ten sliders do not push the image out: the panel scrolls past a few rows.
                        selector: `${IE} [data-part="stage"]`,
                        description: 'the stage keeps room for the image with the adjust panel open',
                        height: { op: '>=', value: 160 },
                    },
                ],
                composition: [
                    {
                        description: 'the adjust panel lies under the stage, inside the editor',
                        parent: 'body',
                        children: {
                            host: IE,
                            stage: `${IE} [data-part="stage"]`,
                            panel: `${IE} [data-part="panel"]`,
                        },
                        relations: [
                            { description: 'stage.bottom <= panel.top', left: 'stage.bottom', op: '<=', right: 'panel.top' },
                            { description: 'panel.bottom <= host.bottom', left: 'panel.bottom', op: '<=', right: 'host.bottom', tolerance: 1 },
                        ],
                    },
                ],
            },
            'image-editor-filter': {
                standalone: [
                    {
                        selector: `${IE} [data-part="filterOption"][data-filter="sepia"]`,
                        description: 'a preset is a touch target',
                        height: { op: '>=', value: 44 },
                        width: { op: '>=', value: 44 },
                    },
                    {
                        // One strip that scrolls sideways, not rows that push the image out.
                        selector: `${IE} [data-part="filterList"]`,
                        description: 'the presets are one row',
                        height: { op: '<=', value: 140 },
                    },
                ],
            },
            'image-editor-annotate': {
                standalone: [
                    {
                        selector: `${IE} [data-part="annotateKind"][data-kind="arrow"]`,
                        description: 'a kind is a touch target',
                        height: { op: '>=', value: 24 },
                        width: { op: '>=', value: 24 },
                    },
                    {
                        // The kinds and the properties do not push the image out: the panel scrolls.
                        selector: `${IE} [data-part="stage"]`,
                        description: 'the stage keeps room for the image with the annotate panel open',
                        height: { op: '>=', value: 160 },
                    },
                    {
                        // Selected, the rectangle shows its properties: the angle among them.
                        selector: `${IE} [data-part="annotateAngle"]`,
                        description: 'the selected rectangle offers its angle field',
                        width: { op: '>=', value: 40 },
                    },
                ],
                composition: [
                    {
                        description: 'the panel lies under the stage, the selected annotation on the image',
                        parent: 'body',
                        children: {
                            host: IE,
                            stage: `${IE} [data-part="stage"]`,
                            panel: `${IE} [data-part="panel"]`,
                            box: `${IE} [data-part="annotation"][data-id="box"]`,
                        },
                        relations: [
                            { description: 'stage.bottom <= panel.top', left: 'stage.bottom', op: '<=', right: 'panel.top' },
                            { description: 'panel.bottom <= host.bottom', left: 'panel.bottom', op: '<=', right: 'host.bottom', tolerance: 1 },
                            { description: 'box.left >= stage.left', left: 'box.left', op: '>=', right: 'stage.left' },
                            { description: 'box.bottom <= stage.bottom', left: 'box.bottom', op: '<=', right: 'stage.bottom' },
                        ],
                    },
                ],
            },
            'image-editor-redact': {
                standalone: [
                    {
                        selector: `${IE} [data-part="redactMode"][data-mode="pixelate"]`,
                        description: 'a mode is a touch target',
                        height: { op: '>=', value: 24 },
                        width: { op: '>=', value: 24 },
                    },
                    {
                        // Selected, the region can be deleted from the panel.
                        selector: `${IE} [data-part="redactDelete"]`,
                        description: 'the selected region offers Delete',
                        height: { op: '>=', value: 24 },
                    },
                ],
                composition: [
                    {
                        description: 'the panel lies under the stage, each region on the image',
                        parent: 'body',
                        children: {
                            host: IE,
                            stage: `${IE} [data-part="stage"]`,
                            panel: `${IE} [data-part="panel"]`,
                            name: `${IE} [data-part="redaction"][data-id="name"]`,
                            face: `${IE} [data-part="redaction"][data-id="face"]`,
                        },
                        relations: [
                            { description: 'stage.bottom <= panel.top', left: 'stage.bottom', op: '<=', right: 'panel.top' },
                            { description: 'panel.bottom <= host.bottom', left: 'panel.bottom', op: '<=', right: 'host.bottom', tolerance: 1 },
                            { description: 'name.left >= stage.left', left: 'name.left', op: '>=', right: 'stage.left' },
                            { description: 'face.bottom <= stage.bottom', left: 'face.bottom', op: '<=', right: 'stage.bottom' },
                            { description: 'name.top < face.top', left: 'name.top', op: '<', right: 'face.top' },
                        ],
                    },
                ],
            },
        },
    },

    // ── Dim. 2: axe-core ── the toolbar and its buttons named, the image named by its label, the
    //    sliders and the presets' listbox named.
    a11y: {
        scenarios: ['image-editor-default', 'image-editor-crop', 'image-editor-narrow', 'image-editor-adjust', 'image-editor-filter', 'image-editor-annotate', 'image-editor-redact'],
    },

    // ── Dim. 3: style isolation ──
    isolation: {
        scenario: 'image-editor-default',
        targets: [
            { selector: `${IE} [data-part="stage"]`, tolerancePx: 12 },
            { selector: `${IE} [data-part="toolbar"]`, tolerancePx: 12 },
        ],
    },

    // ── Dim. 4: keyboard ── the toolbar is one tab stop, the arrows move in it, then the image.
    keyboard: {
        scenario: 'image-editor-default',
        steps: [
            { key: 'Tab', expectFocus: '[data-test="ie"] [data-part="toolButton"][data-tool="crop"]' },
            { key: 'ArrowRight', expectFocus: '[data-test="ie"] [data-part="toolButton"][data-tool="rotate"]' },
            { key: 'Tab', expectFocus: '[data-test="ie"] [data-part="canvas"]' },
        ],
    },

    // ── Dim. 5: visual regression (Docker) ──
    visual: {
        scenarios: ['image-editor-default', 'image-editor-crop', 'image-editor-narrow', 'image-editor-adjust', 'image-editor-filter', 'image-editor-annotate', 'image-editor-redact'],
    },
};

export default imageEditor;
