// ── Suggestions at a typed trigger (#1699) ────────────────────────
// Typing a trigger — `@` for a mention, `{{` for a variable — at the start of a word opens a list of
// suggestions under the caret, filtered by what is typed after it; picking one replaces the trigger
// and the query with an inline atom. The keys are the shared list's (suggestion-keys.ts): ↓ ↑ move,
// Enter and Tab pick, Escape closes. The focus stays in the text, which points at the active option.
//
// This module finds the trigger and binds the keys; the list's state (view/suggestion-controller.ts)
// and its DOM (view/suggestion-popup.ts) are a chunk loaded the first time a trigger is typed, so an
// editor no one mentions in does not carry them.

import { shortcut, type Extension, type ExtensionContext, type CommandFn } from '../state/plugin.js';
import type { DocNode, Pos } from '../model/types.js';
import { isText, nodeSize, walkNode } from '../model/node.js';
import { isCollapsed } from '../model/selection.js';
import type { MentionItem } from '../../mention/mention-types';
import type { SuggestController } from '../view/suggestion-controller.js';

/** What a list of suggestions is made of, and what a pick inserts. */
export interface SuggestConfig {
  /** The extension's name: one per kind of suggestion in an editor. */
  readonly name: string;
  /** The characters that open the list, read when typed: `@`, `{{`. Empty turns it off. */
  trigger(): string;
  /** The suggestions for `query`, now or later. */
  items(query: string): readonly MentionItem[] | Promise<readonly MentionItem[]>;
  /** The node a picked suggestion becomes. */
  node(item: MentionItem, trigger: string): DocNode;
  /** The listbox's accessible name. */
  label(): string;
  /** After a pick has been inserted. */
  onPick?(item: MentionItem): void;
}

/** The trigger and query typed before the caret: the text `from`..`to` a pick replaces. */
export interface TypedQuery {
  readonly from: Pos;
  readonly to: Pos;
  readonly query: string;
}

const TEXTBLOCKS = new Set(['paragraph', 'heading']);

/** The text of the paragraph or heading the caret is in, from its last atom up to the caret. */
function textBeforeCaret(doc: DocNode, pos: Pos): string | null {
  let found: string | null = null;
  walkNode(doc, (node, at) => {
    if (found !== null) return false;
    if (!TEXTBLOCKS.has(node.type)) return;
    const start = at + 1;
    const end = at + nodeSize(node) - 1;
    if (pos < start || pos > end) return false;
    let text = '';
    let offset = start;
    for (const child of node.content) {
      if (offset >= pos) break;
      if (isText(child)) text += child.text!.slice(0, pos - offset);
      else text = ''; // a chip or a break: the query starts after it
      offset += nodeSize(child);
    }
    found = text;
    return false;
  });
  return found;
}

const escapeRegExp = (s: string): string => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** The trigger typed at the start of a word, and the word after it, up to the caret; or null. */
export function typedQuery(doc: DocNode, pos: Pos, trigger: string): TypedQuery | null {
  if (!trigger) return null;
  const text = textBeforeCaret(doc, pos);
  if (text === null) return null;
  const first = escapeRegExp(trigger[0]);
  const match = new RegExp(`(?:^|\\s)${escapeRegExp(trigger)}([^\\s${first}]*)$`).exec(text);
  if (!match) return null;
  const query = match[1];
  return { from: pos - trigger.length - query.length, to: pos, query };
}

/**
 * The extension that suggests and inserts one kind of inline atom. Until a trigger is typed it only
 * looks for one; the list's state and DOM load then, and from there take the update, the keys and
 * the blur.
 */
export function suggestions(config: SuggestConfig): Extension {
  let ctx: ExtensionContext | null = null;
  let editor: HTMLElement | null = null;
  let controller: SuggestController | null = null;
  let loading = false;
  let destroyed = false;
  /** The query before the caret at the last update: what the list opens on once it has loaded. */
  let latest: TypedQuery | null = null;

  function load(): void {
    if (loading) return;
    loading = true;
    void import('../view/suggestion-controller.js').then(({ createSuggestController }) => {
      if (destroyed || !editor) return;
      controller = createSuggestController(config, () => ctx!, editor);
      controller.update(latest);
    });
  }

  /** A key goes to the open list; with none, it is the editor's. */
  const key = (name: string): CommandFn => () => controller?.key(name) ?? false;
  const onBlur = (): void => controller?.blur();

  return {
    name: config.name,
    // The labels say what each key does in the open list (#1871); the two lists of an editor share them.
    keymap: () => ({
      ArrowDown: shortcut('suggestionNext', 'editing', key('ArrowDown')),
      ArrowUp: shortcut('suggestionPrevious', 'editing', key('ArrowUp')),
      Enter: shortcut('suggestionInsert', 'editing', key('Enter')),
      Tab: shortcut('suggestionInsert', 'editing', key('Tab')),
      Escape: shortcut('suggestionClose', 'editing', key('Escape')),
    }),
    onInit(c) {
      ctx = c;
      editor = c.getEditorElement();
      editor?.addEventListener('blur', onBlur);
    },
    onUpdate(c) {
      ctx = c;
      const state = c.getState();
      latest = isCollapsed(state.selection) ? typedQuery(state.doc, state.selection.head, config.trigger()) : null;
      if (controller) controller.update(latest);
      else if (latest) load();
    },
    onDestroy() {
      destroyed = true;
      editor?.removeEventListener('blur', onBlur);
      controller?.destroy();
      controller = null;
    },
  };
}
