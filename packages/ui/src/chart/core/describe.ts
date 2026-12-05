// What a chart says, in text: the data table behind it, a gauge's reading, one point's values.
// The canvas is opaque to assistive technology; pdx-chart renders these next to it.
// Pure functions of the chart's config, so they follow data changes and hidden series.

import type { ChartConfig } from './engine';
import { resolveFormatter } from './axis';
import { chartNumbers, type ChartNumbers } from './numbers';
import { sankeyFieldsOf, sankeyGraph, sankeyKeyOrder } from '../series/sankey';

export interface ChartDataTable {
    /** Column headers: the category, then one per visible series (or the record's fields). */
    columns: string[];
    /** One row per category (or record): its label, then each value, formatted. */
    rows: string[][];
    /** Each row's record, by its index in the data: a pie's hidden slices leave no row (#1620). */
    indices: number[];
}

/** The series the chart draws, by field and name, as buildSeries derives them. */
export function chartSeries(config: ChartConfig): { field: string; name: string }[] {
    const data = config.data ?? [];
    const xKey = config.xField || Object.keys(data[0] ?? {})[0];
    if (config.series?.length) return config.series.map(sc => ({ field: sc.field, name: sc.name || sc.field }));
    const keys = Array.isArray(config.yField) ? config.yField
        : config.yField ? [config.yField]
            : Object.keys(data[0] ?? {}).filter(k => k !== xKey && typeof data[0][k] === 'number');
    return keys.map((field, i) => ({ field, name: config.seriesNames?.[i] || field }));
}

function formatNumber(config: ChartConfig): (v: unknown) => string {
    const nf = chartNumbers(config.locale, config.currency);
    const fmt = resolveFormatter(config.yFormat, nf);
    return (v) => (typeof v === 'number' ? (fmt ? fmt(v) : nf.number(v)) : String(v ?? ''));
}

/**
 * The table a sighted reader reads off the chart: categories × visible series. Records without a
 * category/value shape (heatmap, candlestick) are listed field by field. A gauge has none: its name
 * carries its one value.
 */
export function chartDataTable(config: ChartConfig, hidden: ReadonlySet<string>, categoryHeader: string): ChartDataTable | null {
    const data = config.data ?? [];
    if (config.type === 'gauge' || data.length === 0) return null;
    const fmt = formatNumber(config);
    if (config.type === 'heatmap' || config.type === 'candlestick') {
        const columns = Object.keys(data[0]);
        return { columns, rows: data.map(r => columns.map(c => fmt(r[c]))), indices: data.map((_, i) => i) };
    }
    // A sankey's links (#1674), one row each: source, target, value. A cycle draws nothing, and lists nothing.
    if (config.type === 'sankey') {
        const f = sankeyFieldsOf(config);
        const graph = sankeyGraph(data, f);
        if (!graph) return null;
        return {
            columns: [f.source, f.target, f.value],
            rows: graph.links.map(l => [l.source.name, l.target.name, fmt(l.value)]),
            indices: graph.links.map(l => l.index),
        };
    }
    const xKey = config.xField || Object.keys(data[0])[0];
    // A pie's legend switches CATEGORIES off, not series: the rows go, as the slices do,
    // and a row's index stays the index of the slice the keyboard lands on.
    const isPie = config.type === 'pie' || config.type === 'doughnut';
    const series = isPie ? chartSeries(config) : chartSeries(config).filter(s => !hidden.has(s.name));
    const indices = data.map((_, i) => i).filter(i => !isPie || !hidden.has(String(data[i][xKey] ?? '')));
    return {
        columns: [config.xAxisName || categoryHeader, ...series.map(s => s.name)],
        rows: indices.map(i => [String(data[i][xKey] ?? ''), ...series.map(s => fmt(data[i][s.field]))]),
        indices,
    };
}

/**
 * What the keyboard walks on a sankey (#1674): its nodes, by column, each with its in and out totals
 * ("Budget: in 80, out 80"). A row's index is its node's: the mark a click on the node reports.
 */
export function sankeyNodeTable(config: ChartConfig, words: { incoming: string; outgoing: string }): ChartDataTable | null {
    const graph = sankeyGraph(config.data ?? [], sankeyFieldsOf(config));
    if (!graph) return null;
    const fmt = formatNumber(config);
    const indices = sankeyKeyOrder(graph);
    return {
        columns: ['', words.incoming, words.outgoing],
        rows: indices.map(i => [graph.nodes[i].name, fmt(graph.nodes[i].incoming), fmt(graph.nodes[i].outgoing)]),
        indices,
    };
}

/** One point read aloud: "Q1: Desktop 4,500, Mobile 3,200". */
export function pointText(table: ChartDataTable, index: number): string {
    const row = table.rows[index];
    if (!row) return '';
    return `${row[0]}: ${row.slice(1).map((v, i) => `${table.columns[i + 1]} ${v}`).join(', ')}`;
}

/**
 * The series the keyboard walks (#1620), ↑/↓ from one to the next: the visible ones of a chart that
 * draws several; the one series of a pie or a funnel; '' for a heatmap or a candlestick, whose records
 * are walked as they are listed, and for a sankey, whose nodes are.
 */
export function navigableSeries(config: ChartConfig, hidden: ReadonlySet<string>): string[] {
    if (config.type === 'heatmap' || config.type === 'candlestick' || config.type === 'sankey') return [''];
    const all = chartSeries(config);
    if (config.type === 'pie' || config.type === 'doughnut' || config.type === 'funnel') return [all[0]?.name ?? ''];
    return all.filter(s => !hidden.has(s.name)).map(s => s.name);
}

/**
 * The point the keyboard is on, read aloud: one series' value where the chart has several
 * ("Q2: Mobile 3,800"), the whole row where it has one, then `selected` when it is.
 */
export function markText(table: ChartDataTable, row: number, series: string, several: boolean, selectedWord: string | null): string {
    const values = table.rows[row];
    if (!values) return '';
    const col = table.columns.indexOf(series);
    const text = several && col > 0 ? `${values[0]}: ${series} ${values[col]}` : pointText(table, row);
    return selectedWord ? `${text}, ${selectedWord}` : text;
}

/** A gauge's reading: the value as the gauge shows it ("72%"), and its range as numbers ("0", "100"). */
export function gaugeReading(
    value: number, min: number, max: number, template?: string, nf: ChartNumbers = chartNumbers(),
): { value: string; min: string; max: string } {
    return {
        value: template ? template.replace('{value}', nf.number(value)) : nf.number(value),
        min: nf.number(min),
        max: nf.number(max),
    };
}
