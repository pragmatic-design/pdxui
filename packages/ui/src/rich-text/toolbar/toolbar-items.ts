// ── Toolbar items ─────────────────────────────────────────────────
// The registry the toolbar is built from: every item a config string can name, its icon, its name in
// the component strings, and the presets. toolbar.ts renders them and keeps their state.

import { marksAtSelection } from '../model/selection.js';
import { textAlignAt } from '../commands/align.js';
import { headingLevelAt } from '../commands/blocks.js';
import { fontFamilyAt, fontSizeAt, lineHeightAt } from '../commands/font.js';
import { uiString } from '../../shared/i18n';
import '../rich-text-strings';
import type { Keymap } from '../state/plugin.js';
import type { EditorState } from '../state/state.js';
import { shortcutFor } from '../view/shortcuts.js';
// Every button is a <pdx-icon>, so the toolbar registers it: nothing else in the editor did, and on a
// page where the editor drew the only icons every button stayed empty. With it, the icons of the
// buttons below, which are on screen with the editor (#47).
import '../../icon/pdx-icon.pdx';
import { defineIcons } from '../../icon/icon-map';
import iconBold from '../../icon/pragmatic/bold';
import iconItalic from '../../icon/pragmatic/italic';
import iconUnderline from '../../icon/pragmatic/underline';
import iconStrikethrough from '../../icon/pragmatic/strikethrough';
import iconCode from '../../icon/pragmatic/code';
import iconLink from '../../icon/pragmatic/link';
import iconHighlighter from '../../icon/pragmatic/highlighter';
import iconHeading from '../../icon/pragmatic/heading';
import iconHeading1 from '../../icon/pragmatic/heading-1';
import iconHeading2 from '../../icon/pragmatic/heading-2';
import iconHeading3 from '../../icon/pragmatic/heading-3';
import iconPilcrow from '../../icon/pragmatic/pilcrow';
import iconQuote from '../../icon/pragmatic/quote';
import iconFileCode from '../../icon/pragmatic/file-code';
import iconList from '../../icon/pragmatic/list';
import iconListOrdered from '../../icon/pragmatic/list-ordered';
import iconListChecks from '../../icon/pragmatic/list-checks';
import iconImage from '../../icon/pragmatic/image';
import iconVideo from '../../icon/pragmatic/video';
import iconMinus from '../../icon/pragmatic/minus';
import iconUndo from '../../icon/pragmatic/undo';
import iconRedo from '../../icon/pragmatic/redo';
import iconTable from '../../icon/pragmatic/table';
import iconPalette from '../../icon/pragmatic/palette';
import iconSubscript from '../../icon/pragmatic/subscript';
import iconSuperscript from '../../icon/pragmatic/superscript';
import iconIndentIncrease from '../../icon/pragmatic/indent-increase';
import iconIndentDecrease from '../../icon/pragmatic/indent-decrease';
import iconEraser from '../../icon/pragmatic/eraser';
import iconAlignLeft from '../../icon/pragmatic/align-left';
import iconAlignCenter from '../../icon/pragmatic/align-center';
import iconAlignRight from '../../icon/pragmatic/align-right';
import iconAlignJustify from '../../icon/pragmatic/align-justify';
import iconBraces from '../../icon/pragmatic/braces';
import iconSearch from '../../icon/pragmatic/search';
import iconOmega from '../../icon/pragmatic/omega';
import iconMaximize from '../../icon/pragmatic/maximize';
import iconPrinter from '../../icon/pragmatic/printer';
import iconMoreHorizontal from '../../icon/pragmatic/more-horizontal';
import iconKeyboard from '../../icon/pragmatic/keyboard';
import iconClipboard from '../../icon/pragmatic/clipboard';
import iconType from '../../icon/pragmatic/type';
import iconTextSize from '../../icon/pragmatic/text-size';
import iconLineHeight from '../../icon/pragmatic/line-height';

