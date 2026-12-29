// ── Plugin / Extension Interface ──────────────────────────────────
// Extensions add nodes, marks, commands, key bindings, and view behavior.

import type { Attrs, DocNode, Mark, Pos, Selection } from '../model/types.js';
import type { Schema, NodeSpec, MarkSpec } from '../model/schema.js';

/** Command function: returns true if applicable, dispatches if dispatch is provided */
export type CommandFn = (
  state: EditorStateRef,
  dispatch?: (tr: TransactionRef) => void,
) => boolean;

/** Simplified references to avoid circular deps */
export interface EditorStateRef {
  readonly doc: DocNode;
  readonly selection: Selection;
  readonly schema: Schema;
  /** Marks the next typed text takes at a collapsed caret, or null (see EditorState). */
  readonly storedMarks?: readonly Mark[] | null;
}

export interface TransactionRef {
  readonly doc: DocNode;
  readonly selection: Selection;
  insertText(text: string, pos: Pos): TransactionRef;
  delete(from: Pos, to: Pos): TransactionRef;
  addMark(from: Pos, to: Pos, mark: Mark): TransactionRef;
  removeMark(from: Pos, to: Pos, mark: Mark): TransactionRef;
  setNodeAttrs(pos: Pos, attrs: Attrs): TransactionRef;
  setSelection(sel: Selection): TransactionRef;
  /** The marks the next typed text takes at a collapsed caret (null: those of the text at the caret). */
  setStoredMarks(marks: readonly Mark[] | null): TransactionRef;
  setMeta(key: string, value: unknown): TransactionRef;
  getMeta(key: string): unknown;
}

/**
 * Input rule: pattern + handler.
 *
 * The pattern is matched against the text of the block before the caret plus the character just
 * typed; an inline atom counts as U+FFFC, so a match's index is its offset in the block. When a rule
 * matches, the typed character is first inserted as ordinary typing, and the rule then runs on that
 * document in a transaction of its own (meta `inputRule`): undo gives back the characters as typed.
 * `from` is where the match starts and `to` where it ends, both in that document.
 */
export interface InputRule {
  /** Regex to match against text before cursor (must end with $) */
  pattern: RegExp;
  /**
   * Whether Enter fires the rule too, with '\n' as the typed character (which is never inserted):
   * 'replace', the rule takes the Enter's place; 'after', the rule applies and the Enter still splits.
   * Unset, Enter never fires it.
   */
  enter?: 'replace' | 'after';
  /** Handler: return the change to make, or null to skip */
  handler: (
    state: EditorStateRef,
    match: RegExpMatchArray,
    from: Pos,
    to: Pos,
  ) => ((tr: TransactionRef) => void) | null;
}

/** Key binding map */
export type Keymap = Record<string, CommandFn>;

/** Where the shortcuts dialog lists a binding (#1871). */
export type ShortcutGroup = 'text' | 'blocks' | 'lists' | 'editing';

/** What a binding does, for the shortcuts dialog and the toolbar's names: a `rich-text` string key. */
export interface ShortcutLabel {
  readonly label: string;
  readonly group: ShortcutGroup;
}

/** The labels of the functions bound to a key; a key two extensions share carries both. */
const shortcutLabelsOf = new WeakMap<CommandFn, readonly ShortcutLabel[]>();

/**
 * A key binding that says what it does (#1871): `label` is the key of its name in the `rich-text`
 * component strings. The shortcuts dialog and the toolbar's names are built from these, so a binding
 * an extension adds or drops changes them. A binding without one runs, and is listed nowhere.
 */
export function shortcut(label: string, group: ShortcutGroup, run: CommandFn): CommandFn {
  const fn: CommandFn = (state, dispatch) => run(state, dispatch);
  shortcutLabelsOf.set(fn, [{ label, group }]);
  return fn;
}

/** What the binding `fn` does, as the extensions that bound it said; empty when they said nothing. */
export function shortcutLabels(fn: CommandFn | undefined): readonly ShortcutLabel[] {
  return (fn && shortcutLabelsOf.get(fn)) ?? [];
}

/**
 * Add `bindings` to `keymap`. A key bound twice runs the later binding first and, when it declines
 * (returns false), the earlier one: two extensions can share a key, each taking it only when it
 * applies — the two suggestion lists of #1699 both bind Enter and the arrows, and only an open one
 * takes them. The joined binding keeps the labels of both (#1871).
 */
export function addKeymap(keymap: Keymap, bindings: Keymap): void {
  for (const [key, next] of Object.entries(bindings)) {
    const prev = keymap[key];
    if (!prev) {
      keymap[key] = next;
      continue;
    }
    const joined: CommandFn = (state, dispatch) => next(state, dispatch) || prev(state, dispatch);
    const labels = [...shortcutLabels(next)];
    for (const l of shortcutLabels(prev)) {
      if (!labels.some((m) => m.label === l.label)) labels.push(l);
    }
    if (labels.length > 0) shortcutLabelsOf.set(joined, labels);
    keymap[key] = joined;
  }
}

