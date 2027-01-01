// ── Editor View ───────────────────────────────────────────────────
// The bridge between the document model and the DOM.
// Model is source of truth → DOM is a projection of model state.
// Synchronous reconciliation after each transaction (ProseMirror approach).

import { GLYPH_CLOSE, glyphElement } from '../../shared/glyph-data';
import type { DocNode, Mark, Pos, Selection } from '../model/types.js';
import { createNode, createText, isText, nodeSize, contentSize, textAt, textContent, sliceBetween, isInlineAtom, inlineAtomText } from '../model/node.js';
import { marksEq } from '../model/mark.js';
import { createSelection, selFrom, selTo, isCollapsed } from '../model/selection.js';
import {
  EditorState, EditorTransaction, createEditorState, applyTransaction, createTransaction,
  type EditorStateConfig,
} from '../state/state.js';
import { DOMObserver, type DOMObserverCallbacks } from './dom-observer.js';
import { CompositionHandler } from './composition.js';
import { DecorationSet } from './decoration.js';
import { domSelectionPoints, sameDOMSelection, type DOMSelectionPoints } from './dom-selection-points.js';
import { inputRuleContext, type InputRuleContext } from './input-rule-context.js';
import { keyString } from './keys.js';
import { nearestTextPos } from '../model/text-position.js';
import { storedIndent } from '../model/block-format.js';
import { storedFontFamily, storedFontSize, storedLineHeight } from '../model/font-format.js';
import { storedListStyle } from '../model/list-style.js';
import { handlePaste, handleDrop, type PasteDetail, type PasteOptions } from './paste.js';
import { caretAtPoint, DropCaret } from './drop.js';
import { clearPlainPaste, takePlainPaste } from './plain-paste-flag.js';
import { characterCount } from '../model/character-count.js';
import { toHTML } from '../format/html.js';
import type { SourceView } from './source-view.js';
import { codeHighlightPart } from './code-highlight-part.js';
import { prefetchPart, loadError } from '../../shared/lazy-part';
import { outdentListItemAt } from '../commands/list.js';
import { sanitizeUrl } from '@pdxui/core';
import { uiString } from '../../shared/i18n';
import '../rich-text-strings';

/** A shallow comparison of a node's attrs (for the incremental path). */
function attrsShallowEq(a: Record<string, unknown> | undefined, b: Record<string, unknown> | undefined): boolean {
    if (a === b) return true;
    const ka = Object.keys(a ?? {});
    const kb = Object.keys(b ?? {});
    if (ka.length !== kb.length) return false;
    for (const k of ka) {
        if ((a as Record<string, unknown>)[k] !== (b as Record<string, unknown>)[k]) return false;
    }
    return true;
}
import { joinBlockAfterContainer } from '../commands/join.js';
import { gridTemplate } from '../table/table-map.js';
import { isColorValue } from '../../shared/sanitize.js';
import type { ExtensionContext } from '../state/plugin.js';
import type { FileProvider } from '../../shared/file-provider';
import type { TrackedPos } from './image-files.js';

// ── Editor View ───────────────────────────────────────────────────

export interface EditorViewConfig extends EditorStateConfig {
  /** DOM element to mount into (or will be created) */
  element?: HTMLElement;
  /** Called on every state change */
  onUpdate?: (state: EditorState) => void;
  /** Called on focus */
  onFocus?: () => void;
  /** Called on blur */
  onBlur?: () => void;
  /** Called when the HTML source view opens or closes (#1867): the toolbar disables the rest. */
  onSourceToggle?: (open: boolean) => void;
  /** Intercept transactions before they're applied */
  filterTransaction?: (tr: EditorTransaction) => boolean;
  /**
   * The most characters the document may hold (#1865), read at each edit; 0 is no limit. An edit that
   * would take the document past it, and longer than it was, is refused, and a paste is cut to fit. A
   * document set from outside (`replaceDoc`) or brought back by undo is never refused.
   */
  maxLength?: () => number;
  /**
   * Commands of the element around the editor, not of its document (#1868): fullscreen and print. They
   * always run, take no state and change none; `execCommand` and the toolbar reach them by name, as
   * they reach the document's.
   */
  hostCommands?: Record<string, () => boolean>;
  /**
   * How a paste reads the clipboard (#1849), asked at each paste: `formatted` keeps clean formatting,
   * `plain` takes the text only. Ctrl/Cmd+Shift+V pastes the next paste as plain text either way.
   */
  pasteMode?: () => 'formatted' | 'plain';
  /**
   * Shown each paste before the cleanup (#1850): it may rewrite the detail, which is pasted as it is
   * left, and false cancels the paste.
   */
  onPaste?: (detail: PasteDetail) => boolean;
  /**
   * Where images are kept (#1712), read when one is inserted: with it a pasted or dropped image file is
   * uploaded and the image popover has Upload and Browse; without it a pasted image goes in as data.
   */
  fileProvider?: () => FileProvider | null;
  /**
   * The line that shows a pasted image uploading (#1712), the component's `upload` part. Without it the
   * view puts its own after the editing frame the first time one uploads.
   */
  uploadLine?: HTMLElement;
}

/** The view of each editing element: what reaches an extension is the element, and a panel opened from its shortcut needs the view. */
const viewsByElement = new WeakMap<HTMLElement, EditorView>();

/** The view whose editing element (`contentDOM`) is `element`, while it lives. */
export function editorViewOf(element: HTMLElement): EditorView | undefined {
  return viewsByElement.get(element);
}

export class EditorView {
  state: EditorState;
  readonly dom: HTMLElement;
  readonly contentDOM: HTMLElement;

  private domObserver: DOMObserver;
  private composition: CompositionHandler;
  private config: EditorViewConfig;
  private focused = false;
  private decorations: DecorationSet = DecorationSet.empty;
  /** The HTML source view (#1867), made the first time it opens. */
  private sourceView: SourceView | null = null;
  /** Its chunk while it loads, the first time the view opens: a second press then does nothing. */
  private sourceLoading: Promise<void> | null = null;
  private sourceMode = false;
  /** True while syncDOMSelection writes the DOM selection: the selectionchange it fires is ours. */
  private writingDOMSelection = false;
  /** The DOM selection as the last syncDOMSelection left it, to tell its queued echo from a user move. */
  private writtenDOMSelection: DOMSelectionPoints | null = null;
  /** The image being dragged inside the editor, from its dragstart to its drop or dragend. */
  private draggedImageNode: DocNode | null = null;
  /** The editor's own text being dragged (#1853), from its dragstart to its drop or dragend: a move. */
  private draggedText: { from: Pos; to: Pos; content: readonly DocNode[] } | null = null;
  /** The line at the drop point while something is dragged over the text (#1853), made on the first. */
  private dropCaret: DropCaret | null = null;
  /** Positions carried through every transaction until released: where a pasted image will go (#1712). */
  private readonly tracked = new Set<{ pos: Pos }>();
  /** What runs when the view is destroyed, besides its own teardown. */
  private readonly destroyHooks: (() => void)[] = [];

  constructor(config: EditorViewConfig) {
    this.config = config;
    // The commands and bindings read the editor element when they run, not now: it is created below.
    this.state = createEditorState({ ...config, getEditorElement: () => this.contentDOM ?? null });

    // Create or use provided DOM element
    this.dom = config.element ?? document.createElement('div');
    this.dom.classList.add('pdx-rt-editor');

    // The contenteditable element
    this.contentDOM = document.createElement('div');
    this.contentDOM.classList.add('pdx-rt-content');
    this.contentDOM.setAttribute('contenteditable', 'true');
    this.contentDOM.setAttribute('role', 'textbox');
    this.contentDOM.setAttribute('aria-multiline', 'true');
    this.contentDOM.setAttribute('spellcheck', 'true');
    this.contentDOM.setAttribute('autocorrect', 'on');
    this.contentDOM.setAttribute('autocapitalize', 'sentences');

    // Prevent default styles from host
    this.contentDOM.style.outline = 'none';
    this.contentDOM.style.whiteSpace = 'pre-wrap';
    this.contentDOM.style.wordWrap = 'break-word';
    this.contentDOM.style.overflowWrap = 'break-word';

    this.dom.appendChild(this.contentDOM);
    viewsByElement.set(this.contentDOM, this);

    // Setup DOM observer
    this.domObserver = new DOMObserver(this.contentDOM, this.createObserverCallbacks());

    // Setup composition handler
    this.composition = new CompositionHandler({
      getSelection: () => this.state.selection,
      getTextAtPos: (pos, length) => textAt(this.state.doc, pos, length),
      applyComposedText: (from, to, text) => {
        const tr = this.createTransaction();
        if (from !== to) tr.delete(from, to);
        tr.insertText(text, from);
        this.dispatch(tr);
      },
    });

    // Clean any stale state from HMR/previous lifecycle
    this.contentDOM.style.display = '';
    this.contentDOM.parentElement?.querySelector('.pdx-rt-source')?.remove();
    this.sourceMode = false;
    this.sourceView = null;

    // Initial render
    this.domObserver.suppressWhile(() => {
      this.renderDOM();
    });
    // The tokenizer, for the code block an author may type: asked for when the browser is idle.
    prefetchPart(codeHighlightPart, this.contentDOM);

    // Init extensions
    for (const ext of this.state.extensions) {
      ext.onInit?.({
        schema: this.state.schema,
        getState: () => this.state,
        dispatch: (tr) => this.dispatch(tr as EditorTransaction),
        getEditorElement: () => this.contentDOM,
      });
    }
  }

