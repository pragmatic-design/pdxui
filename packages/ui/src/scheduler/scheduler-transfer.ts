// What a scheduler writes its files with and reads one with: a chunk of its own, loaded the first
// time a file is exported or imported and asked for at idle when the toolbar offers an export.
// A scheduler nobody exports from carries none of it: the iCalendar writer and reader, the workbook
// writer and the CSV writer are 13 kB minified, 5.5 kB compressed, of the 64 kB an app with a
// scheduler alone loads.

export { parseIcs, toIcs } from './ics';
export { toCsv, toXlsx } from '@pdxui/core';
