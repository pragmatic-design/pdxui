// pdx-chart's accessible layer, built in the DOM (#1657, out of the component). The canvas is opaque to
// assistive technology. Around it: a figure named by its title, described by a visually hidden table
// of its data, a legend of real buttons, and points walked with the arrow keys. These build each
// piece from the chart's config and state; pdx-chart places them and holds the state.

import type { MarkRef } from './core/types';
import type { ChartDataTable } from './core/describe';
import { gaugeReading } from './core/describe';
import { isSelected } from './core/selection';
import { chartNumbers } from './core/numbers';
import { uiString, uiText, format as formatString } from '../shared/i18n';
import './chart-strings';

/**
 * The hidden data table: a caption, a header row, and a row per point. A selected mark says so after
 * its value (#1620): its series' column, or `single`'s — the one series a chart walks.
 */
export function dataTable(
    table: ChartDataTable, caption: string, selection: readonly MarkRef[], single: string | null,
): HTMLTableElement {
    const t = document.createElement('table');
    if (caption) t.createCaption().textContent = caption;
    const head = t.createTHead().insertRow();
    for (const c of table.columns) {
        const th = document.createElement('th');
        th.scope = 'col';
        th.textContent = c;
        head.appendChild(th);
    }
    const body = t.createTBody();
    table.rows.forEach((row, r) => {
        const tr = body.insertRow();
        row.forEach((cell, i) => {
            const td = document.createElement(i === 0 ? 'th' : 'td');
            if (i === 0) (td as HTMLTableCellElement).scope = 'row';
            const series = single ?? table.columns[i];
            const marked = i > 0 && isSelected(selection, series, table.indices[r]);
            // Only a marked cell carries a library string: the others are the data, written once.
            if (marked) uiText(td, () => `${cell} (${uiString('chart', 'selected')})`);
            else td.textContent = cell;
            tr.appendChild(td);
        });
    });
    return t;
}

/** A legend button: its swatch and its name, pressed while its series is shown. `onToggle` runs on a click. */
export function legendButton(item: { name: string; color: string }, shown: boolean, onToggle: (btn: HTMLButtonElement) => void): HTMLButtonElement {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'pdx-chart-legend-item';
    btn.dataset.part = 'legend-item';
    btn.setAttribute('aria-pressed', String(shown));
    const swatchEl = document.createElement('span');
    swatchEl.className = 'pdx-chart-legend-swatch';
    swatchEl.dataset.part = 'swatch';
    swatchEl.setAttribute('aria-hidden', 'true');
    if (item.color) swatchEl.style.background = item.color;
    btn.append(swatchEl, document.createTextNode(item.name));
    btn.addEventListener('click', () => onToggle(btn));
    return btn;
}

/**
 * Where an arrow, Home or End moves the keyboard's point: ←/→ along a series, ↑/↓ from series to
 * series where there are several (where there is one, they walk its points too). Null for any other
 * key. `index` is -1 while no point is focused.
 */
export function keyStep(key: string, index: number, series: number, last: number, seriesCount: number): { index: number; series: number } | null {
    const several = seriesCount > 1;
    const from = Math.max(0, index);
    if (key === 'ArrowRight' || (key === 'ArrowDown' && !several)) return { index: Math.min(last, index + 1), series };
    if (key === 'ArrowLeft' || (key === 'ArrowUp' && !several)) return { index: Math.max(0, index - 1), series };
    if (key === 'ArrowDown') return { index: from, series: Math.min(seriesCount - 1, series + 1) };
    if (key === 'ArrowUp') return { index: from, series: Math.max(0, series - 1) };
    if (key === 'Home') return { index: 0, series };
    if (key === 'End') return { index: last, series };
    return null;
}

/**
 * A treemap's drill-down path (#1676), into `nav`: the top level, then each node of `path`, a button
 * back to each level above the one shown; the one shown last, as text marked `aria-current`. Hidden
 * at the top level, where there is nowhere to go back to. `go` gets the path to go to.
 */
export function renderBreadcrumb(nav: HTMLElement, path: readonly string[], rootLabel: string, go: (path: string[]) => void): void {
    nav.replaceChildren();
    nav.hidden = path.length === 0;
    if (!path.length) return;
    const levels = [rootLabel, ...path];
    levels.forEach((label, i) => {
        if (i > 0) {
            // Empty: the glyph is the theme's breadcrumb separator, drawn by chart.css as pdx-breadcrumb's is.
            const sep = document.createElement('span');
            sep.className = 'pdx-chart-crumb-sep';
            sep.setAttribute('aria-hidden', 'true');
            nav.appendChild(sep);
        }
        const last = i === levels.length - 1;
        const crumb = document.createElement(last ? 'span' : 'button');
        crumb.className = 'pdx-chart-crumb';
        crumb.dataset.part = 'crumb';
        crumb.textContent = label;
        if (last) crumb.setAttribute('aria-current', 'location');
        else {
            (crumb as HTMLButtonElement).type = 'button';
            crumb.addEventListener('click', () => go(path.slice(0, i)));
        }
        nav.appendChild(crumb);
    });
}

/** What the figure's name is built from. */
export interface FigureFacts {
    title: string;
    type: string;
    /** The number of records; a gauge has none. */
    points: number;
    /** A gauge's reading and the locale it is printed in; null for any other type. */
    gauge: { value: number; min: number; max: number; format?: string; locale: string } | null;
}

/**
 * The figure's name: its title, its type and its number of points, or for a gauge its reading. The
 * data itself is in the table that describes it.
 */
export function figureName(f: FigureFacts): string {
    const kind = f.type || 'line';
    if (kind === 'gauge' && f.gauge) {
        const nf = chartNumbers(f.gauge.locale);
        const r = gaugeReading(f.gauge.value, f.gauge.min, f.gauge.max, f.gauge.format, nf);
        return formatString(uiString('chart', 'gauge'), { label: f.title || uiString('chart', 'gaugeLabel'), ...r });
    }
    return (f.title ? f.title + ' — ' : '') + formatString(uiString('chart', 'summary'), { type: kind }) + (f.points ? formatString(uiString('chart', 'points'), { n: f.points }) : '');
}

/**
 * Put the legend where `position` asks: above or below the plot, or beside it as a column of items.
 * Beside it, it moves under the plot where the plot would keep less than half the width: a 340px chart
 * drew its two series in a 70px strip beside a legend wider than the plot (#1529).
 */
export function placeLegend(body: HTMLElement, legendEl: HTMLElement | null, canvasHost: HTMLElement | null, position: string): void {
    const apply = (beside: boolean) => {
        body.style.flexDirection = beside ? 'row' : 'column';
        if (legendEl) {
            legendEl.style.order = position === 'bottom' || position === 'right' ? '2' : '';
            legendEl.style.flexDirection = beside ? 'column' : '';
        }
    };
    const side = position === 'left' || position === 'right';
    apply(side);
    if (side && canvasHost && body.clientWidth > 0
        && canvasHost.getBoundingClientRect().width < body.clientWidth * 0.5) {
        apply(false);
    }
}