  // ── Public API ──────────────────────────────────────────────

  /** Where images are kept, read now (#1712); null without one. */
  get fileProvider(): FileProvider | null {
    return this.config.fileProvider?.() ?? null;
  }

  /**
   * `pos`, carried through every edit until released: an upload that ends later inserts where its paste
   * was, after whatever was typed meanwhile (#1712).
   */
  trackPos(pos: Pos): TrackedPos {
    const entry = { pos };
    this.tracked.add(entry);
    return {
      get pos() { return entry.pos; },
      release: () => { this.tracked.delete(entry); },
    };
  }

  /** The line under the editing frame that shows uploads: the component's, or one made here once. */
  get uploadLine(): HTMLElement {
    if (this.config.uploadLine) return this.config.uploadLine;
    const line = document.createElement('div');
    line.className = 'pdx-rt-upload';
    line.setAttribute('role', 'status');
    line.hidden = true;
    this.dom.after(line);
    this.config.uploadLine = line;
    this.onDestroy(() => line.remove());
    return line;
  }

  /** Run `fn` when the view is destroyed: a panel or a line it put beside the editor goes with it. */
  onDestroy(fn: () => void): void {
    this.destroyHooks.push(fn);
  }

  /** Create a new transaction */
  createTransaction(): EditorTransaction {
    return createTransaction(this.state);
  }

  /**
   * Whether `tr` takes the document past `maxLength`, and makes it longer than it was. A document set
   * from outside or by undo is not an edit to refuse.
   */
  private overLimit(tr: EditorTransaction): boolean {
    const max = this.config.maxLength?.() ?? 0;
    if (max <= 0 || tr.doc === this.state.doc) return false;
    if (tr.getMeta('replaceDoc') || tr.getMeta('historyDoc')) return false;
    const after = characterCount(tr.doc);
    return after > max && after > characterCount(this.state.doc);
  }

  /** Dispatch a transaction (apply changes) */
  dispatch(tr: EditorTransaction): void {
    if (this.config.filterTransaction && !this.config.filterTransaction(tr)) return;
    if (this.overLimit(tr)) {
      // A composition writes the DOM before the model: put it back to the document that stands.
      this.domObserver.suppressWhile(() => this.renderDOM());
      this.syncDOMSelection();
      return;
    }

    const prevState = this.state;
    this.state = applyTransaction(this.state, tr);

    // Detect doc change (either via steps or via history replacement)
    const docActuallyChanged = this.state.doc !== prevState.doc;

    // A tracked position follows the edit's steps; a document swapped whole has none, and keeps it.
    if (docActuallyChanged) for (const t of this.tracked) t.pos = tr.mapping.map(t.pos, -1);

    // Synchronous DOM update
    if (docActuallyChanged) {
      this.domObserver.suppressWhile(() => {
        if (tr.getMeta('historyDoc') || tr.getMeta('replaceDoc')) {
          // Doc was swapped entirely — full re-render
          this.renderDOM();
        } else {
          // Normal: incremental update
          this.updateDOM(prevState.doc, this.state.doc);
        }
      });
    }

    // Update DOM selection
    if (docActuallyChanged || this.state.selection !== prevState.selection) {
      this.syncDOMSelection();
    }

    // Scroll into view if requested
    if (tr.shouldScrollIntoView) {
      this.scrollCursorIntoView();
    }

    // Notify extensions
    const ctx: ExtensionContext = {
      schema: this.state.schema,
      getState: () => this.state,
      dispatch: (t) => this.dispatch(t as EditorTransaction),
      getEditorElement: () => this.contentDOM,
    };
    for (const ext of this.state.extensions) {
      ext.onUpdate?.(ctx, prevState, tr);
    }

    // Collect decorations from extensions
    this.decorations = DecorationSet.empty;
    for (const ext of this.state.extensions) {
      if (ext.decorations) {
        const decs = ext.decorations(this.state);
        if (decs.length > 0) {
          this.decorations = this.decorations.add([...decs]);
        }
      }
    }

    // Notify config callback
    this.config.onUpdate?.(this.state);
  }

  /** Execute a named command */
  execCommand(name: string): boolean {
    // Built-in commands
    if (name === 'toggleSource') return this.toggleSourceView();
    const host = this.config.hostCommands?.[name];
    if (host) return host();

    const cmd = this.state.commands[name];
    if (!cmd) return false;
    return cmd(this.state, (tr) => this.dispatch(tr as EditorTransaction));
  }

  /** Whether the HTML source view is open (#1867): the toolbar disables everything else meanwhile. */
  get sourceOpen(): boolean {
    return this.sourceMode;
  }

  /**
   * Open or close the HTML source view (#1867), an editable textarea in place of the editing area.
   * Closing it commits what was typed there, as one undo step (`source-view.ts`).
   */
  private toggleSourceView(): boolean {
    if (!this.sourceMode) {
      // Its module is a chunk loaded the first time it opens, as the editor's panels are: an editor
      // whose source is never looked at does not carry it. Closing needs no load: it is open.
      if (this.sourceView) this.openSourceView(this.sourceView);
      else if (!this.sourceLoading) {
        this.sourceLoading = import('./source-view.js').then(({ SourceView }) => {
          this.sourceLoading = null;
          // Not for a view destroyed while the chunk loaded.
          if (viewsByElement.get(this.contentDOM) === this) this.openSourceView(this.makeSourceView(SourceView));
        });
      }
    } else {
      this.sourceMode = false;
      this.sourceView?.commit();
      this.sourceView?.area.remove();
      this.contentDOM.style.display = '';
      this.config.onSourceToggle?.(false);
    }
    return true;
  }

  /** The source view, wired to this editor's document; made once. */
  private makeSourceView(Source: typeof SourceView): SourceView {
    // From the model's serialization, not the DOM's innerHTML, which holds editor UI.
    return this.sourceView ??= new Source({
      doc: () => this.state.doc,
      schema: () => this.state.schema,
      dir: () => editorDirection(this),
      editable: () => this.contentDOM.getAttribute('contenteditable') === 'true',
      replace: (doc) => {
        const tr = this.createTransaction();
        tr.setMeta('replaceDoc', doc);
        // An undo step of its own, never merged with the typing before it (#1867).
        tr.setMeta('historyStep', true);
        this.dispatch(tr);
      },
    });
  }

  /** The textarea in the editing area's place, filled from the document as it is now. */
  private openSourceView(source: SourceView): void {
    source.fill();
    this.sourceMode = true;
    this.contentDOM.style.display = 'none';
    this.contentDOM.after(source.area);
    source.area.focus();
    this.config.onSourceToggle?.(true);
  }

  /** Check if a command can execute (without dispatching) */
  canExecCommand(name: string): boolean {
    if (this.config.hostCommands?.[name]) return true;
    const cmd = this.state.commands[name];
    if (!cmd) return false;
    return cmd(this.state); // no dispatch = dry run
  }

  /** Focus the editor */
  focus(): void {
    this.contentDOM.focus();
  }

  /** Blur the editor */
  blur(): void {
    this.contentDOM.blur();
  }

  /**
   * A DOM range over the model positions [from, to] of the drawn document, or null when either has
   * no place in it. The find panel draws its matches with these (#1864).
   */
  domRange(from: Pos, to: Pos): Range | null {
    const start = this.posToDOM(from);
    const end = this.posToDOM(to);
    if (!start || !end) return null;
    const range = this.contentDOM.ownerDocument.createRange();
    range.setStart(start.node, start.offset);
    range.setEnd(end.node, end.offset);
    return range;
  }

  get isFocused(): boolean { return this.focused; }
  get isComposing(): boolean { return this.composition.isComposing; }

  /** Destroy the view and clean up */
  // Listeners the per-node widgets register on document (image resize/deselect):
  // they must be removed on destroy too — a destroy with an image selected or a
  // drag-resize in progress would leave them orphaned.
  private _docListeners: Array<[string, EventListener]> = [];

  private addDocListener(type: string, fn: EventListener): void {
    this._docListeners.push([type, fn]);
    document.addEventListener(type, fn);
  }

  private removeDocListener(type: string, fn: EventListener): void {
    document.removeEventListener(type, fn);
    const i = this._docListeners.findIndex(([t, f]) => t === type && f === fn);
    if (i >= 0) this._docListeners.splice(i, 1);
  }

