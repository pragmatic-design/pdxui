// ── Node Extensions ───────────────────────────────────────────────
// Block-level node type definitions: paragraph, heading, blockquote, code, lists, etc.

import { shortcut, type Extension } from '../state/plugin.js';
import type { DocNode } from '../model/types.js';
import { toggleHeading, wrapIn, lift, selectAllCommand } from '../commands/base.js';
import { wrapInBulletList, wrapInOrderedList, wrapInTaskList, liftListItem, sinkListItem } from '../commands/list.js';
import { createTransaction } from '../state/state.js';
import { createNode, createText, nodeSize, isText } from '../model/node.js';
import { selFrom } from '../model/selection.js';
import { setTextAlign } from '../commands/align.js';
import { setLineHeight } from '../commands/font.js';
import type { AttrSpec } from '../model/schema.js';
import { storedIndent } from '../model/block-format.js';
import { storedLineHeight } from '../model/font-format.js';
import { storedListStyle } from '../model/list-style.js';
import { setParagraph, toggleCodeBlock, indentBlock, outdentBlock } from '../commands/blocks.js';

/** No default: a block without an alignment carries no attribute, and its JSON is what it was. */
const TEXT_ALIGN_ATTR: AttrSpec = { validate: (v) => v === 'center' || v === 'end' || v === 'justify' };
/** A paragraph's or heading's indent (#1855), 1 to 8; none at 0, so an unindented block's JSON is what it was. */
const INDENT_ATTR: AttrSpec = { validate: (v) => storedIndent(v) !== undefined };
/** A paragraph's or heading's line height (#1863), from the list; none is the content's own. */
const LINE_HEIGHT_ATTR: AttrSpec = { validate: (v) => storedLineHeight(v) !== undefined };
/** A list's style (#1856), when it is not the kind's default: no attribute draws discs or decimals. */
const listStyleAttr = (kind: string): AttrSpec => ({ validate: (v) => storedListStyle(kind, v) !== undefined });

export const Paragraph: Extension = {
  name: 'paragraph',
  nodes: {
    paragraph: {
      content: 'inline*',
      group: 'block',
      marks: '_all',
      attrs: { textAlign: TEXT_ALIGN_ATTR, indent: INDENT_ATTR, lineHeight: LINE_HEIGHT_ATTR },
    },
  },
  // Back to a paragraph from the heading menu, and the indent buttons (#1855): a list item one level in
  // or out where the list's command applies, a paragraph's or heading's indent otherwise. Tab stays the
  // list's alone, so outside a list it still moves the focus.
  commands: () => ({ setParagraph: setParagraph(), indentBlock: indentBlock(), outdentBlock: outdentBlock() }),
};

/**
 * Align the paragraphs and headings the selection touches (#1698), the shortcuts of the word
 * processors: Ctrl+Shift+L, E, R, J. `alignStart` takes an alignment off.
 */
export const TextAlignment: Extension = {
  name: 'textAlign',
  commands: () => ({
    alignStart: setTextAlign('start'),
    alignCenter: setTextAlign('center'),
    alignEnd: setTextAlign('end'),
    alignJustify: setTextAlign('justify'),
  }),
  keymap: () => ({
    'Mod-Shift-l': shortcut('alignLeft', 'blocks', setTextAlign('start')),
    'Mod-Shift-e': shortcut('alignCenter', 'blocks', setTextAlign('center')),
    'Mod-Shift-r': shortcut('alignRight', 'blocks', setTextAlign('end')),
    'Mod-Shift-j': shortcut('alignFull', 'blocks', setTextAlign('justify')),
  }),
};

/** Paragraph and heading line height (#1863): tight, normal or loose, from the editor's tokens. */
export const LineHeight: Extension = {
  name: 'lineHeight',
  commands: () => ({
    setLineHeightTight: setLineHeight('tight'),
    setLineHeightNormal: setLineHeight('normal'),
    setLineHeightLoose: setLineHeight('loose'),
    unsetLineHeight: setLineHeight(undefined),
  }),
};

export const Heading: Extension = {
  name: 'heading',
  nodes: {
    heading: {
      content: 'inline*',
      group: 'block',
      marks: '_all',
      attrs: { level: { default: 1, validate: (v) => typeof v === 'number' && v >= 1 && v <= 6 }, textAlign: TEXT_ALIGN_ATTR, indent: INDENT_ATTR, lineHeight: LINE_HEIGHT_ATTR },
    },
  },
  commands: () => ({
    setHeading1: toggleHeading(1),
    setHeading2: toggleHeading(2),
    setHeading3: toggleHeading(3),
    setHeading4: toggleHeading(4),
    setHeading5: toggleHeading(5),
    setHeading6: toggleHeading(6),
  }),
  keymap: () => ({
    'Mod-Alt-1': shortcut('heading1', 'blocks', toggleHeading(1)),
    'Mod-Alt-2': shortcut('heading2', 'blocks', toggleHeading(2)),
    'Mod-Alt-3': shortcut('heading3', 'blocks', toggleHeading(3)),
    'Mod-Alt-4': shortcut('heading4', 'blocks', toggleHeading(4)),
    'Mod-Alt-5': shortcut('heading5', 'blocks', toggleHeading(5)),
    'Mod-Alt-6': shortcut('heading6', 'blocks', toggleHeading(6)),
  }),
};