/** The toolbar's icons on the page, before it draws them. Called by renderToolbar, not at load: this module has no load-time effect. */
export function defineToolbarIcons(): void {
  defineIcons({
    bold: iconBold, italic: iconItalic, underline: iconUnderline, strikethrough: iconStrikethrough, code: iconCode,
    link: iconLink, highlighter: iconHighlighter, heading: iconHeading, 'heading-1': iconHeading1,
    'heading-2': iconHeading2, 'heading-3': iconHeading3, pilcrow: iconPilcrow, quote: iconQuote, 'file-code': iconFileCode,
    list: iconList, 'list-ordered': iconListOrdered, 'list-checks': iconListChecks, image: iconImage, video: iconVideo, minus: iconMinus,
    undo: iconUndo, redo: iconRedo, table: iconTable, palette: iconPalette, subscript: iconSubscript,
    superscript: iconSuperscript, 'indent-increase': iconIndentIncrease, 'indent-decrease': iconIndentDecrease,
    eraser: iconEraser, 'align-left': iconAlignLeft, 'align-center': iconAlignCenter, 'align-right': iconAlignRight,
    'align-justify': iconAlignJustify, braces: iconBraces, search: iconSearch, omega: iconOmega,
    maximize: iconMaximize, printer: iconPrinter, 'more-horizontal': iconMoreHorizontal, keyboard: iconKeyboard,
    clipboard: iconClipboard, type: iconType, 'text-size': iconTextSize, 'line-height': iconLineHeight,
  });
}

export interface ToolbarItem {
  name: string;
  icon: string;
  /** Key of the button's name in the `rich-text` component strings — never the text itself. */
  label: string;
  command: string;
  isActive?: (state: EditorState) => boolean;
  isDisabled?: (state: EditorState) => boolean;
  type?: 'button' | 'dropdown' | 'separator';
  children?: ToolbarItem[];  // for dropdowns
  /** A dropdown whose children are one choice among them: `menuitemradio`, the current one checked by its `isActive`. */
  radio?: boolean;
  /**
   * A dropdown whose menu ends with the style of the list at the caret (#1856): its styles as radios,
   * and «Start at…» for a numbered list. With no children it is the `listStyle` button, unavailable
   * outside a list.
   */
  listStyles?: boolean;
  /**
   * The name and icon in a right-to-left editor, where they differ: the start of a line is its right
   * side there, so «align start» is «Align right» (#1698).
   */
  labelRtl?: string;
  iconRtl?: string;
  /**
   * A button that opens a panel instead of running `command`: toolbar-panels.ts, and the link and
   * image popovers at the selection (#1697), and the menu of the mail-merge variables (#1699).
   * `codeLanguage` is the code-block button (#1855): it runs `command` outside a code block and opens
   * the menu of the code's language inside one.
   */
  panel?: 'table' | 'textColor' | 'highlightColor' | 'link' | 'image' | 'video' | 'variable' | 'find' | 'symbol' | 'codeLanguage';
  /**
   * A command of the element around the editor, not of its document (#1868): it can always run, and
   * the document's state says nothing about it. A `toggle` says whether it is on with aria-pressed,
   * which the element keeps.
   */
  host?: 'toggle' | 'action';
}

// ── Built-in toolbar items ────────────────────────────────────

