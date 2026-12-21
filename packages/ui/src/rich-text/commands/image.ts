// ── Image commands ────────────────────────────────────────────────
// What the image popover writes (#1697): an image block after the block the selection is in.

import { sanitizeMediaUrl } from '@pdxui/core';
import type { CommandFn } from '../state/plugin.js';
import type { Pos } from '../model/types.js';
import { createNode } from '../model/node.js';
import { insertBlockAfter } from './block-after.js';
import { selFrom } from '../model/selection.js';

/**
 * An image to insert: its address, its text alternative ('' for a decorative one, null when none has
 * been given yet, as for a pasted file: never its file's name, #1712), a width in pixels.
 */
export interface ImageInput {
  readonly src: string;
  readonly alt: string | null;
  readonly width?: number | null;
}

/** The address an image may load, or '' for one it may not: a script URL, an SVG as data. */
export function safeImageSrc(src: string): string {
  return sanitizeMediaUrl(src) ?? '';
}

/**
 * Insert an image block after the block holding `at`, the selection's start when it is not given.
 * Refused for an address it may not load.
 */
export function insertImageBlock(input: ImageInput, at?: Pos): CommandFn {
  return (state, dispatch) => {
    const src = safeImageSrc(input.src);
    if (!src) return false;
    if (!dispatch) return true;
    const image = createNode('image', { src, alt: input.alt, width: input.width ?? null, align: 'center' });
    insertBlockAfter(state, image, at ?? selFrom(state.selection), dispatch);
    return true;
  };
}
