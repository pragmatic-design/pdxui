// Chart core types — shared across all chart modules.

import type { ChartNumbers } from './numbers';

export interface ChartPadding {
    top: number;
    right: number;
    bottom: number;
    left: number;
}

export interface ChartArea {
    x: number;
    y: number;
    width: number;
    height: number;
}

export interface DataPoint {
    /** Raw x value (category string, Date, or number). */
    x: unknown;
    /** Raw y value (number). */
    y: number;
    /** Original data record. */
    raw: Record<string, unknown>;
    /** Index in the dataset. */
    index: number;
}

export interface Series {
    name: string;
    data: DataPoint[];
    color: string;
    type?: string;
    /** Smooth line interpolation. */
    smooth?: boolean;
    /** Show area fill under line. */
    area?: boolean;
    /** Show data point markers. */
    markers?: boolean;
    /** Line dash pattern (e.g. [5, 3]). */
    dash?: number[];
}

export interface AxisConfig {
    type: 'category' | 'value' | 'time' | 'log';
    field?: string;
    name?: string;
    min?: number;
    max?: number;
    /** Computed categories (for category axis). */
    categories?: string[];
}

/** A mark of the chart: a bar, a slice, a stage, a point, by its series and its record's index. */
export interface MarkRef {
    /** The series' name (a pie's or a funnel's one series; a heatmap's value field; '' for a candlestick). */
    series: string;
    /** The index of the record in the chart's data. */
    index: number;
}

/** A mark clicked or entered: the mark, its value, and the record it was drawn from (#1620). */
export interface PointHit extends MarkRef {
    value: unknown;
    datum: unknown;
}

export interface TooltipInfo {
    /** Screen x. */
    x: number;
    /** Screen y. */
    y: number;
    /**
     * Matched data points (one per series). `text`, when given, is the value shown instead of the
     * point's number, in the chart's numbers: a bullet's band, "50–75".
     */
    points: { series: Series; point: DataPoint; px: number; py: number; text?: (nf: ChartNumbers) => string }[];
    /** Category label (axis trigger). */
    label: string;
}

export interface ChartTheme {
    /** The series colours, `--pdx-chart-1` … `--pdx-chart-8` (#1520). */
    palette: string[];
    /** The theme's semantic colours, by name: what a series asking for `color: 'danger'` gets. */
    semantic?: Record<string, string>;
    textColor: string;
    mutedColor: string;
    gridColor: string;
    bgColor: string;
    /** The inset surface (`--pdx-color-inset`): the low end of the heatmap's ramp. */
    insetColor?: string;
    /** The focus colour (`--pdx-color-focus`): the outline of a selected mark in a multiple selection. */
    focusColor?: string;
    fontFamily: string;
    fontSize: number;
}