  destroy(): void {
    const ctx: ExtensionContext = {
      schema: this.state.schema,
      getState: () => this.state,
      dispatch: (t) => this.dispatch(t as EditorTransaction),
      getEditorElement: () => this.contentDOM,
    };
    for (const ext of this.state.extensions) {
      ext.onDestroy?.(ctx);
    }
    for (const [t, f] of this._docListeners) document.removeEventListener(t, f);
    this._docListeners = [];
    for (const fn of this.destroyHooks.splice(0)) fn();
    this.tracked.clear();
    this.composition.destroy();
    this.domObserver.destroy();
    this.contentDOM.removeAttribute('contenteditable');
    viewsByElement.delete(this.contentDOM);
  }

  // ── DOM Rendering ───────────────────────────────────────────

  /** A code block was drawn without its colours: whether the tokenizer has been asked for. */
  private highlightAsked = false;

  /**
   * Load the tokenizer and draw the document again with it: the whole content, as a document swapped
   * whole is drawn, with the selection put back where the model has it. Not in the middle of a
   * composition, whose text the DOM holds before the model does: it waits for the composition to end.
   */
  private highlightWhenLoaded(): void {
    if (this.highlightAsked) return;
    this.highlightAsked = true;
    const draw = (): void => {
      if (viewsByElement.get(this.contentDOM) !== this) return;
      if (this.composition.isComposing) { setTimeout(draw, 100); return; }
      this.domObserver.suppressWhile(() => this.renderDOM());
      this.syncDOMSelection();
    };
    codeHighlightPart.load().then(draw, (error: unknown) => {
      // The code stays readable as text; the next code block drawn asks again.
      this.highlightAsked = false;
      loadError(this.contentDOM, error);
    });
  }

  /** Full re-render of content DOM from model */
  private renderDOM(): void {
    const fragment = this.renderNode(this.state.doc);
    this.contentDOM.innerHTML = '';
    while (fragment.firstChild) {
      this.contentDOM.appendChild(fragment.firstChild);
    }
  }

  /** Incremental DOM update: diff old and new doc, patch only changed nodes. */
  private updateDOM(oldDoc: DocNode, newDoc: DocNode): void {
    if (oldDoc === newDoc) return; // same reference = no change
    this.updateChildren(this.contentDOM, oldDoc.content, newDoc.content);
  }

  /** Diff and patch children of a DOM parent node. */
  private updateChildren(parentDOM: Node, oldChildren: readonly DocNode[], newChildren: readonly DocNode[]): void {
    const domNodes = Array.from(parentDOM.childNodes);
    const maxLen = Math.max(oldChildren.length, newChildren.length);

    for (let i = 0; i < maxLen; i++) {
      const oldChild = oldChildren[i];
      const newChild = newChildren[i];

      if (!newChild) {
        // Node was removed
        if (domNodes[i]) parentDOM.removeChild(domNodes[i]);
        continue;
      }

      if (!oldChild) {
        // Node was added
        const frag = this.renderNode(createNode('doc', {}, [newChild]));
        parentDOM.appendChild(frag.firstChild!);
        continue;
      }

      if (oldChild === newChild) continue; // unchanged

      const domChild = domNodes[i];
      if (!domChild) {
        // DOM node missing — append
        const frag = this.renderNode(createNode('doc', {}, [newChild]));
        parentDOM.appendChild(frag.firstChild!);
        continue;
      }

      // Same type?
      if (oldChild.type === newChild.type) {
        if (isText(oldChild) && isText(newChild)) {
          // Text node changed: update text content and marks
          if (oldChild.text !== newChild.text || !marksEq(oldChild.marks, newChild.marks)) {
            const newDom = this.renderTextWithMarks(newChild.text!, newChild.marks);
            parentDOM.replaceChild(newDom, domChild);
          }
        } else if (!attrsShallowEq(oldChild.attrs, newChild.attrs)) {
          // Changed attrs (heading level, ol start, align...): re-render the
          // node, or the incremental path would ignore them.
          const frag = this.renderNode(createNode('doc', {}, [newChild]));
          parentDOM.replaceChild(frag.firstChild!, domChild);
        } else {
          // Same element type: recurse into children
          this.updateChildren(domChild, oldChild.content, newChild.content);
        }
      } else {
        // Different type: full replace
        const frag = this.renderNode(createNode('doc', {}, [newChild]));
        parentDOM.replaceChild(frag.firstChild!, domChild);
      }
    }

    // Remove excess DOM nodes
    while (parentDOM.childNodes.length > newChildren.length) {
      parentDOM.removeChild(parentDOM.lastChild!);
    }
  }

  /** Render a model node's CHILDREN into a DocumentFragment.
   *  Used for the doc node (whose children go directly into contentDOM). */
  private renderNode(node: DocNode): DocumentFragment {
    const frag = document.createDocumentFragment();
    for (const child of node.content) {
      frag.appendChild(this.renderSingleNode(child));
    }
    return frag;
  }

  /** Render a single model node (element or text) into a DOM node. */
  private renderSingleNode(node: DocNode): Node {
    if (isText(node)) {
      return this.renderTextWithMarks(node.text!, node.marks);
    }

    // Special case: code block with syntax highlighting
    if (node.type === 'codeBlock') {
      const pre = document.createElement('pre');
      const code = document.createElement('code');
      const lang = (node.attrs.language as string) || '';
      if (lang) code.className = `language-${lang}`;
      const text = node.content.map(c => c.text ?? '').join('');
      // The tokenizer is a part of the view (code-highlight-part.ts): until it has arrived the code
      // is drawn as the text it is, and drawn again, coloured, when it does.
      const highlight = lang ? codeHighlightPart.loaded : null;
      if (highlight) {
        code.innerHTML = highlight.highlightToHTML(text, lang);
      } else {
        code.textContent = text || '\u200B';
        if (lang) this.highlightWhenLoaded();
      }
      pre.appendChild(code);
      return pre;
    }

    const el = this.createElementForNode(node);
    if (!el) return document.createTextNode('');

    // Render children recursively
    for (const child of node.content) {
      el.appendChild(this.renderSingleNode(child));
    }

    // Empty block? Add <br> placeholder so it's visible/clickable. Not in a chip: it shows its text.
    if (isInlineAtom(node)) return el;
    if (node.content.length === 0 ||
        (node.content.length === 1 && isText(node.content[0]) && node.content[0].text === '')) {
      el.appendChild(document.createElement('br'));
    }

    return el;
  }

