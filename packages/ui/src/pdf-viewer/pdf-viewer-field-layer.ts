// pdx-pdf-viewer's signature fields on the pages (#1714): a layer over each page's box holds its
// fields, placed from their rects in points at the scale and turn the pages are laid out at. In the
// design mode a field is an item that pdf-viewer-field-design.ts moves and resizes; in the sign mode it
// is a button the signer opens (a signature, initials, the date) or a text field they type in. The
// layer is the page box's for as long as the document is open: a page that is not drawn keeps its
// fields, so a signer is taken to one wherever it is.
import type { Pages } from './pdf-viewer-pages';
import { fieldToScreen, isFilled, type PdfField, type PdfFieldKind, type PdfFieldValue } from './pdf-viewer-fields';

/** What the viewer is for: reading, placing fields (`design`), or filling them in (`sign`). */
export type PdfViewerMode = 'view' | 'design' | 'sign';

export interface FieldLayerOptions {
    pages: Pages;
    /** A field's accessible name, with what it holds. */
    name: (field: PdfField, value: PdfFieldValue | undefined) => string;
    /** The words an empty field shows: its kind. */
    kindLabel: (kind: PdfFieldKind) => string;
    /** In the sign mode, a signature, initials or date field is opened. */
    activate: (field: PdfField) => void;
    /** In the sign mode, a text field's text changed. */
    typed: (field: PdfField, text: string) => void;
}

export interface FieldLayer {
    /** Shows `fields` as `mode` wants them, holding `values`; in the view mode, none. */
    show(fields: readonly PdfField[], mode: PdfViewerMode, values: ReadonlyMap<string, PdfFieldValue>): void;
    /** Places page `n`'s fields again, as its box was laid out anew. */
    place(n: number): void;
    /** A field's element, while it is shown. */
    element(id: string): HTMLElement | null;
    /** The fields shown on page `n`, each with its element. */
    onPage(n: number): { field: PdfField; el: HTMLElement }[];
    /** Page `n`'s layer, made when first asked for. */
    layer(n: number): HTMLElement | null;
    destroy(): void;
}

interface Shown {
    field: PdfField;
    el: HTMLElement;
    content: HTMLElement;
}

