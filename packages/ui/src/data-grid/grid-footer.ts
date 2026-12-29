// Grid footer — pdx-pagination integration + row count info.

import { gridBox } from './grid-context';
import type { GridContext } from './grid-context';
import { t } from './grid-i18n';

export function buildFooter(gc: GridContext): HTMLElement {
    const footer = gridBox('footer');
    footer.dataset.part = 'footer';

    // Row count info
    const info = document.createElement('span');
    info.className = 'pdx-dg-footer-info';
    footer.appendChild(info);

    // pdx-pagination — binds directly to DataSource
    const pagination = document.createElement('pdx-pagination') as HTMLElement;
    pagination.setAttribute('show-total', '');
    pagination.setAttribute('show-edges', '');
    // Rows per page: the pager draws the control when the grid asks it to.
    const sizes = gc.pageSizes();
    if (sizes.length) {
        pagination.setAttribute('show-page-size', '');
        (pagination as HTMLElement & { pageSizes: number[] }).pageSizes = sizes;
    }
    // The pager's own order of parts, when the grid is given one (#1615).
    const layout = gc.paginationLayout();
    if (layout) (pagination as HTMLElement & { layout: string }).layout = layout;
    // The grid registers the pager eagerly. Set every property before connection so a ready
    // listener can use the pager (or remove the grid) without leaving a frame behind.
    if (gc.grid) (pagination as HTMLElement & { source: unknown }).source = gc.grid.source;
    footer.appendChild(pagination);

    return footer;
}

export function updateFooter(gc: GridContext, footer: HTMLElement): void {
    if (!gc.grid) return;
    // An unpaged source (a grid given plain `data`) has nothing to page: its pager would say
    // "1–10 of 40" over 40 rows. Hidden unless `pagination-position` asks for it (#1523).
    const pager = footer.querySelector('pdx-pagination') as HTMLElement | null;
    const source = gc.grid.source as { pageSize?: () => number };
    if (pager) pager.hidden = !gc.pagerForced() && typeof source.pageSize === 'function' && source.pageSize() === 0;
    const info = footer.querySelector('.pdx-dg-footer-info');
    if (info) {
        const total = gc.grid.total.peek();
        const rows = gc.grid.rows.peek();
        // A tree counts every record it holds, at every level: the source sees only the roots of
        // nested data, and "2 rows" under six files reads as two (#1670).
        const count = gc.tree ? gc.tree.count() : total < 0 ? rows.length : total;
        const key = count === 1 ? 'pagination.row' : 'pagination.rows';
        info.textContent = t(key).replace('{count}', String(count));
    }
}