  private createElementForNode(node: DocNode): HTMLElement | null {
    switch (node.type) {
      case 'paragraph': return aligned(document.createElement('p'), node);
      case 'heading': {
        const level = Math.min(6, Math.max(1, (node.attrs.level as number) || 1));
        return aligned(document.createElement(`h${level}`), node);
      }
      case 'blockquote': return document.createElement('blockquote');
      case 'codeBlock': {
        const pre = document.createElement('pre');
        const code = document.createElement('code');
        if (node.attrs.language) code.className = `language-${node.attrs.language}`;
        pre.appendChild(code);
        return pre;
      }
      case 'bulletList': return listStyled(document.createElement('ul'), node);
      case 'orderedList': {
        const ol = listStyled(document.createElement('ol'), node);
        if (node.attrs.start && node.attrs.start !== 1) ol.start = node.attrs.start as number;
        return ol;
      }
      case 'taskList': {
        const ul = document.createElement('ul');
        ul.classList.add('pdx-rt-task-list');
        return ul;
      }
      case 'listItem': return document.createElement('li');
      case 'taskItem': {
        const li = document.createElement('li');
        li.classList.add('pdx-rt-task-item');
        const checkbox = document.createElement('input');
        checkbox.type = 'checkbox';
        checkbox.checked = node.attrs.checked as boolean || false;
        checkbox.classList.add('pdx-rt-task-checkbox');
        checkbox.addEventListener('click', (e) => {
          e.preventDefault();
          // Toggle checked state in model
          this.toggleTaskItem(node);
        });
        li.prepend(checkbox);
        return li;
      }
      case 'image': {
        const figure = document.createElement('figure');
        figure.classList.add('pdx-rt-image');
        figure.contentEditable = 'false'; // atom: not editable
        const align = (node.attrs.align as string) || 'center';
        figure.dataset.align = align;

        // Image element
        const img = document.createElement('img');
        // data:image/* is the format of the paste/drop (FileReader): sanitizeUrl
        // refuses it (rightly for links, not for images), and every pasted image
        // would render empty. Only the image/ subtype is
        // allowed: data:text/html and the others stay blocked.
        const rawSrc = node.attrs.src as string;
        img.src = /^data:image\//i.test(rawSrc) ? rawSrc : (sanitizeUrl(rawSrc) ?? '');
        if (node.attrs.alt != null) img.alt = node.attrs.alt as string;
        if (node.attrs.title) img.title = node.attrs.title as string;
        if (node.attrs.width) img.style.width = `${node.attrs.width}px`;
        img.draggable = false; // prevent native img drag

        // ── Image wrapper (inline-block so resize handle follows) ──
        const imgWrap = document.createElement('div');
        imgWrap.classList.add('pdx-rt-image-wrap');

        // ── Resize handle ──
        const resizeHandle = document.createElement('div');
        resizeHandle.classList.add('pdx-rt-image-resize');
        let startX = 0, startW = 0;
        resizeHandle.addEventListener('mousedown', (e) => {
          e.preventDefault();
          e.stopPropagation();
          startX = e.clientX;
          startW = img.offsetWidth;
          const onMove = (ev: MouseEvent) => {
            const newW = Math.max(50, startW + (ev.clientX - startX));
            img.style.width = `${newW}px`;
          };
          const onUp = () => {
            this.removeDocListener('mousemove', onMove as EventListener);
            this.removeDocListener('mouseup', onUp as EventListener);
            this.updateImageAttr(node, { width: img.offsetWidth });
          };
          this.addDocListener('mousemove', onMove as EventListener);
          this.addDocListener('mouseup', onUp as EventListener);
        });

        // ── Alignment + delete toolbar (positioned relative to imgWrap) ──
        const toolbar = document.createElement('div');
        toolbar.classList.add('pdx-rt-image-toolbar');
        toolbar.style.display = 'none';
        const alignIcons: Record<string, string> = { left: '⬅', center: '⬌', right: '➡', full: '↔' };
        // Registry keys, one per alignment: 'left' is a value, not a word a translation can reuse.
        const alignLabels: Record<string, string> = {
          left: 'alignLeft', center: 'alignCenter', right: 'alignRight', full: 'alignFull',
        };
        for (const a of ['left', 'center', 'right', 'full']) {
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.textContent = alignIcons[a];
          // The arrow glyph would be the accessible name; the label names the action instead.
          const alignName = uiString('rich-text', alignLabels[a]);
          btn.title = alignName;
          btn.setAttribute('aria-label', alignName);
          btn.classList.add('pdx-rt-image-align-btn');
          if (a === align) btn.classList.add('pdx-rt-active');
          btn.addEventListener('mousedown', (e) => {
            e.preventDefault();
            e.stopPropagation();
            this.updateImageAttr(node, { align: a });
          });
          toolbar.appendChild(btn);
        }
        // The text alternative (#1712): a pasted image has none until it is given here.
        const altBtn = document.createElement('button');
        altBtn.type = 'button';
        altBtn.dataset.action = 'alt';
        const altName = uiString('rich-text', 'imageAlt');
        altBtn.textContent = altName;
        altBtn.setAttribute('aria-label', altName);
        altBtn.classList.add('pdx-rt-image-align-btn', 'pdx-rt-image-alt');
        // Said on the button when the image has none, so it is seen before it is read out.
        if (node.attrs.alt == null) altBtn.classList.add('pdx-rt-image-alt-missing');
        altBtn.addEventListener('mousedown', (e) => {
          e.preventDefault();
          e.stopPropagation();
          void import('./image-popover.js').then(({ openAltPopover }) => openAltPopover(
            this, (node.attrs.alt as string | null) ?? null, (alt) => this.updateImageAttr(node, { alt }),
          ));
        });
        toolbar.appendChild(altBtn);
        const delBtn = document.createElement('button');
        delBtn.type = 'button';
        delBtn.replaceChildren(glyphElement(GLYPH_CLOSE));
        const removeName = uiString('rich-text', 'removeImage');
        delBtn.title = removeName;
        delBtn.setAttribute('aria-label', removeName);
        delBtn.classList.add('pdx-rt-image-align-btn', 'pdx-rt-image-del');
        delBtn.addEventListener('mousedown', (e) => {
          e.preventDefault();
          e.stopPropagation();
          this.removeImageNode(node);
        });
        toolbar.appendChild(delBtn);

        // ── Caption ──
        const cap = document.createElement('figcaption');
        cap.classList.add('pdx-rt-image-caption');
        cap.contentEditable = 'true';
        cap.textContent = (node.attrs.caption as string) || '';
        cap.setAttribute('placeholder', 'Add caption...');
        // Stop editor from intercepting caption input
        cap.addEventListener('beforeinput', (e) => e.stopPropagation());
        cap.addEventListener('keydown', (e) => e.stopPropagation());
        cap.addEventListener('blur', () => {
          this.updateImageAttr(node, { caption: cap.textContent || '' });
        });

        // Click on image → select + show toolbar
        imgWrap.addEventListener('click', (e) => {
          if ((e.target as HTMLElement).closest('.pdx-rt-image-caption')) return;
          e.stopPropagation();
          figure.classList.add('pdx-rt-image-selected');
          toolbar.style.display = 'flex';
        });

        // Click outside → deselect
        const deselect = (e: MouseEvent) => {
          if (!figure.contains(e.target as Node)) {
            figure.classList.remove('pdx-rt-image-selected');
            toolbar.style.display = 'none';
            this.removeDocListener('click', deselect as EventListener);
          }
        };
        figure.addEventListener('click', () => {
          setTimeout(() => this.addDocListener('click', deselect as EventListener), 0);
        });

        // Drag & drop: make figure draggable to reposition in document
        figure.draggable = true;
        figure.addEventListener('dragstart', (e) => {
          e.dataTransfer!.effectAllowed = 'move';
          e.dataTransfer!.setData('text/plain', '__pdx-image-drag__');
          this.draggedImageNode = node;
          figure.classList.add('pdx-rt-image-dragging');
        });
        figure.addEventListener('dragend', () => {
          figure.classList.remove('pdx-rt-image-dragging');
          this.draggedImageNode = null;
        });

        // Assemble: toolbar inside imgWrap (positioned relative to image)
        imgWrap.appendChild(img);
        imgWrap.appendChild(resizeHandle);
        imgWrap.appendChild(toolbar);
        figure.appendChild(imgWrap);
        figure.appendChild(cap);

        return figure;
      }
      // A video from the allow-list (#1872): its 16:9 frame now, so nothing moves, and the player and its
      // remove button from a chunk loaded with the first video. Removed as an image is.
      case 'embed': {
        const figure = document.createElement('figure');
        figure.className = 'pdx-rt-embed';
        figure.contentEditable = 'false';
        const frame = document.createElement('div');
        frame.className = 'pdx-rt-embed-frame';
        figure.appendChild(frame);
        void import('./embed-view.js').then(({ fillEmbed }) => fillEmbed(figure, frame, node, () => this.removeImageNode(node)));
        return figure;
      }
      case 'horizontalRule': return document.createElement('hr');
      case 'hardBreak': return document.createElement('br');
      // A mention or a variable (#1699): a chip the caret cannot enter, its text what it shows.
      case 'mention': case 'variable': {
        const chip = document.createElement('span');
        chip.className = node.type === 'mention' ? 'pdx-rt-mention' : 'pdx-rt-variable';
        chip.contentEditable = 'false';
        if (node.type === 'mention') chip.dataset.mention = String(node.attrs.id ?? '');
        else chip.dataset.variable = String(node.attrs.key ?? '');
        chip.textContent = inlineAtomText(node);
        return chip;
      }
      case 'table': {
        const table = document.createElement('div');
        table.classList.add('pdx-rt-table');
        // An editable table is a grid (#1862); table-dom.ts sets what depends on the whole table: each
        // cell's role and place, the selection.
        table.setAttribute('role', 'grid');
        // A column for each column of the table's grid, spans counted: a grid with no columns put every
        // cell on a line of its own (#1527). The stored widths as shares, else equal ones.
        table.style.gridTemplateColumns = gridTemplate(node);
        return table;
      }
      case 'tableRow': {
        const row = document.createElement('div');
        row.classList.add('pdx-rt-table-row');
        row.setAttribute('role', 'row');
        return row;
      }
      case 'tableCell': {
        const cell = document.createElement('div');
        cell.classList.add('pdx-rt-table-cell');
        cell.setAttribute('role', node.attrs.header ? 'columnheader' : 'gridcell');
        if ((node.attrs.colspan as number) > 1) cell.style.gridColumn = `span ${node.attrs.colspan}`;
        if ((node.attrs.rowspan as number) > 1) cell.style.gridRow = `span ${node.attrs.rowspan}`;
        // The cell's own colour (#1862), when it is one: a custom property would take anything.
        // rich-text.css paints it and picks the text's colour from it, so it reads in either scheme.
        if (typeof node.attrs.background === 'string' && isColorValue(node.attrs.background)) {
          cell.style.setProperty('--_pdx-rt-cell-bg', node.attrs.background);
          cell.classList.add('pdx-rt-cell-bg');
        }
        return cell;
      }
      default: {
        // Unknown node type — render as div
        const div = document.createElement('div');
        div.dataset.nodeType = node.type;
        return div;
      }
    }
  }

  private renderTextWithMarks(text: string, marks: readonly Mark[]): Node {
    if (text === '' || marks.length === 0) {
      return document.createTextNode(text || '\u200B'); // ZWS for empty text
    }

    // Nest mark elements: bold wraps italic wraps text
    let current: Node = document.createTextNode(text);
    for (const mark of marks) {
      const el = this.createElementForMark(mark);
      el.appendChild(current);
      current = el;
    }
    return current;
  }