export function createFieldLayer(o: FieldLayerOptions): FieldLayer {
    const layers = new Map<number, HTMLElement>();
    const shown = new Map<string, Shown>();
    let mode: PdfViewerMode = 'view';

    function layer(n: number): HTMLElement | null {
        let el = layers.get(n);
        if (el) return el;
        const box = o.pages.box(n);
        if (!box) return null;
        el = document.createElement('div');
        el.className = 'pdx-pdf-viewer-fields';
        el.setAttribute('data-part', 'fieldLayer');
        el.addEventListener('click', onClick);
        el.addEventListener('keydown', onKeydown);
        el.addEventListener('input', onInput);
        box.appendChild(el);
        layers.set(n, el);
        return el;
    }

    const shownOf = (target: EventTarget | null): Shown | null => {
        const el = (target as HTMLElement | null)?.closest?.<HTMLElement>('[data-field]');
        return el ? shown.get(el.dataset.field!) ?? null : null;
    };

    // The sign mode's buttons: a press or Enter or Space opens the field; a text field is typed in.
    function onClick(e: Event): void {
        const s = shownOf(e.target);
        if (mode !== 'sign' || !s || s.field.kind === 'text') return;
        o.activate(s.field);
    }
    function onKeydown(e: KeyboardEvent): void {
        const s = shownOf(e.target);
        if (mode !== 'sign' || !s || s.field.kind === 'text' || e.target !== s.el) return;
        if (e.key !== 'Enter' && e.key !== ' ') return;
        e.preventDefault();
        o.activate(s.field);
    }
    function onInput(e: Event): void {
        const s = shownOf(e.target);
        if (mode === 'sign' && s && s.field.kind === 'text') o.typed(s.field, (e.target as HTMLInputElement).value);
    }

    /** The field's content: what it holds, or the words of its kind; a text field to type in, when signing. */
    function fill(s: Shown, value: PdfFieldValue | undefined): void {
        const { field, content } = s;
        if (mode === 'sign' && field.kind === 'text') {
            let input = content.querySelector('input');
            if (!input) {
                input = document.createElement('input');
                input.type = 'text';
                input.className = 'pdx-pdf-viewer-field-input';
                content.replaceChildren(input);
            }
            input.setAttribute('aria-label', o.name(field, value));
            input.required = field.required;
            if (document.activeElement !== input) input.value = value?.text ?? '';
            return;
        }
        if (value?.image) {
            const img = document.createElement('img');
            img.src = value.image;
            img.alt = '';
            img.className = 'pdx-pdf-viewer-field-image';
            content.replaceChildren(img);
        } else {
            content.textContent = value?.text || o.kindLabel(field.kind);
        }
    }

    function build(field: PdfField): Shown {
        const el = document.createElement('div');
        el.className = 'pdx-pdf-viewer-field';
        el.setAttribute('data-part', 'field');
        el.dataset.field = field.id;
        const content = document.createElement('span');
        content.className = 'pdx-pdf-viewer-field-content';
        el.appendChild(content);
        return { field, el, content };
    }

    function dress(s: Shown, value: PdfFieldValue | undefined): void {
        const { field, el } = s;
        el.dataset.kind = field.kind;
        el.toggleAttribute('data-required', field.required);
        el.toggleAttribute('data-filled', isFilled(value));
        if (field.assignee) el.dataset.assignee = field.assignee;
        else delete el.dataset.assignee;
        const button = mode === 'sign' && field.kind !== 'text';
        if (button) {
            el.setAttribute('role', 'button');
            el.tabIndex = 0;
            el.setAttribute('aria-label', o.name(field, value));
        } else if (mode === 'sign') {
            el.removeAttribute('role');
            el.removeAttribute('tabindex');
            el.removeAttribute('aria-label');
        } else {
            // Designing: the item's focus and its words are the transformable's; its name is the field's.
            el.removeAttribute('role');
            el.setAttribute('aria-label', o.name(field, value));
        }
        fill(s, value);
    }

    function placeOne(s: Shown): void {
        const n = s.field.page;
        const { scale, rotation } = o.pages.view();
        const r = fieldToScreen(s.field.rect, o.pages.size(n), scale, rotation);
        const st = s.el.style;
        st.left = `${r.x}px`;
        st.top = `${r.y}px`;
        st.width = `${r.width}px`;
        st.height = `${r.height}px`;
        // The content reads as the page does: turned with it, at the field's unturned size.
        const turned = rotation % 180 !== 0;
        const c = s.content.style;
        c.width = `${turned ? r.height : r.width}px`;
        c.height = `${turned ? r.width : r.height}px`;
        c.transform = rotation ? `translate(-50%, -50%) rotate(${rotation}deg)` : 'translate(-50%, -50%)';
        c.fontSize = `${Math.max(8, Math.min(14, (turned ? r.width : r.height) * 0.45))}px`;
    }

    return {
        show(fields, nextMode, values) {
            mode = nextMode;
            const keep = new Set(nextMode === 'view' ? [] : fields.map((f) => f.id));
            for (const [id, s] of shown) {
                if (!keep.has(id)) { s.el.remove(); shown.delete(id); }
            }
            for (const l of layers.values()) l.dataset.mode = nextMode;
            if (nextMode === 'view') return;
            for (const field of fields) {
                const host = layer(field.page);
                if (!host) continue;
                let s = shown.get(field.id);
                if (!s || s.field.page !== field.page) {
                    s?.el.remove();
                    s = build(field);
                    shown.set(field.id, s);
                }
                s.field = field;
                if (s.el.parentElement !== host) host.appendChild(s.el);
                host.dataset.mode = nextMode;
                dress(s, values.get(field.id));
                placeOne(s);
            }
        },
        place(n) {
            for (const s of shown.values()) if (s.field.page === n) placeOne(s);
        },
        element: (id) => shown.get(id)?.el ?? null,
        onPage: (n) => [...shown.values()].filter((s) => s.field.page === n).map(({ field, el }) => ({ field, el })),
        layer,
        destroy() {
            for (const l of layers.values()) l.remove();
            layers.clear();
            shown.clear();
        },
    };
}
