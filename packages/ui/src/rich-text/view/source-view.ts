// The HTML source view (#1867): the document's HTML in a textarea the user can edit.
//
// It is filled from the one serializer (#1844), which writes a block per line. What is typed there is
// not the document until the view gives it back: when it is left (the `source` button again or the
// `toggleSource` command), and when the textarea loses the focus, so a form submitted from outside
// sees the edit. The text then goes through the path the HTML of a value or `setHTML()` takes —
// the cleanup and the shared whitelist — and replaces the document in one transaction, one undo
// step. Nothing the whitelist refuses (a script, a handler, an iframe, an unsafe URL) survives it.
import { toHTML } from '../format/html.js';
import { createNode, createText } from '../model/node.js';
import type { DocNode } from '../model/types.js';
import type { Schema } from '../model/schema.js';
import { parseClipboardHTML } from './clipboard.js';
import { uiAttr, uiString } from '../../shared/i18n';
import '../rich-text-strings';

/** What the source view needs of the editor: its document, its schema, and a way to replace it. */
export interface SourceHost {
  readonly doc: () => DocNode;
  readonly schema: () => Schema;
  readonly dir: () => 'ltr' | 'rtl';
  /** Whether the text may be edited: false in `readonly`. */
  readonly editable: () => boolean;
  /** Replace the document with `doc` in one transaction. */
  readonly replace: (doc: DocNode) => void;
}

/** The textarea, and the text it was last filled with: an unchanged text replaces nothing. */
export class SourceView {
  readonly area: HTMLTextAreaElement;
  private shown = '';

  constructor(private readonly host: SourceHost) {
    const area = document.createElement('textarea');
    area.className = 'pdx-rt-source';
    area.dataset.part = 'source';
    area.spellcheck = false;
    area.setAttribute('spellcheck', 'false');
    area.setAttribute('autocapitalize', 'off');
    area.setAttribute('autocomplete', 'off');
    area.dir = 'ltr';
    uiAttr(area, 'aria-label', () => uiString('rich-text', 'sourceEditor'));
    area.addEventListener('blur', () => this.commit());
    this.area = area;
  }

  /** Fill the textarea from the document as it is now. */
  fill(): void {
    // The serializer puts each block on a line of its own.
    this.shown = toHTML(this.host.doc().content);
    this.area.value = this.shown;
    this.area.readOnly = !this.host.editable();
  }

  /**
   * The text as the document, if it changed since the textarea was filled; the textarea then shows
   * what was kept of it. Returns whether the document was replaced.
   */
  commit(): boolean {
    if (this.area.readOnly || this.area.value === this.shown) return false;
    const nodes = parseClipboardHTML(this.area.value, this.host.schema(), { dir: this.host.dir() });
    this.host.replace(createNode('doc', {}, nodes.length ? nodes : [createNode('paragraph', {}, [createText('')])]));
    this.fill();
    return true;
  }
}