  private createElementForMark(mark: Mark): HTMLElement {
    switch (mark.type) {
      case 'bold': return document.createElement('strong');
      case 'italic': return document.createElement('em');
      case 'underline': {
        const u = document.createElement('u');
        return u;
      }
      case 'strike': return document.createElement('s');
      case 'code': return document.createElement('code');
      case 'link': {
        const a = document.createElement('a');
        a.href = sanitizeUrl(mark.attrs.href as string) ?? '#'; // block javascript:/data: from pasted/typed links
        if (mark.attrs.title) a.title = mark.attrs.title as string;
        if (mark.attrs.target) a.target = mark.attrs.target as string;
        a.rel = 'noopener noreferrer';
        return a;
      }
      case 'highlight': {
        const span = document.createElement('mark');
        if (mark.attrs.color && mark.attrs.color !== 'yellow') {
          span.style.backgroundColor = mark.attrs.color as string;
        }
        return span;
      }
      case 'textColor': {
        const span = document.createElement('span');
        span.style.color = mark.attrs.color as string;
        return span;
      }
      // The theme's size and family (#1863): the attribute the stylesheet draws, only for a listed value.
      case 'fontSize': {
        const span = document.createElement('span');
        const size = storedFontSize(mark.attrs.size);
        if (size) span.dataset.pdxSize = size;
        return span;
      }
      case 'fontFamily': {
        const span = document.createElement('span');
        const family = storedFontFamily(mark.attrs.family);
        if (family) span.dataset.pdxFont = family;
        return span;
      }
      case 'subscript': return document.createElement('sub');
      case 'superscript': return document.createElement('sup');
      default: {
        const span = document.createElement('span');
        span.dataset.markType = mark.type;
        return span;
      }
    }
  }

  // ── Selection Sync ──────────────────────────────────────────

  /** Sync model selection → DOM selection */
  private syncDOMSelection(): void {
    if (this.composition.isComposing) return;

    const sel = this.state.selection;
    const domSel = document.getSelection();
    if (!domSel) return;

    // Each write below fires selectionchange: synchronously in happy-dom, queued in a browser. Read
    // back as a user move, the collapsed range between addRange() and extend() would reset the
    // model, which syncs again, and one Ctrl+A would recurse until the stack runs out.
    this.writingDOMSelection = true;
    try {
      const anchorInfo = this.posToDOM(sel.anchor);
      const headInfo = isCollapsed(sel) ? anchorInfo : this.posToDOM(sel.head);

      if (!anchorInfo || !headInfo) return;

      const range = document.createRange();
      range.setStart(anchorInfo.node, anchorInfo.offset);

      domSel.removeAllRanges();
      if (isCollapsed(sel)) {
        range.collapse(true);
        domSel.addRange(range);
      } else {
        domSel.addRange(range);
        domSel.extend(headInfo.node, headInfo.offset);
      }
    } catch (err) {
      // The editor keeps its own selection: what the DOM shows now is recorded below as ours, so
      // the half-written DOM selection is never read back into the model.
      console.warn('[pdx-rich-text] the DOM selection could not follow the editor selection; '
        + 'the editor keeps its own.', err);
    } finally {
      this.writingDOMSelection = false;
      this.writtenDOMSelection = domSelectionPoints(domSel);
    }
  }

  /** Read DOM selection → model selection */
  private readDOMSelection(): Selection | null {
    const domSel = document.getSelection();
    if (!domSel || domSel.rangeCount === 0) return null;
    if (!this.contentDOM.contains(domSel.anchorNode)) return null;

    const anchor = this.domToPos(domSel.anchorNode!, domSel.anchorOffset);
    const head = domSel.isCollapsed ? anchor : this.domToPos(domSel.focusNode!, domSel.focusOffset);

    if (anchor === null || head === null) return null;
    // A caret the browser put between blocks (after a list's last item, say) has no text to type
    // into: it is read as the nearest place that has (#1893). A range keeps its ends.
    if (anchor === head) {
      const caret = nearestTextPos(this.state.doc, anchor, this.state.schema);
      return createSelection(caret, caret);
    }
    return createSelection(anchor, head);
  }

  // ── Position Mapping (DOM ↔ Model) ─────────────────────────
  //
  // Content positions in the model:
  //   doc content pos 0 = before first child
  //   For each child: offset in content, then +1 for open tag → content inside child
  //
  // DOM mapping:
  //   contentDOM corresponds to doc node
  //   contentDOM.childNodes[i] corresponds to doc.content[i]

  /** Map model content position → DOM node + offset */
  private posToDOM(pos: Pos): { node: Node; offset: number } | null {
    // Walk model and DOM in parallel
    return this.posToDOMInner(this.contentDOM, this.state.doc.content, pos, 0);
  }

  private posToDOMInner(
    parentDOM: Node, modelChildren: readonly DocNode[], pos: Pos, offset: number,
  ): { node: Node; offset: number } | null {
    const domChildren = Array.from(parentDOM.childNodes);

    for (let i = 0; i < modelChildren.length; i++) {
      const child = modelChildren[i];
      const size = nodeSize(child);

      if (isText(child)) {
        // Text child occupies [offset, offset + text.length)
        if (pos >= offset && pos <= offset + child.text!.length) {
          const textDom = findTextNode(domChildren[i]);
          if (textDom) return { node: textDom, offset: pos - offset };
          // Fallback: position in parent
          return { node: parentDOM, offset: i + (pos > offset ? 1 : 0) };
        }
      } else {
        // Element child occupies [offset, offset + size)
        // offset = the element's open tag position (in parent content)
        // offset + 1 = start of element's content
        // offset + size - 1 = element's close tag
        if (pos === offset) {
          // At the element's open tag → position before this element in parent
          return { node: parentDOM, offset: i };
        }
        if (pos > offset && pos < offset + size) {
          // Inside this element's content
          const contentPos = pos - offset - 1; // content-relative within this child
          const domChild = domChildren[i];
          if (domChild) {
            return this.posToDOMInner(domChild, child.content, contentPos, 0);
          }
        }
      }

      offset += size;
    }

    // Position at end of content
    if (pos >= offset) {
      return { node: parentDOM, offset: parentDOM.childNodes.length };
    }

    return null;
  }

  /** Map DOM node + offset → model content position */
  private domToPos(domNode: Node, domOffset: number): Pos | null {
    return this.domToPosInner(this.contentDOM, this.state.doc.content, domNode, domOffset, 0);
  }

  private domToPosInner(
    parentDOM: Node, modelChildren: readonly DocNode[],
    targetNode: Node, targetOffset: number, baseOffset: number,
  ): Pos | null {
    const domChildren = Array.from(parentDOM.childNodes);

    // Target is the parent itself — map domOffset to model position
    if (targetNode === parentDOM) {
      let offset = baseOffset;
      for (let i = 0; i < targetOffset && i < modelChildren.length; i++) {
        offset += nodeSize(modelChildren[i]);
      }
      return offset;
    }

    // Search children
    let offset = baseOffset;
    for (let i = 0; i < modelChildren.length && i < domChildren.length; i++) {
      const child = modelChildren[i];
      const size = nodeSize(child);
      const domChild = domChildren[i];

      if (isText(child)) {
        const textDom = findTextNode(domChild);
        if (textDom && targetNode === textDom) {
          // Clamp offset to model text length (DOM may have ZWS placeholder)
          const modelLen = child.text!.length;
          return offset + Math.min(targetOffset, modelLen);
        }
        // Check if target is within this DOM child (mark wrappers)
        if (domChild.contains(targetNode)) {
          const textDom2 = findTextNode(domChild);
          if (textDom2 && targetNode === textDom2) {
            const modelLen = child.text!.length;
            return offset + Math.min(targetOffset, modelLen);
          }
          return offset;
        }
      } else {
        if (isInlineAtom(child) && (targetNode === domChild || domChild.contains(targetNode))) {
          // Inside a chip (#1699), which has no positions of its own: before it at its very start,
          // after it anywhere else.
          const atStart = targetOffset === 0 && (targetNode === domChild || targetNode === domChild.firstChild);
          return atStart ? offset : offset + 1;
        }
        if (targetNode === domChild) {
          // At the element boundary
          return offset + (targetOffset === 0 ? 1 : size - 1);
        }
        if (domChild.contains(targetNode)) {
          // Inside this element — recurse
          const contentOffset = offset + 1; // skip open tag
          const result = this.domToPosInner(domChild, child.content, targetNode, targetOffset, contentOffset);
          if (result !== null) return result;
        }
      }

      offset += size;
    }

    return null;
  }

  // ── Input Handling ──────────────────────────────────────────

