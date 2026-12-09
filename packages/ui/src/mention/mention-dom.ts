// pdx-mention's elements, built by the script as the TypeScript version built them: the frame (the
// highlight mirror, the textarea, the suggestion list and its live region). The list and its rows are
// suggestion-list.ts, shared with pdx-rich-text. Beside the component, which wires their listeners and
// holds the state.

import { buildSuggestionList } from './suggestion-list';

/** The elements of one mention field. */
export interface MentionFrame {
    wrap: HTMLElement;
    mirror: HTMLElement;
    textarea: HTMLTextAreaElement;
    dropdown: HTMLElement;
    status: HTMLElement;
}

/** The frame, its parts marked, the textarea named and wired to its list. */
export function buildMentionFrame(opts: { placeholder: string; label: string; rows: number; listId: string; value: string }): MentionFrame {
    const wrap = document.createElement('div');
    wrap.className = 'pdx-mention-wrap';
    wrap.dataset.part = 'root';

    const mirror = document.createElement('div');
    mirror.className = 'pdx-mention-mirror';
    wrap.appendChild(mirror);

    const textarea = document.createElement('textarea');
    textarea.className = 'pdx-mention-textarea';
    textarea.dataset.part = 'input';
    // An accessible name (the placeholder does not count as a label for axe).
    textarea.setAttribute('aria-label', opts.label || opts.placeholder);
    // Wired to its suggestion list: without it the list is invisible to a screen reader.
    // The textarea keeps its own role — a combobox is
    // single-line — so it says what a textbox can: that it completes from a list, which
    // list, and which option is active. Not aria-expanded: a textbox does not support it
    // (axe aria-allowed-attr, critical, measured on the open list). The live region below
    // says the list opened, and how many it holds.
    textarea.setAttribute('aria-autocomplete', 'list');
    textarea.setAttribute('aria-controls', opts.listId);
    textarea.placeholder = opts.placeholder;
    textarea.rows = opts.rows;
    textarea.setAttribute('spellcheck', 'false');
    if (opts.value) textarea.value = opts.value;
    wrap.appendChild(textarea);

    // The suggestion list and its live region, the ones pdx-rich-text's mentions open too (#1699).
    const { list: dropdown, status } = buildSuggestionList(opts.listId);
    wrap.append(dropdown, status);

    return { wrap, mirror, textarea, dropdown, status };
}
