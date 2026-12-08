// ── Mark Extensions ───────────────────────────────────────────────
// Each mark extension defines: schema, commands, keybindings, parseDOM, toDOM.

import { sanitizeUrl } from '@pdxui/core';
import type { Extension } from '../state/plugin.js';
import { toggleMark } from '../commands/base.js';
import { createTransaction } from '../state/state.js';
import { createMark } from '../model/mark.js';
import { selFrom, selTo, marksAtSelection } from '../model/selection.js';
import { walkText } from '../model/node.js';
import type { Mark } from '../model/types.js';
import type { CommandFn } from '../state/plugin.js';
import { linkAt, removeLink } from '../commands/link.js';

/** Link hrefs enter the model from paste, parse rules and user prompts; strip
 *  javascript:/data:/vbscript: at the frontier so no export path can emit a live one. */
function safeHref(href: string): string {
  return sanitizeUrl(href) ?? '';
}

export const Bold: Extension = {
  name: 'bold',
  marks: {
    bold: {
      parseDOM: [
        { tag: 'strong' },
        { tag: 'b', getAttrs: (el) => (el as HTMLElement).style.fontWeight !== 'normal' ? {} : null },
        { style: 'font-weight', getAttrs: (v) => /^(bold|[6-9]\d{2}|[1-9]\d{3,})$/.test(v as string) ? {} : null },
      ],
      toDOM: () => ['strong', 0],
    },
  },
  commands: () => ({ toggleBold: toggleMark('bold') }),
  keymap: () => ({ 'Mod-b': toggleMark('bold') }),
};

export const Italic: Extension = {
  name: 'italic',
  marks: {
    italic: {
      parseDOM: [
        { tag: 'em' },
        { tag: 'i' },
        { style: 'font-style', getAttrs: (v) => v === 'italic' ? {} : null },
      ],
      toDOM: () => ['em', 0],
    },
  },
  commands: () => ({ toggleItalic: toggleMark('italic') }),
  keymap: () => ({ 'Mod-i': toggleMark('italic') }),
};

export const Underline: Extension = {
  name: 'underline',
  marks: {
    underline: {
      parseDOM: [
        { tag: 'u' },
        { style: 'text-decoration', getAttrs: (v) => (v as string).includes('underline') ? {} : null },
      ],
      toDOM: () => ['u', 0],
    },
  },
  commands: () => ({ toggleUnderline: toggleMark('underline') }),
  keymap: () => ({ 'Mod-u': toggleMark('underline') }),
};

export const Strike: Extension = {
  name: 'strike',
  marks: {
    strike: {
      parseDOM: [
        { tag: 's' },
        { tag: 'del' },
        { tag: 'strike' },
        { style: 'text-decoration', getAttrs: (v) => (v as string).includes('line-through') ? {} : null },
      ],
      toDOM: () => ['s', 0],
    },
  },
  commands: () => ({ toggleStrike: toggleMark('strike') }),
  keymap: () => ({ 'Mod-Shift-x': toggleMark('strike') }),
};

export const Code: Extension = {
  name: 'code',
  marks: {
    code: {
      excludes: '_all',
      parseDOM: [{ tag: 'code' }],
      toDOM: () => ['code', 0],
    },
  },
  commands: () => ({ toggleCode: toggleMark('code') }),
  keymap: () => ({ 'Mod-e': toggleMark('code') }),
};

export const Link: Extension = {
  name: 'link',
  marks: {
    link: {
      attrs: { href: { default: '' }, title: { default: '' }, target: { default: '' } },
      inclusive: false,
      parseDOM: [{
        tag: 'a[href]',
        getAttrs: (el) => ({
          href: safeHref((el as HTMLElement).getAttribute('href') ?? ''),
          title: (el as HTMLElement).getAttribute('title') ?? '',
          target: (el as HTMLElement).getAttribute('target') ?? '',
        }),
      }],
      toDOM: (mark) => ['a', mark.attrs.target
        ? { href: mark.attrs.href, target: mark.attrs.target, rel: 'noopener noreferrer' }
        : { href: mark.attrs.href, rel: 'noopener noreferrer' }, 0],
    },
  },
  commands: () => ({
    // The link the caret is in, the whole of it, or the links in the selection (#1697).
    unsetLink: (state, dispatch) => {
      const link = linkAt(state);
      return removeLink(link?.from ?? selFrom(state.selection), link?.to ?? selTo(state.selection))(state, dispatch);
    },
  }),
  // Ctrl+K (Cmd+K) opens the link popover (#1697). Not a keymap entry: a command has no editor to
  // put a popover beside, and onInit is where the extension meets the editor.
  onInit: (ctx) => {
    const element = ctx.getEditorElement();
    if (!element) return;
    const onKeyDown = (e: KeyboardEvent): void => {
      if (e.key.toLowerCase() !== 'k' || !(e.ctrlKey || e.metaKey) || e.shiftKey || e.altKey) return;
      e.preventDefault();
      void import('../view/link-popover.js').then(({ openLinkPopover }) => openLinkPopover({
        get state() { return ctx.getState(); },
        dispatch: (tr) => ctx.dispatch(tr),
        contentDOM: element,
      }));
    };
    element.addEventListener('keydown', onKeyDown);
    linkShortcuts.set(element, onKeyDown);
  },
  onDestroy: (ctx) => {
    const element = ctx.getEditorElement();
    const onKeyDown = element && linkShortcuts.get(element);
    if (!element || !onKeyDown) return;
    element.removeEventListener('keydown', onKeyDown);
    linkShortcuts.delete(element);
  },
};