  private createObserverCallbacks(): DOMObserverCallbacks {
    return {
      onInput: (type, data, targetRange) => this.handleInput(type, data, targetRange),
      onCompositionStart: (data) => this.composition.onCompositionStart(data),
      onCompositionUpdate: (data) => this.composition.onCompositionUpdate(data),
      onCompositionEnd: (data) => this.composition.onCompositionEnd(data),
      onSelectionChange: () => this.handleSelectionChange(),
      onMutation: (mutations) => this.handleMutations(mutations),
      onKeyDown: (e) => this.handleKeyDown(e),
      onCopy: (e) => this.handleCopy(e),
      onCut: (e) => this.handleCut(e),
      onPaste: (e) => this.handlePaste(e),
      onFocus: () => this.handleFocus(),
      onBlur: () => this.handleBlur(),
      onDrop: (e) => this.handleDrop(e),
      onDragOver: (e) => this.handleDragOver(e),
      // Leaving for a child of the text is still over it: the next dragover places the line.
      onDragLeave: (e) => {
        if (!(e.relatedTarget instanceof Node && this.contentDOM.contains(e.relatedTarget))) this.dropCaret?.hide();
      },
      onDragStart: (e) => this.handleDragStart(e),
      onDragEnd: () => {
        this.draggedText = null;
        this.dropCaret?.hide();
      },
    };
  }

  private handleInput(type: string, data: string | null, _targetRange: StaticRange | null): void {
    const tr = this.createTransaction();

    switch (type) {
      case 'insertText':
        if (data) {
          if (this.tryInputRules(data) !== 'none') return;
          tr.insertText(data);
          tr.scrollIntoView();
          this.dispatch(tr);
        }
        break;

      case 'insertParagraph': {
        // A rule Enter fires (a code fence, an autolink); one that takes the Enter's place ends here.
        const ruled = this.tryInputRules('\n');
        if (ruled === 'consumed') return;
        // Enter key — check if cursor is in an empty paragraph inside a wrapper
        // If so, exit the wrapper instead of splitting
        if (this.tryExitWrapper()) return;
        // A rule that applied changed the document: the split starts from the state it left.
        const splitTr = ruled === 'applied' ? this.createTransaction() : tr;
        splitTr.split();
        splitTr.scrollIntoView();
        this.dispatch(splitTr);
        break;
      }

      case 'insertLineBreak':
        // Shift+Enter — insert hard break
        tr.insert(selFrom(this.state.selection), createNode('hardBreak'));
        tr.scrollIntoView();
        this.dispatch(tr);
        break;

      case 'deleteContentBackward':
        this.handleBackspace(tr);
        break;

      case 'deleteContentForward':
        this.handleDelete(tr);
        break;

      case 'deleteWordBackward':
        this.handleWordDelete(tr, -1);
        break;

      case 'deleteWordForward':
        this.handleWordDelete(tr, 1);
        break;

      case 'formatBold':
        this.execCommand('toggleBold');
        break;

      case 'formatItalic':
        this.execCommand('toggleItalic');
        break;

      case 'formatUnderline':
        this.execCommand('toggleUnderline');
        break;

      case 'historyUndo':
        this.execCommand('undo');
        break;

      case 'historyRedo':
        this.execCommand('redo');
        break;

      default:
        // Unhandled input type — log for debugging
        break;
    }
  }

  private handleBackspace(tr: EditorTransaction): void {
    const sel = this.state.selection;
    const from = selFrom(sel);
    const to = selTo(sel);

    if (from !== to) {
      tr.delete(from, to);
      tr.scrollIntoView();
      this.dispatch(tr);
      return;
    }

    if (from <= 0) return;

    // Backspace at the start of a list item → outdent THAT item to a paragraph
    // (Word/Docs classic), instead of merging it into the previous block.
    const outdent = outdentListItemAt(this.state.doc, from);
    if (outdent) {
      const tr2 = this.createTransaction();
      tr2.setMeta('replaceDoc', outdent.doc);
      tr2.setMeta('historySel', { anchor: outdent.selPos, head: outdent.selPos, type: 'text' as const });
      this.dispatch(tr2);
      return;
    }

    // Backspace at the start of a paragraph that follows a list/blockquote →
    // merge it into the container's last textblock, landing the cursor INSIDE
    // (so a following Enter splits the last item, not a no-op at the doc end).
    const joinAfter = joinBlockAfterContainer(this.state.doc, from);
    if (joinAfter) {
      const tr2 = this.createTransaction();
      tr2.setMeta('replaceDoc', joinAfter.doc);
      tr2.setMeta('historySel', { anchor: joinAfter.selPos, head: joinAfter.selPos, type: 'text' as const });
      this.dispatch(tr2);
      return;
    }

    // Check if cursor is at the start of a block — join with previous block
    const doc = this.state.doc;
    let offset = 0;
    for (let i = 0; i < doc.content.length; i++) {
      const child = doc.content[i];
      const size = nodeSize(child);

      // Cursor is at offset + 1 = start of this block's content
      if (from === offset + 1 && i > 0 && !isText(child)) {
        // Join this block with the previous one
        const prev = doc.content[i - 1];
        if (!isText(prev) && (prev.type === 'paragraph' || prev.type === 'heading') &&
            (child.type === 'paragraph' || child.type === 'heading')) {
          const merged = createNode(prev.type, prev.attrs,
            [...prev.content, ...child.content].filter(c => !isText(c) || c.text !== ''),
          );
          const newChildren = [...doc.content];
          newChildren.splice(i - 1, 2, merged);
          const newDoc = createNode(doc.type, doc.attrs, newChildren, doc.marks);
          // Cursor at the join point (end of prev content)
          const prevContentLen = prev.content.reduce((s, c) => s + (isText(c) ? c.text!.length : nodeSize(c)), 0);
          const cursorPos = offset - 1 + prevContentLen; // inside prev, at end of its text
          const tr2 = this.createTransaction();
          tr2.setMeta('replaceDoc', newDoc);
          tr2.setMeta('historySel', { anchor: cursorPos, head: cursorPos, type: 'text' as const });
          this.dispatch(tr2);
          return;
        }
      }

      offset += size;
    }

    // Normal backspace: delete one character
    tr.delete(from - 1, from);
    tr.scrollIntoView();
    this.dispatch(tr);
  }

  private handleDelete(tr: EditorTransaction): void {
    const sel = this.state.selection;
    const from = selFrom(sel);
    const to = selTo(sel);
    const docEnd = contentSize(this.state.doc);

    if (from !== to) {
      tr.delete(from, to);
    } else if (to < docEnd) {
      tr.delete(to, to + 1);
    }
    tr.scrollIntoView();
    this.dispatch(tr);
  }

  private handleWordDelete(tr: EditorTransaction, direction: -1 | 1): void {
    const sel = this.state.selection;
    const pos = direction === -1 ? selFrom(sel) : selTo(sel);

    // Find word boundary
    const text = textContent(this.state.doc);
    let boundary = pos;

    if (direction === -1) {
      // Scan backwards past whitespace, then past word chars
      while (boundary > 0 && /\s/.test(text[boundary - 1] ?? '')) boundary--;
      while (boundary > 0 && /\S/.test(text[boundary - 1] ?? '')) boundary--;
      tr.delete(boundary, pos);
    } else {
      while (boundary < text.length && /\s/.test(text[boundary] ?? '')) boundary++;
      while (boundary < text.length && /\S/.test(text[boundary] ?? '')) boundary++;
      tr.delete(pos, boundary);
    }

    tr.scrollIntoView();
    this.dispatch(tr);
  }

  private handleSelectionChange(): void {
    // Our own write, or its echo: the DOM shows what syncDOMSelection left, not a user move.
    if (this.writingDOMSelection) return;
    const domSel = document.getSelection();
    if (domSel && sameDOMSelection(domSelectionPoints(domSel), this.writtenDOMSelection)) return;

    const sel = this.readDOMSelection();
    if (!sel) return;

    const current = this.state.selection;
    if (sel.anchor === current.anchor && sel.head === current.head) return;

    const tr = this.createTransaction();
    tr.setSelection(sel);
    this.dispatch(tr);
  }

  private handleKeyDown(e: KeyboardEvent): void {
    // Selection first. The model catches up with the DOM selection on selectionchange, which is
    // queued as a task: Shift+Ctrl+Left then Ctrl+B at automation speed — a macro, a fast typist —
    // would run the shortcut on the previous caret. Not while composing: the IME owns it.
    if (!e.isComposing && !this.composition.isComposing) this.handleSelectionChange();

    // A plain paste asked for by the previous key does not outlive the next one; the Ctrl/Cmd+Shift+V
    // binding (extensions/paste-plain.ts) marks it again below (#1849).
    clearPlainPaste(this.contentDOM);

    // The keymap's binding for the key, if it takes it. One that declines leaves the key its default:
    // Tab outside a list moves the focus (ListItem binds it only where it applies, #1871).
    const binding = this.state.keymap[keyString(e)];
    if (binding?.(this.state, (tr) => this.dispatch(tr as EditorTransaction))) e.preventDefault();
  }

  private handleFocus(): void {
    this.focused = true;
    this.dom.classList.add('pdx-rt-focused');
    this.config.onFocus?.();
  }

