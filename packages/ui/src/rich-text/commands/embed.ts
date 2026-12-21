// ── Embed command ─────────────────────────────────────────────────
// What the video popover writes (#1872): the video a link names, after the block the selection is in.

import type { CommandFn } from '../state/plugin.js';
import type { Pos } from '../model/types.js';
import { createNode } from '../model/node.js';
import { selFrom } from '../model/selection.js';
import { insertBlockAfter } from './block-after.js';
import { parseEmbedUrl } from '../extensions/embed-url.js';

/**
 * Insert the video `url` names after the block holding `at`, the selection's start when it is not
 * given. Refused for an address the allow-list does not recognise.
 */
export function insertEmbedBlock(url: string, at?: Pos): CommandFn {
  return (state, dispatch) => {
    const ref = parseEmbedUrl(url);
    if (!ref) return false;
    if (!dispatch) return true;
    insertBlockAfter(state, createNode('embed', { provider: ref.provider, id: ref.id }), at ?? selFrom(state.selection), dispatch);
    return true;
  };
}
