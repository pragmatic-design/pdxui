// ── Editor popover ────────────────────────────────────────────────
// The host of the link and image popovers (#1697): a pdx-popover anchored to the selection, which
// takes the focus into its form and gives it back to the editor, at the same selection, when the
// form is done or cancelled with Escape. A press outside closes it and leaves the focus where it went.
//
// The selection survives the focus leaving the editor because the model keeps it: the popover saves
// it when it opens and dispatches it back when it closes, after focusing the editor, so the browser's
// own caret placement on focus is overwritten.

import type { EditorStateRef, TransactionRef } from '../state/plugin.js';
import type { Selection } from '../model/types.js';
import { createTransaction } from '../state/state.js';
import { uiText } from '../../shared/i18n';
import '../../popover/pdx-popover.pdx';
import '@pdxui/design/surfaces/inputs.css';
import '@pdxui/design/surfaces/choices.css';
import '@pdxui/design/surfaces/buttons.css';

/** What a popover needs of the editor: its state, a way to change it, and its editable element. */
export interface EditorHandle {
  readonly state: EditorStateRef;
  dispatch(tr: TransactionRef): void;
  readonly contentDOM: HTMLElement;
}

export interface EditorPopoverOptions {
  /** A class on the popover, `pdx-rt-link-popover` or `pdx-rt-image-popover`. */
  readonly className: string;
  /** Fills the popover; returns the control the focus goes to when it opens. */
  build(content: HTMLElement, close: (selection?: Selection) => void): HTMLElement | null;
  /** Called once the popover is gone, however it closed. */
  onClose?(): void;
}

interface PopoverHost extends HTMLElement {
  anchor: HTMLElement | null;
  trigger: string;
  placement: string;
  closeOnEscape: boolean;
  show(): void;
}

let current: { dismiss(): void } | null = null;
let fieldIds = 0;

/** A labelled input of a popover form, and the message that says why its value was refused. */
export interface PopoverField {
  readonly row: HTMLElement;
  readonly input: HTMLInputElement;
  /** Show `message` as the reason the value is refused, or clear it with null. */
  refuse(message: string | null): void;
}

/** A row with a label and an input named `name`; a checkbox puts its label after the box. */
export function popoverField(name: string, label: () => string, type = 'text'): PopoverField {
  const id = `pdx-rt-field-${++fieldIds}`;
  const row = document.createElement('div');
  // The design system's own input and checkbox, as a native control wears them.
  row.className = type === 'checkbox' ? 'pdx-rt-popover-check pdx-checkbox-wrap' : 'pdx-rt-popover-field';
  const input = document.createElement('input');
  input.type = type;
  input.name = name;
  input.id = id;
  input.className = type === 'checkbox' ? 'pdx-checkbox pdx-checkbox-sm' : 'pdx-input pdx-input-sm';
  const text = document.createElement('label');
  text.htmlFor = id;
  uiText(text, label);
  const error = document.createElement('p');
  error.className = 'pdx-rt-popover-error';
  error.id = `${id}-error`;
  error.hidden = true;
  if (type === 'checkbox') row.append(input, text);
  else row.append(text, input, error);
  return {
    row,
    input,
    refuse(message) {
      error.textContent = message ?? '';
      error.hidden = !message;
      if (message) {
        input.setAttribute('aria-invalid', 'true');
        input.setAttribute('aria-describedby', error.id);
      } else {
        input.removeAttribute('aria-invalid');
        input.removeAttribute('aria-describedby');
      }
    },
  };
}

/** A popover's title, the heading pdx-popover names its dialog after. */
export function popoverTitle(label: () => string): HTMLElement {
  const title = document.createElement('h2');
  title.className = 'pdx-rt-popover-title';
  uiText(title, label);
  return title;
}

/** A small button of a popover form: the design system's primary for the one that submits, ghost for the others. */
export function popoverButton(className: string, label: () => string, type: 'button' | 'submit' = 'button'): HTMLButtonElement {
  const button = document.createElement('button');
  button.type = type;
  button.className = `${type === 'submit' ? 'pdx-primary' : 'pdx-ghost'} ${className}`;
  button.setAttribute('size', 'sm');
  uiText(button, label);
  return button;
}

/** A tab of a popover: its name, and what fills its panel the first time it is chosen. */
export interface PopoverTab {
  readonly label: () => string;
  render(panel: HTMLElement): void;
}

let tabIds = 0;

/**
 * A tab list over `tabs`, each panel filled the first time its tab is chosen; the first is chosen to
 * begin with. The tabs are one tab stop: the arrows, Home and End move between them (the WAI-ARIA tabs
 * pattern, selection following focus). `onSelect` hears every choice, the first one included.
 */