  private handleBlur(): void {
    this.focused = false;
    this.dom.classList.remove('pdx-rt-focused');
    this.composition.forceEnd();
    this.config.onBlur?.();
  }

  private handleMutations(_mutations: MutationRecord[]): void {
    // External DOM mutations (spellcheck, browser extensions, etc.)
    // Ignore them — model is source of truth.
    // Only re-render if the DOM structure is badly broken.
    // For most cases, the model + updateDOM handles it correctly.
  }

  // ── Clipboard ────────────────────────────────────────────────

  private handleCopy(e: ClipboardEvent): void {
    const sel = this.state.selection;
    const from = selFrom(sel);
    const to = selTo(sel);
    if (from === to) return; // nothing selected

    // Serialize selected content to HTML and plain text
    const slice = sliceBetween(this.state.doc, from, to);
    const html = toHTML(slice.content);
    const text = slice.content.map(n => textContent(n)).join('\n');

    e.clipboardData?.setData('text/html', html);
    e.clipboardData?.setData('text/plain', text);
    e.preventDefault();
  }

  private handleCut(e: ClipboardEvent): void {
    this.handleCopy(e);
    // Delete selected content
    const sel = this.state.selection;
    const from = selFrom(sel);
    const to = selTo(sel);
    if (from !== to) {
      const tr = this.createTransaction();
      tr.delete(from, to);
      this.dispatch(tr);
    }
  }

  private handlePaste(e: ClipboardEvent): void {
    // Selection first, as for a key: a paste from the context menu right after a click, or a script's,
    // arrives before the queued selectionchange, and would land on the previous caret.
    if (!this.composition.isComposing) this.handleSelectionChange();
    const plain = takePlainPaste(this.contentDOM) || this.config.pasteMode?.() === 'plain';
    handlePaste(this, e, this.pasteOptions(plain));
  }

  /** How a paste or a drop goes in: the editor's direction, its limit, `pdx-paste`, its image files. */
  private pasteOptions(plain: boolean): PasteOptions {
    return {
      dir: editorDirection(this), plain, onPaste: this.config.onPaste, maxLength: this.config.maxLength?.() ?? 0,
      onImageFiles: (files) => this.insertImageFiles(files, selFrom(this.state.selection)),
    };
  }

  /** The document position under a viewport point (#1853), or null outside the text. */
  posAtPoint(x: number, y: number): Pos | null {
    const point = caretAtPoint(x, y);
    if (!point || !this.contentDOM.contains(point.node)) return null;
    return this.domToPos(point.node, point.offset);
  }

  /** The editor's own text being dragged (#1853): a drop of it inside the editor is a move. */
  get textDrag(): { from: Pos; to: Pos; content: readonly DocNode[] } | null {
    return this.draggedText;
  }

  /**
   * Pasted or dropped image files go in after the block holding `at` (#1712): uploaded when there is a
   * provider, inline otherwise. The module that does it loads with the first image.
   */
  insertImageFiles(files: readonly File[], at: Pos): void {
    const tracked = this.trackPos(at);
    void import('./image-files.js').then(({ insertImageFiles }) => insertImageFiles(this, files, tracked));
  }

  /** When pressing Enter on an empty line inside a wrapper (blockquote, list),
   *  exit the wrapper by removing the empty entry and creating a paragraph after. */
  private tryExitWrapper(): boolean {
    const pos = selFrom(this.state.selection);
    if (selFrom(this.state.selection) !== selTo(this.state.selection)) return false;

    const doc = this.state.doc;
    const wrapperTypes = new Set(['blockquote', 'bulletList', 'orderedList', 'taskList']);

    // Walk doc.content to find the wrapper containing the cursor
    let offset = 0;
    for (let i = 0; i < doc.content.length; i++) {
      const child = doc.content[i];
      const size = nodeSize(child);
      const childEnd = offset + size;

      if (pos > offset && pos < childEnd && wrapperTypes.has(child.type)) {
        // Check if cursor is in an empty last entry of this wrapper
        const result = this.removeEmptyTail(child, pos - offset - 1);
        if (result) {
          const newChildren = [...doc.content];
          const emptyP = createNode('paragraph', {}, [createText('')]);

          if (result.remaining) {
            newChildren.splice(i, 1, result.remaining, emptyP);
          } else {
            newChildren.splice(i, 1, emptyP); // wrapper was fully emptied
          }

          const newDoc = createNode(doc.type, doc.attrs, newChildren, doc.marks);
          // Cursor position: inside the new empty paragraph after the wrapper
          let cursorPos = 0;
          for (let j = 0; j <= i + (result.remaining ? 1 : 0); j++) {
            cursorPos += nodeSize(newChildren[j]);
          }
          cursorPos -= 1; // inside the empty paragraph

          const tr = this.createTransaction();
          tr.setMeta('replaceDoc', newDoc);
          tr.setMeta('historySel', { anchor: cursorPos, head: cursorPos, type: 'text' as const });
          this.dispatch(tr);
          return true;
        }
      }
      offset = childEnd;
    }
    return false;
  }

  /** Check if a wrapper block has an empty paragraph at the cursor position.
   *  Handles nested structures: bulletList > listItem > paragraph.
   *  Returns the wrapper with the empty paragraph removed, or null. */
  private removeEmptyTail(
    wrapper: DocNode, contentPos: number,
  ): { remaining: DocNode | null } | null {
    const isEmptyParagraph = (node: DocNode): boolean =>
      node.type === 'paragraph' &&
      (node.content.length === 0 ||
       (node.content.length === 1 && isText(node.content[0]) && node.content[0].text === ''));

    // For blockquote: children are paragraphs directly
    if (wrapper.type === 'blockquote') {
      const last = wrapper.content[wrapper.content.length - 1];
      if (!last || !isEmptyParagraph(last)) return null;
      // Check cursor is in the last paragraph
      let offset = 0;
      for (let i = 0; i < wrapper.content.length - 1; i++) offset += nodeSize(wrapper.content[i]);
      if (contentPos < offset) return null;

      const remaining = wrapper.content.length > 1
        ? createNode(wrapper.type, wrapper.attrs, wrapper.content.slice(0, -1), wrapper.marks)
        : null;
      return { remaining };
    }

    // For lists: children are listItems, each containing paragraphs
    if (wrapper.type === 'bulletList' || wrapper.type === 'orderedList' || wrapper.type === 'taskList') {
      const lastItem = wrapper.content[wrapper.content.length - 1];
      if (!lastItem) return null;

      // Check cursor is in the last list item
      let itemOffset = 0;
      for (let i = 0; i < wrapper.content.length - 1; i++) itemOffset += nodeSize(wrapper.content[i]);
      if (contentPos < itemOffset) return null;

      // Check if last paragraph in the last list item is empty
      const lastP = lastItem.content[lastItem.content.length - 1];
      if (!lastP || !isEmptyParagraph(lastP)) return null;

      // Check cursor is in that last paragraph
      let pOffset = itemOffset + 1; // +1 for listItem open tag
      for (let i = 0; i < lastItem.content.length - 1; i++) pOffset += nodeSize(lastItem.content[i]);
      if (contentPos < pOffset) return null;

      // Remove the empty paragraph from the list item
      if (lastItem.content.length > 1) {
        // Keep the listItem with remaining paragraphs
        const trimmedItem = createNode(lastItem.type, lastItem.attrs, lastItem.content.slice(0, -1), lastItem.marks);
        const newItems = [...wrapper.content.slice(0, -1), trimmedItem];
        return { remaining: createNode(wrapper.type, wrapper.attrs, newItems, wrapper.marks) };
      } else {
        // ListItem had only the empty paragraph — remove entire item
        if (wrapper.content.length > 1) {
          return { remaining: createNode(wrapper.type, wrapper.attrs, wrapper.content.slice(0, -1), wrapper.marks) };
        }
        return { remaining: null }; // entire list is now empty
      }
    }

    return null;
  }

  /** Update an image node's attributes */
  private updateImageAttr(imageNode: DocNode, attrs: Record<string, unknown>): void {
    const doc = this.state.doc;
    const replace = (node: DocNode): DocNode => {
      if (node === imageNode) {
        return createNode(node.type, { ...node.attrs, ...attrs }, node.content, node.marks);
      }
      if (node.content.length === 0) return node;
      let changed = false;
      const nc = node.content.map(c => { const r = replace(c); if (r !== c) changed = true; return r; });
      return changed ? createNode(node.type, node.attrs, nc, node.marks) : node;
    };
    const newDoc = replace(doc);
    if (newDoc !== doc) {
      const tr = this.createTransaction();
      tr.setMeta('replaceDoc', newDoc);
      this.dispatch(tr);
    }
  }

