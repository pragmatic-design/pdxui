// ── Suggestion popup (#1699) ──────────────────────────────────────
// The list a typed `@` or `{{` opens, under the caret: pdx-mention's list (suggestion-list.ts), fixed
// against the viewport so a scrolling ancestor cannot clip it. The editing area keeps the focus; it
// says it completes from this list, and which option is active, as pdx-mention's textarea does.
// Loaded the first time a trigger is typed (extensions/suggest.ts).

import { computeFloatingPosition, autoUpdate, offset, flip, shift, generatedId } from '@pdxui/core';
import type { VirtualElement } from '@pdxui/core';
import { buildSuggestionList, fillSuggestionList, hideSuggestionList, type SuggestionView } from '../../mention/suggestion-list';
import '@pdxui/design/components/mention.css';

export interface SuggestionPopup {
  /** Show the list as `view` says, under the caret. */
  show(view: SuggestionView): void;
  hide(): void;
  destroy(): void;
}

/**
 * The caret's line on screen; the editor's top edge when the browser cannot say. A range's rect is
 * the glyph's box, and a generous line-height puts half its leading below it: the list anchors to
 * the line, so it opens under the line, not across its leading (seen in editorial, 1.5px).
 */
function caretRect(editor: HTMLElement): DOMRect {
  const sel = editor.ownerDocument.getSelection();
  if (sel && sel.rangeCount > 0 && editor.contains(sel.getRangeAt(0).startContainer)) {
    const range = sel.getRangeAt(0);
    const rect = range.getBoundingClientRect();
    if (rect.width || rect.height || rect.top || rect.left) {
      const node = range.startContainer;
      const block = node.nodeType === 1 ? node as Element : node.parentElement;
      const lineHeight = block ? parseFloat(getComputedStyle(block).lineHeight) : NaN;
      const leading = lineHeight > rect.height ? (lineHeight - rect.height) / 2 : 0;
      return new DOMRect(rect.left, rect.top - leading, rect.width, rect.height + 2 * leading);
    }
  }
  const box = editor.getBoundingClientRect();
  return new DOMRect(box.left, box.top, 0, Math.min(box.height, 24));
}

/** The list for `editor`, named `label`, in the document and hidden until shown. */
export function createSuggestionPopup(editor: HTMLElement, label: () => string): SuggestionPopup {
  const ui = buildSuggestionList(generatedId('pdx-rt-suggest'), label);
  ui.list.classList.add('pdx-rt-suggestions');
  editor.ownerDocument.body.append(ui.list, ui.status);

  const caret: VirtualElement = { getBoundingClientRect: () => caretRect(editor) };
  let stopFollowing: (() => void) | null = null;

  function place(): void {
    if (ui.list.style.display === 'none') return;
    const { x, y } = computeFloatingPosition(caret, ui.list, { placement: 'bottom-start', strategy: 'fixed', middleware: [offset(4), flip(), shift()] });
    ui.list.style.left = `${x}px`;
    ui.list.style.top = `${y}px`;
  }

  /** The editing area's side of the list: that it completes from it, and which option is active. */
  function link(activeId: string | null): void {
    editor.setAttribute('aria-autocomplete', 'list');
    editor.setAttribute('aria-controls', ui.list.id);
    if (activeId) editor.setAttribute('aria-activedescendant', activeId);
    else editor.removeAttribute('aria-activedescendant');
  }

  function unlink(): void {
    editor.removeAttribute('aria-autocomplete');
    editor.removeAttribute('aria-controls');
    editor.removeAttribute('aria-activedescendant');
  }

  return {
    show(view) {
      link(fillSuggestionList(ui, view));
      // Placed once its content is in, so flip() measures the list that is shown; then kept placed
      // through scrolls and resizes until it closes.
      if (stopFollowing) place();
      else stopFollowing = autoUpdate(caret, ui.list, place);
    },
    hide() {
      stopFollowing?.();
      stopFollowing = null;
      hideSuggestionList(ui);
      unlink();
    },
    destroy() {
      this.hide();
      ui.list.remove();
      ui.status.remove();
    },
  };
}