export function popoverTabs(tabs: readonly PopoverTab[], onSelect?: (index: number, panel: HTMLElement) => void): HTMLElement {
  const wrap = document.createElement('div');
  wrap.className = 'pdx-rt-popover-tabs';
  const list = document.createElement('div');
  list.setAttribute('role', 'tablist');
  wrap.append(list);
  const base = `pdx-rt-tab-${++tabIds}`;
  const rendered = new Set<number>();

  const entries = tabs.map((source, i) => {
    const tab = document.createElement('button');
    tab.type = 'button';
    tab.className = 'pdx-rt-popover-tab';
    tab.id = `${base}-${i}`;
    tab.setAttribute('role', 'tab');
    uiText(tab, source.label);
    const panel = document.createElement('div');
    panel.id = `${base}-panel-${i}`;
    panel.setAttribute('role', 'tabpanel');
    panel.setAttribute('aria-labelledby', tab.id);
    tab.setAttribute('aria-controls', panel.id);
    list.append(tab);
    wrap.append(panel);
    return { tab, panel, source };
  });

  function select(index: number, focus: boolean): void {
    entries.forEach(({ tab, panel }, i) => {
      const on = i === index;
      tab.setAttribute('aria-selected', String(on));
      tab.tabIndex = on ? 0 : -1;
      panel.hidden = !on;
    });
    const { tab, panel, source } = entries[index];
    if (!rendered.has(index)) {
      rendered.add(index);
      source.render(panel);
    }
    onSelect?.(index, panel);
    if (focus) tab.focus();
  }

  entries.forEach(({ tab }, i) => {
    tab.addEventListener('click', () => select(i, false));
    tab.addEventListener('keydown', (e) => {
      const last = entries.length - 1;
      const to = e.key === 'ArrowRight' ? (i === last ? 0 : i + 1)
        : e.key === 'ArrowLeft' ? (i === 0 ? last : i - 1)
          : e.key === 'Home' ? 0 : e.key === 'End' ? last : -1;
      if (to < 0) return;
      e.preventDefault();
      select(to, true);
    });
  });
  select(0, false);
  return wrap;
}

/** Close the open editor popover, if any, leaving the focus where it is. */
export function closeEditorPopover(): void {
  current?.dismiss();
}

/** Where the selection is on screen; the editor's top edge when the browser cannot say. */
function selectionRect(editor: HTMLElement): DOMRect {
  const sel = editor.ownerDocument.getSelection();
  if (sel && sel.rangeCount > 0 && editor.contains(sel.getRangeAt(0).startContainer)) {
    const rect = sel.getRangeAt(0).getBoundingClientRect();
    if (rect.width || rect.height || rect.top || rect.left) return rect;
  }
  const box = editor.getBoundingClientRect();
  return new DOMRect(box.left, box.top, 0, Math.min(box.height, 24));
}

/**
 * Open a popover at the editor's selection. One is open at a time: opening another closes the first.
 */
export function openEditorPopover(editor: EditorHandle, options: EditorPopoverOptions): void {
  closeEditorPopover();
  const saved = editor.state.selection;

  // pdx-popover anchors to an element: a box over the selection, which no one sees or reads.
  const rect = selectionRect(editor.contentDOM);
  const anchor = document.createElement('span');
  anchor.className = 'pdx-rt-popover-anchor';
  anchor.setAttribute('aria-hidden', 'true');
  Object.assign(anchor.style, {
    position: 'fixed', top: `${rect.top}px`, left: `${rect.left}px`,
    width: `${rect.width}px`, height: `${rect.height}px`, pointerEvents: 'none',
  });

  const popover = document.createElement('pdx-popover') as PopoverHost;
  popover.classList.add('pdx-rt-popover', options.className);
  popover.trigger = 'manual';
  popover.placement = 'bottom-start';
  popover.closeOnEscape = false;
  popover.anchor = anchor;

  const content = document.createElement('div');
  content.className = 'pdx-rt-popover-content';
  let done = false;
  const handle = { dismiss: (): void => finish() };

  function finish(): void {
    if (done) return;
    done = true;
    if (current === handle) current = null;
    popover.remove();
    anchor.remove();
    options.onClose?.();
  }

  /** Close, and give the editor back its focus at `selection` — the one it had, unless told otherwise. */
  function close(selection: Selection = saved): void {
    finish();
    editor.contentDOM.focus();
    const tr = createTransaction(editor.state);
    tr.setSelection(selection);
    editor.dispatch(tr);
  }

  const focusTarget = options.build(content, close);
  content.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    // Escape cancels the popover and goes no further: not to a dialog the editor sits in.
    e.preventDefault();
    e.stopPropagation();
    close();
  });
  // Its own close — a press outside — leaves the focus where the press put it.
  popover.addEventListener('open-change', (e) => {
    if ((e as CustomEvent<{ value: boolean }>).detail?.value === false) finish();
  });

  // The content is in place before the popover mounts, so its slot projects it.
  popover.appendChild(content);
  document.body.append(anchor, popover);
  popover.show();
  requestAnimationFrame(() => { if (!done) focusTarget?.focus(); });
  current = handle;
}
