// ── Block format ──────────────────────────────────────────────────
// What a paragraph or a heading carries beside its text: its alignment (#1698) and its indent (#1855).
// The one place that knows the pair, so a change of type, a split and the HTML all keep both.

import type { DocNode } from './types.js';

/** The deepest indent: past it the text would run out of room on a narrow screen. */
export const INDENT_MAX = 8;

/** A stored indent, 1 to 8, or undefined for none: 0 is the default and is not stored. */
export function storedIndent(value: unknown): number | undefined {
  return typeof value === 'number' && Number.isInteger(value) && value >= 1 && value <= INDENT_MAX ? value : undefined;
}

/** `attrs` with `indent` set to `value`, or without it for 0. */
export function withIndent(attrs: DocNode['attrs'], value: number): DocNode['attrs'] {
  const { indent: _previous, ...rest } = attrs as Record<string, unknown>;
  const kept = storedIndent(value);
  return kept ? { ...rest, indent: kept } : rest;
}

/**
 * The format a block keeps when it becomes another kind of text block (a heading a paragraph, a
 * paragraph a heading), and that Enter carries to the paragraph after a heading: alignment and
 * indent, each only when it is set.
 */
export function blockFormat(attrs: DocNode['attrs']): { textAlign?: unknown; indent?: number } {
  const format: { textAlign?: unknown; indent?: number } = {};
  if (attrs.textAlign) format.textAlign = attrs.textAlign;
  const indent = storedIndent(attrs.indent);
  if (indent) format.indent = indent;
  return format;
}
