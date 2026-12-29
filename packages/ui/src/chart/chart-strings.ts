// The English defaults of 'chart', registered when the module that reads them loads, so an app
// that renders none of it does not load them before its first paint (#1975). The skill's
// component-strings.md lists every key from these modules; a language pack overrides them by key.
import { registerComponentStrings } from '@pdxui/core';

// `category` heads the data table's first column, `legend` names the legend's button group,
// `gauge` is a gauge's name with its reading.
registerComponentStrings('chart', {
    summary: '{type} chart', points: ', {n} data points',
    category: 'Category', legend: 'Legend', gauge: '{label}: {value} of {min}–{max}', gaugeLabel: 'Gauge',
    // A selected point (#1620): after its value in the data table and in what the keyboard announces.
    selected: 'selected', dataRows: 'View chart data ({n} rows)',
    // A sankey's node, as the keyboard reads it (#1674): "Budget: in 80, out 80".
    incoming: 'in', outgoing: 'out',
    // A bullet, as the keyboard reads it (#1675); `noTarget` stands for a bullet without one.
    bullet: '{label}: {measure} of target {target}, in band {band}', noTarget: 'none',
    // A treemap's drill-down path (#1676): its name, and its top level's.
    treemapPath: 'Treemap levels', treemapRoot: 'All',
});
