// ── History (Undo/Redo) ───────────────────────────────────────────
// Operation-based undo/redo. Stores previous doc snapshots (compact).
// Consecutive typing within 500ms is merged into a single undo step; an input rule is a step of its
// own, so undo right after one gives back the characters as typed (#1854). A transaction with the
// meta `historyStep` is a step of its own too (#1864); one with `historyLoad` is a document loaded,
// not an edit, and records nothing to go back to (#2017).
//
// PER-INSTANCE state: module variables would be shared by ALL the editors on
// the page — the second one's init would zero the first one's history, and an
// undo in B could restore A's document.
// The key is the editor element (ExtensionContext.getEditorElement()).

import type { DocNode, Selection } from '../model/types.js';
import { shortcut, type Extension, type CommandFn, type ExtensionContext } from '../state/plugin.js';
import { createTransaction } from '../state/state.js';

interface HistoryEntry {
  doc: DocNode;
  selection: Selection;
  timestamp: number;
}

interface HistoryState {
  undoStack: HistoryEntry[];
  redoStack: HistoryEntry[];
  lastTimestamp: number;
  lastDoc: DocNode | null;
  isHistoryOperation: boolean; // flag to skip recording during undo/redo
  /** The input rule just applied that Backspace reverts: the document and selection it left. */
  lastRule: { doc: DocNode; selection: Selection } | null;
}

const MERGE_WINDOW = 500;
const MAX_HISTORY = 100;

const _stores = new WeakMap<object, HistoryState>();
// An editor with no element (a very early init, or a test): a single shared fallback.
const _fallbackKey = {};

function freshState(): HistoryState {
  return { undoStack: [], redoStack: [], lastTimestamp: 0, lastDoc: null, isHistoryOperation: false, lastRule: null };
}

function storeFor(key: object | null | undefined): HistoryState {
  const k = key ?? _fallbackKey;
  let s = _stores.get(k);
  if (!s) {
    s = freshState();
    _stores.set(k, s);
  }
  return s;
}

function resetFor(key: object | null | undefined): void {
  _stores.set(key ?? _fallbackKey, freshState());
}

export function undo(ctx?: ExtensionContext): CommandFn {
  return (state, dispatch) => {
    const h = storeFor(ctx?.getEditorElement());
    if (h.undoStack.length === 0) return false;

    if (dispatch) {
      const entry = h.undoStack.pop()!;

      h.redoStack.push({
        doc: state.doc,
        selection: state.selection,
        timestamp: Date.now(),
      });

      h.isHistoryOperation = true;
      const tr = createTransaction(state);
      tr.setMeta('historyDoc', entry.doc);
      tr.setMeta('historySel', entry.selection);
      dispatch(tr);
    }
    return true;
  };
}

export function redo(ctx?: ExtensionContext): CommandFn {
  return (state, dispatch) => {
    const h = storeFor(ctx?.getEditorElement());
    if (h.redoStack.length === 0) return false;

    if (dispatch) {
      const entry = h.redoStack.pop()!;

      h.undoStack.push({
        doc: state.doc,
        selection: state.selection,
        timestamp: Date.now(),
      });

      h.isHistoryOperation = true;
      const tr = createTransaction(state);
      tr.setMeta('historyDoc', entry.doc);
      tr.setMeta('historySel', entry.selection);
      dispatch(tr);
    }
    return true;
  };
}

/**
 * Backspace right after an input rule that asks for it (an inline mark, an autolink): put back the
 * characters as they were typed, as ProseMirror's undoInputRule does. Declines once anything else
 * happened — more typing, a caret move — so Backspace deletes as always.
 */
export function undoInputRule(ctx?: ExtensionContext): CommandFn {
  return (state, dispatch) => {
    const h = storeFor(ctx?.getEditorElement());
    const rule = h.lastRule;
    if (!rule || state.doc !== rule.doc) return false;
    if (state.selection.anchor !== rule.selection.anchor || state.selection.head !== rule.selection.head) return false;
    if (h.undoStack.length === 0) return false;

    if (dispatch) {
      // The rule's own step: the document as typed, just before the rule.
      const entry = h.undoStack.pop()!;
      h.lastRule = null;
      h.isHistoryOperation = true;
      const tr = createTransaction(state);
      tr.setMeta('historyDoc', entry.doc);
      tr.setMeta('historySel', entry.selection);
      dispatch(tr);
    }
    return true;
  };
}

