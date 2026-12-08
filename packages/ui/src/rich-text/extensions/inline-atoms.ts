// ── Inline atoms: mentions and mail-merge variables (#1699) ────────
// Two inline leaves the caret passes over and Backspace takes whole. A mention names a person by id
// and shows `@label`; a variable is a placeholder a template engine fills, `{{key}}`. Filling a
// template's variables with values is the backend's work, not the editor's.

import type { Extension, CommandFn } from '../state/plugin.js';
import type { DocNode } from '../model/types.js';
import { createNode } from '../model/node.js';
import { createSelection, selFrom, selTo } from '../model/selection.js';
import { createTransaction } from '../state/state.js';

/** A mention's node: the person's `id`, the `label` shown after the `trigger`. */
export function mentionNode(id: string, label: string, trigger = '@'): DocNode {
  return createNode('mention', { id, label, trigger });
}

/** A mail-merge variable's node, written `{{key}}`. */
export function variableNode(key: string): DocNode {
  return createNode('variable', { key });
}

/**
 * Put `node` where the selection is, replacing it, and the caret right after it. `from`..`to` is the
 * text it replaces instead, when given: a typed trigger and query.
 */
export function insertInlineAtom(node: DocNode, range?: { from: number; to: number }, trailing?: DocNode): CommandFn {
  return (state, dispatch) => {
    if (dispatch) {
      const from = range?.from ?? selFrom(state.selection);
      const to = range?.to ?? selTo(state.selection);
      const tr = createTransaction(state);
      const content = trailing ? [node, trailing] : [node];
      tr.replaceWith(from, to, content);
      tr.setSelection(createSelection(from + content.reduce((n, c) => n + (c.text?.length ?? 1), 0)));
      dispatch(tr);
    }
    return true;
  };
}

export const Mention: Extension = {
  name: 'mention',
  nodes: {
    mention: {
      group: 'inline',
      inline: true,
      leaf: true,
      atom: true,
      attrs: { id: { default: '' }, label: { default: '' }, trigger: { default: '@' } },
      parseDOM: [{ tag: 'span[data-mention]' }],
      toDOM: (node) => ['span', { 'data-mention': node.attrs.id }, `${node.attrs.trigger}${node.attrs.label}`],
    },
  },
};

export const Variable: Extension = {
  name: 'variable',
  nodes: {
    variable: {
      group: 'inline',
      inline: true,
      leaf: true,
      atom: true,
      attrs: { key: { default: '' } },
      parseDOM: [{ tag: 'span[data-variable]' }],
      toDOM: (node) => ['span', { 'data-variable': node.attrs.key }, `{{${node.attrs.key}}}`],
    },
  },
};
