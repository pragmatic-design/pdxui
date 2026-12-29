/** Text comparison and review indexing for browser, worker and server consumers. */
export { compareText, type CompareOptions, type LineChange, type TextDiff } from './compare';
export type { DiffFile, DiffLocation, ReviewLine } from './review';
export { createDiffView, changedParts, type DiffLayout, type DiffRow, type DiffSide, type DiffView, type DiffViewOptions } from './view';