export const History: Extension = {
  name: 'history',

  commands: (ctx) => ({
    undo: undo(ctx),
    redo: redo(ctx),
    undoInputRule: undoInputRule(ctx),
  }),

  // Ctrl+Y before Ctrl+Shift+Z: the redo button names the first (#1871).
  keymap: (ctx) => ({
    'Mod-z': shortcut('undo', 'editing', undo(ctx)),
    'Mod-y': shortcut('redo', 'editing', redo(ctx)),
    'Mod-Shift-z': shortcut('redo', 'editing', redo(ctx)),
    Backspace: shortcut('undoInputRule', 'editing', undoInputRule(ctx)),
  }),

  onInit: (ctx) => {
    resetFor(ctx.getEditorElement());
  },

  onUpdate: (ctx, prevState, tr) => {
    const state = ctx.getState();
    if (state.doc === prevState.doc) return;

    const h = storeFor(ctx.getEditorElement());

    // Skip recording if this is an undo/redo operation
    if (h.isHistoryOperation) {
      h.isHistoryOperation = false;
      h.lastDoc = state.doc;
      h.lastRule = null;
      return;
    }

    const rule = tr?.getMeta('inputRule') as { backspace?: boolean } | undefined;
    if (rule) {
      // An input rule is always a step of its own: never merged with the typing before it, and the
      // typing after it starts the next one.
      h.undoStack.push({ doc: prevState.doc, selection: prevState.selection, timestamp: Date.now() });
      if (h.undoStack.length > MAX_HISTORY) h.undoStack.shift();
      h.redoStack.length = 0;
      h.lastTimestamp = 0;
      h.lastDoc = state.doc;
      h.lastRule = rule.backspace ? { doc: state.doc, selection: state.selection } : null;
      return;
    }
    h.lastRule = null;

    if (tr?.getMeta('historyLoad')) {
      // A document loaded, not an edit (#2017): the element's initial HTML value. Nothing to go back
      // to before it, and the typing after it starts the first step.
      h.lastTimestamp = 0;
      h.lastDoc = state.doc;
      return;
    }

    if (tr?.getMeta('historyStep')) {
      // A step of its own (find and replace, #1864): never merged with the typing before it, and the
      // typing after it starts the next one, so one undo gives back exactly this change.
      h.undoStack.push({ doc: prevState.doc, selection: prevState.selection, timestamp: Date.now() });
      if (h.undoStack.length > MAX_HISTORY) h.undoStack.shift();
      h.redoStack.length = 0;
      h.lastTimestamp = 0;
      h.lastDoc = state.doc;
      return;
    }

    const now = Date.now();
    const timeSinceLast = now - h.lastTimestamp;

    // Merge with last entry if within merge window
    if (timeSinceLast < MERGE_WINDOW && h.undoStack.length > 0 && h.lastDoc === prevState.doc) {
      // Don't push new entry — the existing one already has the right restore point
      h.lastTimestamp = now;
      h.lastDoc = state.doc;
      return;
    }

    // Push previous state to undo stack
    h.undoStack.push({
      doc: prevState.doc,
      selection: prevState.selection,
      timestamp: now,
    });

    if (h.undoStack.length > MAX_HISTORY) h.undoStack.shift();

    // Clear redo stack on new changes
    h.redoStack.length = 0;

    h.lastTimestamp = now;
    h.lastDoc = state.doc;
  },
};

/** True when the editor bound to the element has undo steps available. */
export function canUndo(editorEl?: HTMLElement | null): boolean {
  return storeFor(editorEl).undoStack.length > 0;
}

/** True when the editor bound to the element has redo steps available. */
export function canRedo(editorEl?: HTMLElement | null): boolean {
  return storeFor(editorEl).redoStack.length > 0;
}