/** Decoration types — reuse the real discriminated union from the view layer.
 *  Type-only import: no runtime cycle (view/decoration only pulls model types). */
export type { Decoration } from '../view/decoration.js';
import type { Decoration } from '../view/decoration.js';

export type DecorationSet = readonly Decoration[];

/** The Extension interface — the primary extension point */
export interface Extension {
  readonly name: string;

  /** Node type contributions */
  nodes?: Record<string, NodeSpec>;

  /** Mark type contributions */
  marks?: Record<string, MarkSpec>;

  /** Commands (keyed by command name) */
  commands?: (ctx: ExtensionContext) => Record<string, CommandFn>;

  /** Toolbar buttons keyed by command name. Label is a key in the rich-text strings. */
  buttons?: Record<string, {
    icon: string;
    label: string;
    isActive?: (state: EditorStateRef) => boolean;
  }>;

  /** Key bindings */
  keymap?: (ctx: ExtensionContext) => Keymap;

  /** Input rules (auto-replace patterns) */
  inputRules?: (ctx: ExtensionContext) => InputRule[];

  /** View lifecycle hooks */
  onInit?: (ctx: ExtensionContext) => void;
  /** After a transaction was applied; `tr` is that transaction, to read its meta. */
  onUpdate?: (ctx: ExtensionContext, prevState: EditorStateRef, tr?: TransactionRef) => void;
  onDestroy?: (ctx: ExtensionContext) => void;

  /** Pure decorations (don't mutate document) */
  decorations?: (state: EditorStateRef) => DecorationSet;

  /** Extensions this depends on */
  dependencies?: Extension[];

  /** Priority (higher = runs first) */
  priority?: number;
}

/** Context passed to extension methods */
export interface ExtensionContext {
  readonly schema: Schema;
  getState(): EditorStateRef;
  dispatch(tr: TransactionRef): void;
  getEditorElement(): HTMLElement | null;
}

/** Bundle multiple extensions into one */
export function bundle(extensions: Extension[]): Extension {
  const nodes: Record<string, NodeSpec> = {};
  const marks: Record<string, MarkSpec> = {};
  const deps = new Set<Extension>();

  for (const ext of extensions) {
    if (ext.nodes) Object.assign(nodes, ext.nodes);
    if (ext.marks) Object.assign(marks, ext.marks);
    if (ext.dependencies) ext.dependencies.forEach(d => deps.add(d));
  }

  return {
    name: 'bundle',
    nodes: Object.keys(nodes).length > 0 ? nodes : undefined,
    marks: Object.keys(marks).length > 0 ? marks : undefined,

    commands(ctx) {
      const cmds: Record<string, CommandFn> = {};
      for (const ext of extensions) {
        if (ext.commands) Object.assign(cmds, ext.commands(ctx));
      }
      return cmds;
    },

    keymap(ctx) {
      const km: Keymap = {};
      for (const ext of extensions) {
        if (ext.keymap) addKeymap(km, ext.keymap(ctx));
      }
      return km;
    },

    inputRules(ctx) {
      const rules: InputRule[] = [];
      for (const ext of extensions) {
        if (ext.inputRules) rules.push(...ext.inputRules(ctx));
      }
      return rules;
    },

    onInit(ctx) {
      for (const ext of extensions) ext.onInit?.(ctx);
    },

    onUpdate(ctx, prev, tr) {
      for (const ext of extensions) ext.onUpdate?.(ctx, prev, tr);
    },

    onDestroy(ctx) {
      for (const ext of extensions) ext.onDestroy?.(ctx);
    },

    decorations(state) {
      const all: Decoration[] = [];
      for (const ext of extensions) {
        if (ext.decorations) all.push(...ext.decorations(state));
      }
      return all;
    },

    dependencies: [...deps],
  };
}

/** Resolve extension dependencies (topological sort) */
export function resolveExtensions(extensions: Extension[]): Extension[] {
  const seen = new Set<string>();
  const result: Extension[] = [];

  function visit(ext: Extension) {
    if (seen.has(ext.name)) return;
    seen.add(ext.name);
    if (ext.dependencies) {
      for (const dep of ext.dependencies) visit(dep);
    }
    result.push(ext);
  }

  // Sort by priority (higher first)
  const sorted = [...extensions].sort((a, b) => (b.priority ?? 0) - (a.priority ?? 0));
  for (const ext of sorted) visit(ext);
  return result;
}