/** The Ctrl+K listener of each editor element, taken off when the editor is destroyed. */
const linkShortcuts = new WeakMap<HTMLElement, (e: KeyboardEvent) => void>();

/**
 * Give the selection the mark `type` with `attrs`, in place of one of the same type it had: a word
 * recoloured carries one colour. At a caret the mark is for what is typed next, as `toggleMark` does.
 */
function setMarkAttrs(type: string, attrs: Record<string, unknown>): CommandFn {
  return (state, dispatch) => {
    const from = selFrom(state.selection);
    const to = selTo(state.selection);
    if (!dispatch) return true;
    const mark = createMark(type, attrs);
    if (from === to) {
      const current = state.storedMarks ?? marksAtSelection(state.doc, state.selection);
      dispatch(createTransaction(state).setStoredMarks([...current.filter((m) => m.type !== type), mark]));
      return true;
    }
    dispatch(createTransaction(state).addMark(from, to, mark));
    return true;
  };
}

/** Take every mark of `type` off the selection, whatever its attributes; at a caret, off what is typed next. */
function unsetMarkType(type: string): CommandFn {
  return (state, dispatch) => {
    const from = selFrom(state.selection);
    const to = selTo(state.selection);
    if (!dispatch) return true;
    if (from === to) {
      const current = state.storedMarks ?? marksAtSelection(state.doc, state.selection);
      dispatch(createTransaction(state).setStoredMarks(current.filter((m) => m.type !== type)));
      return true;
    }
    // removeMark takes off the mark with the same attributes: one step per colour found in the range.
    const found: Mark[] = [];
    walkText(state.doc, (text, at, marks) => {
      if (at + text.length <= from || at >= to) return;
      for (const m of marks) if (m.type === type && !found.some((f) => f.attrs.color === m.attrs.color)) found.push(m);
    });
    const tr = createTransaction(state);
    for (const m of found) tr.removeMark(from, to, m);
    dispatch(tr);
    return true;
  };
}

/** Colour the selection's text with `color`, a CSS colour (#1696). */
export function setTextColor(color: string): CommandFn {
  return setMarkAttrs('textColor', { color });
}

/** Highlight the selection in `color`, a CSS colour (#1696). */
export function setHighlight(color: string): CommandFn {
  return setMarkAttrs('highlight', { color });
}

export const Highlight: Extension = {
  name: 'highlight',
  marks: {
    highlight: {
      attrs: { color: { default: 'yellow' } },
      parseDOM: [
        { tag: 'mark' },
        { style: 'background-color', getAttrs: (v) => v ? { color: v } : null },
      ],
      toDOM: (mark) => ['mark', mark.attrs.color !== 'yellow' ? { style: `background-color:${mark.attrs.color}` } : {}, 0],
    },
  },
  commands: () => ({ toggleHighlight: toggleMark('highlight'), unsetHighlight: unsetMarkType('highlight') }),
  keymap: () => ({ 'Mod-Shift-h': toggleMark('highlight') }),
};

export const TextColor: Extension = {
  name: 'textColor',
  marks: {
    textColor: {
      attrs: { color: { default: '' } },
      parseDOM: [
        { style: 'color', getAttrs: (v) => v ? { color: v } : null },
      ],
      toDOM: (mark) => ['span', { style: `color:${mark.attrs.color}` }, 0],
    },
  },
  commands: () => ({ unsetTextColor: unsetMarkType('textColor') }),
};

export const Subscript: Extension = {
  name: 'subscript',
  marks: {
    subscript: {
      excludes: 'superscript',
      parseDOM: [{ tag: 'sub' }],
      toDOM: () => ['sub', 0],
    },
  },
  commands: () => ({ toggleSubscript: toggleExcluding('subscript', 'superscript') }),
};

/**
 * Toggle `type`, taking `other` off the selection first: subscript and superscript exclude each other
 * in the schema, and toggleMark alone nested one inside the other (#1696).
 */
function toggleExcluding(type: string, other: string): CommandFn {
  const toggle = toggleMark(type);
  return (state, dispatch) => {
    const from = selFrom(state.selection);
    const to = selTo(state.selection);
    if (!dispatch || from === to) return toggle(state, dispatch);
    let hasOther = false;
    walkText(state.doc, (text, at, marks) => {
      if (at + text.length > from && at < to && marks.some((m) => m.type === other)) hasOther = true;
    });
    if (!hasOther) return toggle(state, dispatch);
    const tr = createTransaction(state);
    tr.removeMark(from, to, createMark(other));
    tr.addMark(from, to, createMark(type));
    dispatch(tr);
    return true;
  };
}

export const Superscript: Extension = {
  name: 'superscript',
  marks: {
    superscript: {
      excludes: 'subscript',
      parseDOM: [{ tag: 'sup' }],
      toDOM: () => ['sup', 0],
    },
  },
  commands: () => ({ toggleSuperscript: toggleExcluding('superscript', 'subscript') }),
};