// `label` is a key, not text: the names live in the component-string registry (shared/i18n.ts,
// `rich-text`), so an app translates them.
export const TOOLBAR_ITEMS: Record<string, ToolbarItem> = {
  bold: { name: 'bold', icon: 'bold', label: 'bold', command: 'toggleBold',
    isActive: (s) => hasMarkInSelection(s, 'bold') },
  italic: { name: 'italic', icon: 'italic', label: 'italic', command: 'toggleItalic',
    isActive: (s) => hasMarkInSelection(s, 'italic') },
  underline: { name: 'underline', icon: 'underline', label: 'underline', command: 'toggleUnderline',
    isActive: (s) => hasMarkInSelection(s, 'underline') },
  strike: { name: 'strike', icon: 'strikethrough', label: 'strike', command: 'toggleStrike',
    isActive: (s) => hasMarkInSelection(s, 'strike') },
  code: { name: 'code', icon: 'code', label: 'code', command: 'toggleCode',
    isActive: (s) => hasMarkInSelection(s, 'code') },
  link: { name: 'link', icon: 'link', label: 'link', command: '', panel: 'link' },
  highlight: { name: 'highlight', icon: 'highlighter', label: 'highlight', command: 'toggleHighlight',
    isActive: (s) => hasMarkInSelection(s, 'highlight') },
  subscript: { name: 'subscript', icon: 'subscript', label: 'subscript', command: 'toggleSubscript',
    isActive: (s) => hasMarkInSelection(s, 'subscript') },
  superscript: { name: 'superscript', icon: 'superscript', label: 'superscript', command: 'toggleSuperscript',
    isActive: (s) => hasMarkInSelection(s, 'superscript') },
  clearFormatting: { name: 'clearFormatting', icon: 'eraser', label: 'clearFormatting', command: 'clearFormatting' },

  // Panels (#1696): the table's size grid or row and column menu, and the colour swatches.
  table: { name: 'table', icon: 'table', label: 'table', command: '', panel: 'table' },
  textColor: { name: 'textColor', icon: 'palette', label: 'textColor', command: '', panel: 'textColor' },
  highlightColor: { name: 'highlightColor', icon: 'highlighter', label: 'highlightColor', command: '', panel: 'highlightColor' },

  // Block types
  heading1: { name: 'heading1', icon: 'heading-1', label: 'heading1', command: 'setHeading1' },
  heading2: { name: 'heading2', icon: 'heading-2', label: 'heading2', command: 'setHeading2' },
  heading3: { name: 'heading3', icon: 'heading-3', label: 'heading3', command: 'setHeading3' },
  // The block's kind (#1855): a paragraph or one of the six levels the model has, the current one
  // checked. A level picked on a heading of that level makes it a paragraph again, as its shortcut does.
  heading: { name: 'heading', icon: 'heading', label: 'heading', command: '', type: 'dropdown', radio: true,
    children: [
      { name: 'paragraph', icon: 'pilcrow', label: 'paragraph', command: 'setParagraph', isActive: (s) => headingLevelAt(s) === 0 },
      // The icon set draws H1–H3; H4–H6 take the plain heading icon beside their name.
      ...[1, 2, 3, 4, 5, 6].map((level): ToolbarItem => ({
        name: `h${level}`, icon: level <= 3 ? `heading-${level}` : 'heading', label: `heading${level}`,
        command: `setHeading${level}`, isActive: (s) => headingLevelAt(s) === level,
      })),
    ] },
  // A paragraph's or heading's alignment (#1698): logical values, named by the side they are on.
  align: { name: 'align', icon: 'align-left', iconRtl: 'align-right', label: 'align', command: '', type: 'dropdown', radio: true,
    children: [
      { name: 'alignStart', icon: 'align-left', iconRtl: 'align-right', label: 'alignLeft', labelRtl: 'alignRight',
        command: 'alignStart', isActive: (s) => textAlignAt(s) === 'start' },
      { name: 'alignCenter', icon: 'align-center', label: 'alignCenter', command: 'alignCenter',
        isActive: (s) => textAlignAt(s) === 'center' },
      { name: 'alignEnd', icon: 'align-right', iconRtl: 'align-left', label: 'alignRight', labelRtl: 'alignLeft',
        command: 'alignEnd', isActive: (s) => textAlignAt(s) === 'end' },
      { name: 'alignJustify', icon: 'align-justify', label: 'alignFull', command: 'alignJustify',
        isActive: (s) => textAlignAt(s) === 'justify' },
    ] },
  // Text's size and font, and a paragraph's or heading's line height (#1863): a value of the theme's
  // closed lists, the current one checked; the first choice of each takes the value off.
  fontSize: { name: 'fontSize', icon: 'text-size', label: 'fontSize', command: '', type: 'dropdown', radio: true,
    children: [
      { name: 'fontSizeSmall', icon: 'text-size', label: 'fontSizeSmall', command: 'setFontSizeSmall', isActive: (s) => fontSizeAt(s) === 'small' },
      { name: 'fontSizeNormal', icon: 'text-size', label: 'fontSizeNormal', command: 'unsetFontSize', isActive: (s) => fontSizeAt(s) === undefined },
      { name: 'fontSizeLarge', icon: 'text-size', label: 'fontSizeLarge', command: 'setFontSizeLarge', isActive: (s) => fontSizeAt(s) === 'large' },
    ] },
  fontFamily: { name: 'fontFamily', icon: 'type', label: 'fontFamily', command: '', type: 'dropdown', radio: true,
    children: [
      { name: 'fontFamilyDefault', icon: 'type', label: 'fontFamilyDefault', command: 'unsetFontFamily', isActive: (s) => fontFamilyAt(s) === undefined },
      { name: 'fontFamilyHeading', icon: 'heading', label: 'fontFamilyHeading', command: 'setFontFamilyHeading', isActive: (s) => fontFamilyAt(s) === 'heading' },
      { name: 'fontFamilyMono', icon: 'code', label: 'fontFamilyMono', command: 'setFontFamilyMono', isActive: (s) => fontFamilyAt(s) === 'mono' },
    ] },
  lineHeight: { name: 'lineHeight', icon: 'line-height', label: 'lineHeight', command: '', type: 'dropdown', radio: true,
    children: [
      { name: 'lineHeightDefault', icon: 'line-height', label: 'lineHeightDefault', command: 'unsetLineHeight', isActive: (s) => lineHeightAt(s) === undefined },
      { name: 'lineHeightTight', icon: 'line-height', label: 'lineHeightTight', command: 'setLineHeightTight', isActive: (s) => lineHeightAt(s) === 'tight' },
      { name: 'lineHeightNormal', icon: 'line-height', label: 'lineHeightNormal', command: 'setLineHeightNormal', isActive: (s) => lineHeightAt(s) === 'normal' },
      { name: 'lineHeightLoose', icon: 'line-height', label: 'lineHeightLoose', command: 'setLineHeightLoose', isActive: (s) => lineHeightAt(s) === 'loose' },
    ] },
  quote: { name: 'quote', icon: 'quote', label: 'quote', command: 'toggleBlockquote' },
  // A code block where the caret is; in one, the menu of its language (#1855, toolbar-code-block.ts).
  // It opens a menu there, so it carries aria-haspopup, never aria-pressed.
  codeblock: { name: 'codeblock', icon: 'file-code', label: 'codeblock', command: 'toggleCodeBlock', panel: 'codeLanguage' },

  // Lists
  bulletList: { name: 'bulletList', icon: 'list', label: 'bulletList', command: 'toggleBulletList' },
  orderedList: { name: 'orderedList', icon: 'list-ordered', label: 'orderedList', command: 'toggleOrderedList' },
  taskList: { name: 'taskList', icon: 'list-checks', label: 'taskList', command: 'toggleTaskList' },
  list: { name: 'list', icon: 'list', label: 'list', command: 'toggleBulletList', type: 'dropdown', listStyles: true,
    children: [
      { name: 'bullet', icon: 'list', label: 'bulletList', command: 'toggleBulletList' },
      { name: 'ordered', icon: 'list-ordered', label: 'orderedList', command: 'toggleOrderedList' },
      { name: 'task', icon: 'list-checks', label: 'taskList', command: 'toggleTaskList' },
    ] },
  // The style and start of the list at the caret on their own (#1856), for a toolbar without `list`.
  listStyle: { name: 'listStyle', icon: 'list-ordered', label: 'listStyle', command: '', type: 'dropdown', listStyles: true, children: [] },
  // A list item one level in or out, and elsewhere a paragraph's or heading's indent (#1855): they
  // cannot run only at 8 levels in or at none, and say so.
  indent: { name: 'indent', icon: 'indent-increase', label: 'indent', command: 'indentBlock' },
  outdent: { name: 'outdent', icon: 'indent-decrease', label: 'outdent', command: 'outdentBlock' },

  // Other
  image: { name: 'image', icon: 'image', label: 'image', command: '', panel: 'image' },
  // A video from the allow-list of providers (#1872), in a popover at the selection.
  video: { name: 'video', icon: 'video', label: 'video', command: '', panel: 'video' },
  hr: { name: 'hr', icon: 'minus', label: 'hr', command: 'insertHR' },
  // A menu of the editor's `variables` (#1699); with none it cannot run, and says so.
  variable: { name: 'variable', icon: 'braces', label: 'insertVariable', command: '', panel: 'variable' },
  // Special characters and emoji (#1866), in a popover at the selection.
  insertSymbol: { name: 'insertSymbol', icon: 'omega', label: 'insertSymbol', command: '', panel: 'symbol' },
  undo: { name: 'undo', icon: 'undo', label: 'undo', command: 'undo' },
  redo: { name: 'redo', icon: 'redo', label: 'redo', command: 'redo' },
  source: { name: 'source', icon: 'code', label: 'source', command: 'toggleSource' },
  // The find and replace panel (#1864), at the top of the editing area.
  find: { name: 'find', icon: 'search', label: 'find', command: '', panel: 'find' },
  // The editor over the whole window, and the document printed alone (#1868): the element's own.
  fullscreen: { name: 'fullscreen', icon: 'maximize', label: 'fullscreen', command: 'toggleFullscreen', host: 'toggle' },
  print: { name: 'print', icon: 'printer', label: 'print', command: 'print', host: 'action' },
  // Every paste as plain text until pressed again (#1849): the element's own, in no preset.
  pasteText: { name: 'pasteText', icon: 'clipboard', label: 'pasteText', command: 'togglePasteText', host: 'toggle' },
  // The dialog of the editor's keyboard shortcuts (#1871), also opened by Alt+0.
  shortcuts: { name: 'shortcuts', icon: 'keyboard', label: 'shortcuts', command: 'showShortcuts' },
};

