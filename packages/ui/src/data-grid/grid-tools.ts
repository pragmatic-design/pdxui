import { GLYPH_CLOSE, glyphElement } from '../shared/glyph-data';
import { openGridMenu, type GridMenuItem } from './grid-menu';
import { i18nMark } from './grid-chrome-strings';

// Fixed grid artwork only. No column data or application markup enters an SVG.
export const gridIcons = {
    funnel: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3"/></svg>',
    filter: '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3"/></svg>&nbsp;',
    chip: '<svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" aria-hidden="true"><polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3"/></svg>',
    add: '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>&nbsp;',
    plus: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>',
    reload: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="23 4 23 10 17 10"/><polyline points="1 20 1 14 7 14"/><path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15"/></svg>',
    export: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>',
    columns: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/></svg>',
    group: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="3" width="18" height="6" rx="1"/><path d="M7 13h14M7 18h14M3 13v5"/></svg>',
    sort: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 4v16M3 8l4-4 4 4M17 20V4M13 16l4 4 4-4"/></svg>',
    asc: '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M12 19V5"/><path d="m5 12 7-7 7 7"/></svg>',
    desc: '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M12 5v14"/><path d="m19 12-7 7-7-7"/></svg>',
};

/** A toolbar chip's label and removal action stay separate from the chip's own click. */
export function gridChip(
    kind: 'filter' | 'sort' | 'group', label: string, removeLabel: string, onRemove: () => void, icon?: 'asc' | 'desc' | 'chip',
): HTMLSpanElement {
    const chip = document.createElement('span');
    chip.className = 'pdx-dg-toolbar-chip pdx-dg-toolbar-chip-' + kind;
    if (icon) {
        const glyph = document.createElement('span');
        glyph.className = 'pdx-dg-toolbar-chip-icon';
        glyph.innerHTML = gridIcons[icon];
        chip.appendChild(glyph);
    }
    const text = document.createElement('span');
    text.textContent = label;
    if (kind === 'filter') text.title = label;
    const remove = document.createElement('button');
    remove.type = 'button';
    remove.className = 'pdx-dg-toolbar-chip-remove';
    remove.appendChild(glyphElement(GLYPH_CLOSE));
    remove.setAttribute('aria-label', removeLabel);
    remove.addEventListener('click', e => {
        e.stopPropagation();
        onRemove();
    });
    chip.append(text, remove);
    return chip;
}

/** Keep toolbar actions out of form submission. Menu state follows openGridMenu. */
export function gridTool(tool: keyof typeof gridIcons, key: string, menu = false): HTMLButtonElement {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'pdx-dg-toolbar-btn';
    if (menu) {
        btn.setAttribute('aria-haspopup', 'menu');
        btn.setAttribute('aria-expanded', 'false');
    }
    const small = tool === 'filter' || tool === 'add';
    btn.innerHTML = gridIcons[tool];
    if (small || tool === 'sort') {
        btn.classList.add(small ? 'pdx-dg-toolbar-btn-text' : 'pdx-dg-sort-menu-btn');
        const text = document.createElement('span');
        i18nMark(text, key, 'text');
        btn.appendChild(text);
    } else i18nMark(btn, key, 'label', 'title');
    return btn;
}

/** Toolbar menus share positioning. The sort button sits at the start of the card layout. */
export function openToolMenu(
    anchor: HTMLElement, items: GridMenuItem[], label: string,
    { radio, left, title }: { radio?: boolean; left?: boolean | 'auto'; title?: HTMLElement } = {},
): void {
    openGridMenu(anchor, items, {
        label,
        radio,
        title,
        menuClass: 'pdx-dg-col-menu',
        itemClass: 'pdx-dg-col-menu-item',
        place: (menu, rect) => {
            menu.style.top = `${rect.bottom + 4}px`;
            if (left === 'auto' ? rect.right <= window.innerWidth - 200 : left) menu.style.left = `${Math.max(0, rect.left)}px`;
            else menu.style.right = `${Math.max(0, window.innerWidth - rect.right)}px`;
        },
    });
}