  /** Remove an image node from the doc */
  private removeImageNode(imageNode: DocNode): void {
    const doc = this.state.doc;
    const remove = (node: DocNode): DocNode => {
      const filtered = node.content.filter(c => c !== imageNode);
      if (filtered.length === node.content.length) {
        // Not found at this level — recurse
        let changed = false;
        const nc = node.content.map(c => { const r = remove(c); if (r !== c) changed = true; return r; });
        return changed ? createNode(node.type, node.attrs, nc, node.marks) : node;
      }
      return createNode(node.type, node.attrs, filtered.length > 0 ? filtered : [createNode('paragraph', {}, [createText('')])], node.marks);
    };
    const newDoc = remove(doc);
    if (newDoc !== doc) {
      const tr = this.createTransaction();
      tr.setMeta('replaceDoc', newDoc);
      this.dispatch(tr);
    }
  }

  /** Toggle a task item's checked state */
  private toggleTaskItem(taskNode: DocNode): void {
    const doc = this.state.doc;
    const newChecked = !(taskNode.attrs.checked as boolean);

    // Walk doc and find/replace the task item
    const replaceTask = (node: DocNode): DocNode => {
      if (node === taskNode) {
        return createNode(node.type, { ...node.attrs, checked: newChecked }, node.content, node.marks);
      }
      if (node.content.length === 0) return node;
      let changed = false;
      const newContent = node.content.map(c => {
        const nc = replaceTask(c);
        if (nc !== c) changed = true;
        return nc;
      });
      return changed ? createNode(node.type, node.attrs, newContent, node.marks) : node;
    };

    const newDoc = replaceTask(doc);
    if (newDoc !== doc) {
      const tr = this.createTransaction();
      tr.setMeta('replaceDoc', newDoc);
      this.dispatch(tr);
    }
  }

  /**
   * A drop on the text (#1853): one of the editor's images moves after the block under the point, as
   * it always did; anything else goes through the paste's pipeline at the drop point (`paste.ts`), the
   * editor's own text as a move. The DOM observer has prevented the browser's own drop.
   */
  private handleDrop(e: DragEvent): void {
    this.dropCaret?.hide();
    if (this.draggedImageNode && e.dataTransfer?.getData('text/plain') === '__pdx-image-drag__') {
      this.moveImage(e, this.draggedImageNode);
      return;
    }
    handleDrop(this, e, this.pasteOptions(this.config.pasteMode?.() === 'plain'));
    this.draggedText = null;
  }

  /** While something is dragged over the text (#1853), the line at the point it would land. */
  private handleDragOver(e: DragEvent): void {
    // An image moves between blocks, not into the text: a caret in a line would say otherwise.
    if (this.draggedImageNode) return;
    const point = caretAtPoint(e.clientX, e.clientY);
    if (!point || !this.contentDOM.contains(point.node)) {
      this.dropCaret?.hide();
      return;
    }
    if (!this.dropCaret) {
      const caret = new DropCaret(this.contentDOM.parentElement ?? this.contentDOM);
      this.dropCaret = caret;
      this.onDestroy(() => caret.destroy());
    }
    this.dropCaret.show(point);
  }

  /**
   * A drag of the selected text (#1853): it carries the text as a copy would, for a drop anywhere,
   * and a drop of it back in this editor is a move. An image's drag is its own (`moveImage`).
   */
  private handleDragStart(e: DragEvent): void {
    if (this.draggedImageNode) return;
    if (!this.composition.isComposing) this.handleSelectionChange();
    const from = selFrom(this.state.selection);
    const to = selTo(this.state.selection);
    if (from === to) return;
    const content = sliceBetween(this.state.doc, from, to).content;
    e.dataTransfer?.setData('text/html', toHTML(content));
    e.dataTransfer?.setData('text/plain', content.map(n => textContent(n)).join('\n'));
    if (e.dataTransfer) e.dataTransfer.effectAllowed = 'copyMove';
    this.draggedText = { from, to, content };
  }

  /** One of the editor's images, dropped: it moves after the block under the point. */
  private moveImage(e: DragEvent, draggedNode: DocNode): void {
    const dropPos = this.posAtPoint(e.clientX, e.clientY);
    if (dropPos === null) return;

    // Remove image from old position, insert at new position
    const doc = this.state.doc;
    const withoutImage = doc.content.filter(c => c !== draggedNode);

    // Find insert index based on drop position
    let offset = 0;
    let insertIdx = withoutImage.length;
    for (let i = 0; i < withoutImage.length; i++) {
      const size = nodeSize(withoutImage[i]);
      if (offset + size > dropPos) {
        insertIdx = i + 1; // insert after this block
        break;
      }
      offset += size;
    }

    const newChildren = [
      ...withoutImage.slice(0, insertIdx),
      draggedNode,
      ...withoutImage.slice(insertIdx),
    ];

    const newDoc = createNode(doc.type, doc.attrs, newChildren, doc.marks);
    const tr = this.createTransaction();
    tr.setMeta('replaceDoc', newDoc);
    this.dispatch(tr);
    this.draggedImageNode = null;
  }

  // ── Input Rules ─────────────────────────────────────────────

  /**
   * Run the input rules for `text`, a typed character or '\n' for Enter. When a rule matches a typed
   * character, the character is inserted first as ordinary typing, and the rule then applies in a
   * transaction of its own (meta `inputRule`), so undo gives back what was typed (#1854). Enter is
   * never inserted: it fires only the rules that declare `enter`.
   *
   * 'none': nothing happened, the caller handles the input. 'consumed': the input was handled.
   * 'applied': a rule applied on Enter and the Enter must still be handled (`enter: 'after'`).
   */
  private tryInputRules(text: string): 'none' | 'consumed' | 'applied' {
    const viaEnter = text === '\n';
    if (text.length !== 1) return 'none';

    const sel = this.state.selection;
    if (!isCollapsed(sel)) return 'none';
    const pos = sel.head;

    let context: InputRuleContext | null;
    try {
      context = inputRuleContext(this.state.doc, pos);
    } catch {
      // resolvePos failed — skip input rules
      return 'none';
    }
    // No rule inside a code block: what is typed there is code.
    if (!context || context.block.type === 'codeBlock') return 'none';

    const lineText = context.textBefore + text;
    let inserted = false;
    for (const rule of this.state.inputRules) {
      if (viaEnter && !rule.enter) continue;
      const match = rule.pattern.exec(lineText);
      if (!match) continue;

      if (!viaEnter && !inserted) {
        const typing = this.createTransaction();
        typing.insertText(text);
        this.dispatch(typing);
        inserted = true;
      }
      const from = context.blockStart + match.index;
      const to = viaEnter ? pos : pos + 1;
      const handler = rule.handler(this.state, match, from, to);
      if (!handler) continue;

      const tr = this.createTransaction();
      handler(tr);
      if (tr.getMeta('inputRule') === undefined) tr.setMeta('inputRule', {});
      tr.scrollIntoView();
      this.dispatch(tr);
      return viaEnter && rule.enter === 'after' ? 'applied' : 'consumed';
    }
    return inserted ? 'consumed' : 'none';
  }

  private scrollCursorIntoView(): void {
    const sel = document.getSelection();
    if (!sel || sel.rangeCount === 0) return;
    const range = sel.getRangeAt(0);
    const rect = range.getBoundingClientRect();
    if (rect.height === 0) return;

    // Scroll the cursor into the visible area
    const editorRect = this.dom.getBoundingClientRect();
    if (rect.bottom > editorRect.bottom) {
      this.dom.scrollTop += rect.bottom - editorRect.bottom + 20;
    } else if (rect.top < editorRect.top) {
      this.dom.scrollTop -= editorRect.top - rect.top + 20;
    }
  }
}

// ── DOM Utilities ─────────────────────────────────────────────────

/** Find the first text node in a DOM subtree */
function findTextNode(node: Node): Text | null {
  if (node.nodeType === Node.TEXT_NODE) return node as Text;
  for (const child of node.childNodes) {
    const found = findTextNode(child);
    if (found) return found;
  }
  return null;
}

/**
 * A list element with its style (#1856), as the alignment is drawn: inline, since rich-text.css sets
 * every list's marker and an author rule beats the `type` attribute the HTML writes.
 */
function listStyled<T extends HTMLElement>(el: T, node: DocNode): T {
  const style = storedListStyle(node.type, node.attrs.listStyle);
  if (style) el.style.listStyleType = style;
  return el;
}

/**
 * A paragraph or heading element with its alignment (#1698), a logical value, so it follows the
 * direction; and its indent (#1855), which `rich-text.css` draws from `data-pdx-indent`.
 */
function aligned(el: HTMLElement, node: DocNode): HTMLElement {
  if (node.attrs.textAlign) el.style.textAlign = node.attrs.textAlign as string;
  const indent = storedIndent(node.attrs.indent);
  if (indent) el.dataset.pdxIndent = String(indent);
  const leading = storedLineHeight(node.attrs.lineHeight);
  if (leading) el.dataset.pdxLeading = leading;
  return el;
}

/** The direction the editor's text runs in: the nearest `dir` above it, left to right without one. */
export function editorDirection(view: EditorView): 'ltr' | 'rtl' {
  return view.contentDOM.closest('[dir]')?.getAttribute('dir') === 'rtl' ? 'rtl' : 'ltr';
}
