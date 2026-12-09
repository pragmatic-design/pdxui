// ── Suggestion controller (#1699) ─────────────────────────────────
// The state of one open suggestion list — the query, the suggestions found or being searched, the
// active one, a query Escape closed — and what a key and a pick do to it. Loaded with the list's DOM
// the first time a trigger is typed (extensions/suggest.ts keeps only the trigger and the keys).

import type { ExtensionContext } from '../state/plugin.js';
import type { Pos } from '../model/types.js';
import { createText } from '../model/node.js';
import { insertInlineAtom } from '../extensions/inline-atoms.js';
import type { SuggestConfig, TypedQuery } from '../extensions/suggest.js';
import { suggestionKey } from '../../mention/suggestion-keys';
import type { MentionItem } from '../../mention/mention-types';
import { createSuggestionPopup, type SuggestionPopup } from './suggestion-popup.js';

export interface SuggestController {
  /** The trigger and query now before the caret, or null: opens, searches, or closes the list. */
  update(found: TypedQuery | null): void;
  /** Run `key` on the open list: true when it took the key. */
  key(name: string): boolean;
  /** The editing area lost the focus: the list closes. */
  blur(): void;
  destroy(): void;
}

/** The controller of `config`'s list for the editor whose context `ctx` gives and whose area is `editor`. */
export function createSuggestController(config: SuggestConfig, ctx: () => ExtensionContext, editor: HTMLElement): SuggestController {
  let typed: TypedQuery | null = null;
  let items: readonly MentionItem[] = [];
  let active = 0;
  let loading = false;
  let request = 0;
  /** The `from` of a query Escape closed: it stays closed until the caret leaves it. */
  let dismissed: Pos | null = null;
  let popup: SuggestionPopup | null = null;

  /** Draw the list as the state is now. */
  function render(): void {
    if (!typed) { popup?.hide(); return; }
    popup ??= createSuggestionPopup(editor, config.label);
    popup.show({ items, active, loading, query: typed.query, onPick: pick });
  }

  function close(): void {
    typed = null;
    items = [];
    loading = false;
    request++;
    render();
  }

  function search(query: string): void {
    const mine = ++request;
    const found = config.items(query);
    if (!('then' in found)) {
      items = found;
      loading = false;
      active = 0;
      render();
      return;
    }
    loading = true;
    render();
    found.then((rows) => {
      if (mine !== request) return;
      items = rows;
      loading = false;
      active = 0;
      render();
    }, () => {
      // A failed search shows the empty list, as pdx-mention's does: "No results", not the last ones.
      if (mine !== request) return;
      items = [];
      loading = false;
      render();
    });
  }

  function pick(item: MentionItem): void {
    if (!typed) return;
    const trigger = config.trigger();
    const range = { from: typed.from, to: typed.to };
    close();
    // A space after the chip, so the caret has text to stand in and the next word does not touch it.
    const c = ctx();
    insertInlineAtom(config.node(item, trigger), range, createText(' '))(c.getState(), c.dispatch);
    config.onPick?.(item);
  }

  return {
    update(found) {
      // A query Escape closed stays closed while the caret is in it; leaving it forgets it.
      if (!found || found.from !== dismissed) dismissed = null;
      if (!found || dismissed !== null) {
        if (typed) close();
        return;
      }
      const changed = !typed || typed.from !== found.from || typed.query !== found.query;
      typed = found;
      if (changed) search(found.query);
    },
    key(name) {
      if (!typed) return false;
      const action = suggestionKey(name, active, loading ? 0 : items.length);
      if (!action) return false;
      if (action === 'pick') pick(items[active]);
      else if (action === 'close') { dismissed = typed.from; close(); }
      else { active = action.move; render(); }
      return true;
    },
    blur() { if (typed) close(); },
    destroy() {
      request++;
      typed = null;
      popup?.destroy();
      popup = null;
    },
  };
}