export const Blockquote: Extension = {
  name: 'blockquote',
  nodes: {
    blockquote: {
      content: 'block+',
      group: 'block',
    },
  },
  commands: () => ({
    toggleBlockquote: wrapIn('blockquote'),
    liftBlockquote: lift(),
  }),
  keymap: () => ({ 'Mod-Shift-b': shortcut('quote', 'blocks', wrapIn('blockquote')) }),
};

export const CodeBlock: Extension = {
  name: 'codeBlock',
  nodes: {
    codeBlock: {
      content: 'text*',
      group: 'block',
      marks: '',
      attrs: { language: { default: '' } },
    },
  },
  // Into a code block and out of it (#1855); its language is set from the toolbar's menu.
  commands: () => ({ toggleCodeBlock: toggleCodeBlock() }),
};

export const BulletList: Extension = {
  name: 'bulletList',
  nodes: {
    bulletList: {
      content: 'listItem+',
      group: 'block',
      attrs: { listStyle: listStyleAttr('bulletList') },
    },
  },
  commands: () => ({ toggleBulletList: wrapInBulletList() }),
  keymap: () => ({ 'Mod-Shift-8': shortcut('bulletList', 'lists', wrapInBulletList()) }),
};

export const OrderedList: Extension = {
  name: 'orderedList',
  nodes: {
    orderedList: {
      content: 'listItem+',
      group: 'block',
      attrs: { start: { default: 1 }, listStyle: listStyleAttr('orderedList') },
    },
  },
  commands: () => ({ toggleOrderedList: wrapInOrderedList() }),
  keymap: () => ({ 'Mod-Shift-7': shortcut('orderedList', 'lists', wrapInOrderedList()) }),
};

export const TaskList: Extension = {
  name: 'taskList',
  nodes: {
    taskList: {
      content: 'taskItem+',
      group: 'block',
    },
    taskItem: {
      content: 'paragraph block*',
      attrs: { checked: { default: false } },
    },
  },
  commands: () => ({ toggleTaskList: wrapInTaskList() }),
};

export const ListItem: Extension = {
  name: 'listItem',
  nodes: {
    listItem: {
      content: 'paragraph block*',
    },
  },
  commands: () => ({
    liftListItem: liftListItem(),
    sinkListItem: sinkListItem(),
  }),
  // Tab and Shift+Tab in a list item, and only where they apply: elsewhere they decline and keep their
  // default, moving the focus — taking them always would trap the keyboard in the text (WCAG 2.1.2).
  keymap: () => ({
    Tab: shortcut('indent', 'lists', sinkListItem()),
    'Shift-Tab': shortcut('outdent', 'lists', liftListItem()),
  }),
};

export const HardBreak: Extension = {
  name: 'hardBreak',
  nodes: {
    hardBreak: {
      group: 'inline',
      inline: true,
    },
  },
  keymap: () => ({
    'Shift-Enter': shortcut('hardBreak', 'editing', (state, dispatch) => {
      if (dispatch) {
        const tr = createTransaction(state);
        const pos = selFrom(state.selection);
        tr.insert(pos, createNode('hardBreak'));
        dispatch(tr);
      }
      return true;
    }),
  }),
};

export const HorizontalRule: Extension = {
  name: 'horizontalRule',
  nodes: {
    horizontalRule: {
      group: 'block',
      leaf: true,
      atom: true,
    },
  },
  commands: () => ({
    insertHR: (state, dispatch) => {
      if (dispatch) {
        const from = selFrom(state.selection);
        const doc = state.doc;
        let offset = 0;
        const newChildren: DocNode[] = [];
        let cursorPos = 1;

        for (const child of doc.content) {
          const size = nodeSize(child);
          const childEnd = offset + size;

          if (childEnd > from && offset <= from && !isText(child)) {
            // Insert HR after this block, add empty paragraph for cursor
            newChildren.push(child);
            newChildren.push(createNode('horizontalRule'));
            const emptyP = createNode('paragraph', {}, [createText('')]);
            cursorPos = childEnd + 1 + 1; // after HR (1) + inside paragraph (1)
            newChildren.push(emptyP);
          } else {
            newChildren.push(child);
          }
          offset = childEnd;
        }

        const newDoc = createNode(doc.type, doc.attrs, newChildren, doc.marks);
        const tr = createTransaction(state);
        tr.setMeta('replaceDoc', newDoc);
        tr.setMeta('historySel', { anchor: cursorPos, head: cursorPos, type: 'text' as const });
        dispatch(tr);
      }
      return true;
    },
  }),
};

export const Image: Extension = {
  name: 'image',
  nodes: {
    image: {
      group: 'block',
      leaf: true,
      atom: true,
      attrs: {
        src: { default: '' },
        // null: no text alternative was given. '' is one: the image is decorative, and is written
        // alt="" so assistive technology passes it by instead of reading its file name (#1697).
        alt: { default: null },
        title: { default: '' },
        width: { default: null },
        align: { default: 'center' },
        caption: { default: '' },
      },
    },
  },
  // An image is inserted from the toolbar's image popover (#1697), through insertImageBlock: a
  // command has no editor to put the popover beside.
};

export const SelectAll: Extension = {
  name: 'selectAll',
  keymap: () => ({ 'Mod-a': shortcut('selectAll', 'editing', selectAllCommand()) }),
};