/**
 * A button's name: the registered string, then the shortcut the editor's keymap binds to it (#1871),
 * outside the translatable text so a translation cannot drop it.
 */
export function itemName(item: ToolbarItem, keymap: Readonly<Keymap>): string {
  const text = uiString('rich-text', item.label);
  const keys = shortcutFor(keymap, item.label);
  return keys ? `${text} (${keys})` : text;
}

// ── Preset toolbar configs ────────────────────────────────────

export const TOOLBAR_PRESETS: Record<string, string> = {
  full: 'bold italic underline strike subscript superscript | textColor highlightColor clearFormatting'
    + ' | fontSize fontFamily | heading align lineHeight list indent outdent quote codeblock | link image video table hr insertSymbol | undo redo | find source | fullscreen print shortcuts',
  standard: 'bold italic underline | textColor highlightColor clearFormatting | heading list | link image table | undo redo | source',
  compact: 'bold italic | link | undo redo',
  minimal: 'bold italic code',
};

// ── Helpers ───────────────────────────────────────────────────

function hasMarkInSelection(state: EditorState, markType: string): boolean {
  // At a caret with marks pending (Ctrl+B, not typed yet), the button shows what will be typed.
  if (state.storedMarks && state.selection.anchor === state.selection.head) {
    return state.storedMarks.some(m => m.type === markType);
  }
  try {
    const marks = marksAtSelection(state.doc, state.selection);
    return marks.some((m) => m.type === markType);
  } catch {
    return false;
  }
}
