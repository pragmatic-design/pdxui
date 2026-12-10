// pdx-pdf-viewer's design mode (#1714): the fields of each page are items of core's createTransformable,
// on the page's field layer, moved and resized with the pointer and the keyboard and kept inside the
// page. Loaded only when the viewer is put in the design mode, as pdx-dialog loads its floating
// (dialog-floating.ts): a viewer that only shows or signs a document does not carry the transformable.
import { createTransformable, effect, type Transformable, type TransformChange, type TransformableA11yOptions } from '@pdxui/core';
import '@pdxui/design/components/transformable.css';
import type { Pages } from './pdf-viewer-pages';
import type { FieldLayer } from './pdf-viewer-field-layer';
import { screenToField, type PdfFieldRect } from './pdf-viewer-fields';

export interface FieldDesignOptions {
    pages: Pages;
    fields: FieldLayer;
    /** Rects the author moved or resized to, in points, by field id. */
    commit: (rects: Map<string, PdfFieldRect>) => void;
    /** Fields the author removed (Delete or Backspace on them). */
    remove: (ids: string[]) => void;
    /** The field selected, or null. */
    selected: (id: string | null) => void;
    a11y: TransformableA11yOptions;
}

export interface FieldDesign {
    /** Takes in the fields the layer shows now: new ones become items, gone ones leave, the others are placed. */
    sync(pageCount: number): void;
    /** Selects a field and gives it the focus. */
    select(id: string): void;
    destroy(): void;
}

export function startFieldDesign(o: FieldDesignOptions): FieldDesign {
    /** One transformable per page that has had a field. */
    const surfaces = new Map<number, Transformable>();
    /** Each item, and the page it is on. */
    const items = new Map<HTMLElement, number>();
    const stops: (() => void)[] = [];
    let selectedOn: number | null = null;

    const idOf = (el: HTMLElement) => el.dataset.field!;
    const screenRect = (el: HTMLElement) => ({
        x: el.offsetLeft, y: el.offsetTop, width: el.offsetWidth, height: el.offsetHeight,
    });

    function surface(n: number): Transformable | null {
        let t = surfaces.get(n);
        if (t) return t;
        const layer = o.fields.layer(n);
        if (!layer) return null;
        const toPoints = (changes: TransformChange[]) => {
            const { scale, rotation } = o.pages.view();
            return new Map(changes.map((c) => [idOf(c.item), screenToField(c.rect, o.pages.size(n), scale, rotation)]));
        };
        t = createTransformable(layer, {
            bounds: 'surface',
            minSize: { width: 12, height: 10 },
            a11y: o.a11y,
            // The primitive writes no style: a gesture's frames are placed here, its end by the model.
            onChange(changes) {
                for (const c of changes) {
                    const st = c.item.style;
                    st.left = `${c.rect.x}px`; st.top = `${c.rect.y}px`;
                    st.width = `${c.rect.width}px`; st.height = `${c.rect.height}px`;
                }
            },
            onCommit: (changes) => o.commit(toPoints(changes)),
            onRemove: (removed) => o.remove(removed.map(idOf)),
        });
        const own = t;
        // One field is selected in the whole document: selecting on one page clears the others.
        stops.push(effect(() => {
            const sel = own.selection();
            if (sel.length) {
                selectedOn = n;
                for (const [m, other] of surfaces) if (m !== n) other.clearSelection();
                o.selected(idOf(sel[sel.length - 1]));
            } else if (selectedOn === n) {
                selectedOn = null;
                o.selected(null);
            }
        }));
        surfaces.set(n, t);
        return t;
    }

    return {
        sync(pageCount) {
            const now = new Set<HTMLElement>();
            for (let n = 1; n <= pageCount; n++) {
                const onPage = o.fields.onPage(n);
                if (onPage.length === 0 && !surfaces.has(n)) continue;
                const t = surface(n);
                if (!t) continue;
                for (const { el } of onPage) {
                    now.add(el);
                    if (items.get(el) === n) t.setRect(el, screenRect(el));
                    else {
                        if (items.has(el)) surfaces.get(items.get(el)!)?.remove(el);
                        t.add(el, screenRect(el));
                        items.set(el, n);
                    }
                }
            }
            for (const [el, n] of items) {
                if (!now.has(el)) { surfaces.get(n)?.remove(el); items.delete(el); }
            }
        },
        select(id) {
            for (const [el, n] of items) {
                if (idOf(el) !== id) continue;
                surfaces.get(n)?.select([el]);
                el.focus({ preventScroll: true });
                el.scrollIntoView({ block: 'nearest', inline: 'nearest' });
            }
        },
        destroy() {
            for (const stop of stops) stop();
            for (const t of surfaces.values()) t.destroy();
            surfaces.clear();
            items.clear();
        },
    };
}
