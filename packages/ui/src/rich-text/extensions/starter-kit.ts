// ── Starter Kit ───────────────────────────────────────────────────
// Bundle of all essential extensions for a fully-featured rich text editor.
// Import this to get everything working out of the box.

import { bundle } from '../state/plugin.js';
import { History } from '../commands/history.js';
import { MarkdownShortcuts } from '../commands/input-rules.js';
import { ClearFormatting } from '../commands/clear-formatting.js';
import { TableCommands } from '../table/table-commands.js';

// Marks
import { Bold, Italic, Underline, Strike, Code, Link, Highlight, TextColor, FontSize, FontFamily, Subscript, Superscript } from './marks.js';

// Nodes
import { Paragraph, Heading, Blockquote, CodeBlock, BulletList, OrderedList, TaskList, ListItem, HardBreak, HorizontalRule, Image, SelectAll, TextAlignment, LineHeight } from './nodes.js';
import { Mention, Variable } from './inline-atoms.js';
import { Embed } from './embed.js';
import { FindReplace } from './find-replace.js';
import { PastePlain } from './paste-plain.js';

/** All mark extensions */
export const AllMarks = bundle([
  Bold, Italic, Underline, Strike, Code, Link, Highlight, TextColor, FontSize, FontFamily, Subscript, Superscript,
]);

/** All node extensions */
export const AllNodes = bundle([
  Paragraph, Heading, Blockquote, CodeBlock,
  BulletList, OrderedList, TaskList, ListItem,
  HardBreak, HorizontalRule, Image,
]);

/** StarterKit: full-featured rich text editing */
export const StarterKit = bundle([
  // Marks
  Bold, Italic, Underline, Strike, Code, Link, Highlight, TextColor, Subscript, Superscript,
  // Nodes
  Paragraph, Heading, Blockquote, CodeBlock,
  BulletList, OrderedList, TaskList, ListItem,
  HardBreak, HorizontalRule, Image,
  // Videos from an allow-list of providers (#1872).
  Embed,
  // Functionality
  History,
  MarkdownShortcuts,
  SelectAll,
  // Ctrl/Cmd+Shift+V pastes as plain text (#1849).
  PastePlain,
  // The toolbar's table and clear-formatting buttons (#1696).
  TableCommands,
  ClearFormatting,
  // Paragraph and heading alignment (#1698); text size and font, and line height, from the theme (#1863).
  TextAlignment, FontSize, FontFamily, LineHeight,
  // Mentions and mail-merge variables (#1699): read from a value and kept even without a source.
  Mention, Variable,
  // Find and replace (#1864): the search and the shortcuts; the panel is loaded when first opened.
  FindReplace,
]);

/** Minimal kit: basic formatting only (for compact use cases like comments) */
export const MinimalKit = bundle([
  Bold, Italic, Code, Link,
  Paragraph, HardBreak,
  History,
  SelectAll,
  // Ctrl/Cmd+Shift+V pastes as plain text (#1849).
  PastePlain,
]);

/** Document kit: full formatting + all block types (for page editing) */
export const DocumentKit = bundle([
  // Everything from StarterKit
  Bold, Italic, Underline, Strike, Code, Link, Highlight, TextColor, Subscript, Superscript,
  Paragraph, Heading, Blockquote, CodeBlock,
  BulletList, OrderedList, TaskList, ListItem,
  HardBreak, HorizontalRule, Image, Embed,
  History,
  MarkdownShortcuts,
  SelectAll,
  // Ctrl/Cmd+Shift+V pastes as plain text (#1849).
  PastePlain,
  // The toolbar's table and clear-formatting buttons (#1696).
  TableCommands,
  ClearFormatting,
  TextAlignment, FontSize, FontFamily, LineHeight,
  Mention, Variable,
  FindReplace,
  // Additional nodes for documents would go here (table, etc.)
]);
