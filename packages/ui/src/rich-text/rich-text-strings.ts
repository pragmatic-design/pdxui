// The English defaults of 'rich-text', registered when the module that reads them loads, so an app
// that renders none of it does not load them before its first paint (#1975). The skill's
// component-strings.md lists every key from these modules; a language pack overrides them by key.
import { registerComponentStrings } from '@pdxui/core';

// The toolbar buttons' names. The shortcut is appended at render, outside the string,
// so a translation cannot lose it: 'Bold' becomes "Bold (Ctrl+B)".
registerComponentStrings('rich-text', {
    toolbar: 'Text formatting', label: 'Rich text editor',
    bold: 'Bold', italic: 'Italic', underline: 'Underline', strike: 'Strikethrough', code: 'Code',
    link: 'Link', highlight: 'Highlight', heading1: 'Heading 1', heading2: 'Heading 2', heading3: 'Heading 3',
    heading: 'Heading', quote: 'Blockquote', codeblock: 'Code block', bulletList: 'Bullet list',
    orderedList: 'Ordered list', taskList: 'Task list', list: 'List', image: 'Insert image',
    hr: 'Horizontal rule', undo: 'Undo', redo: 'Redo', source: 'View HTML source',
    alignLeft: 'Align left', alignCenter: 'Align center', alignRight: 'Align right', alignFull: 'Align full',
    // The button whose menu holds the four above, for a paragraph or heading (#1698).
    align: 'Text alignment',
    // The mail-merge variables (#1699): the toolbar button that inserts one, and the list `{{` opens.
    insertVariable: 'Insert variable', variables: 'Variables',
    // The symbol panel's button and title (#1866); the panel's own strings are in rich-text/symbol-strings.ts.
    insertSymbol: 'Special characters',
    // The editor over the whole window, and the document printed alone (#1868).
    fullscreen: 'Full screen', print: 'Print',
    // The toolbar toggle that makes every paste plain text until it is pressed again (#1849).
    pasteText: 'Paste as plain text',
    // Spoken by the count's live region once the text reaches `maxlength` (#1865); {max} is the limit.
    limitReached: 'Character limit reached: {max}',
    // The toolbar's menu of the groups a narrow toolbar cannot show (#1869).
    more: 'More',
    // The keyboard shortcuts dialog (#1871): its title (also its toolbar button), its groups, and the
    // names of the shortcuts no toolbar button names.
    shortcuts: 'Keyboard shortcuts', groupText: 'Text', groupBlocks: 'Blocks', groupLists: 'Lists',
    groupEditing: 'Editing', heading4: 'Heading 4', heading5: 'Heading 5', heading6: 'Heading 6',
    hardBreak: 'Line break', undoInputRule: 'Undo automatic formatting', selectAll: 'Select all',
    suggestionNext: 'Next suggestion', suggestionPrevious: 'Previous suggestion',
    suggestionInsert: 'Insert suggestion', suggestionClose: 'Close suggestions',
    removeImage: 'Remove image',
    // The link and image popovers (#1697): their fields, buttons, and why a value is refused.
    linkUrl: 'Link URL', linkText: 'Text', linkNewTab: 'Open in a new tab', removeLink: 'Remove link',
    imageUrl: 'Image URL', imageAlt: 'Alt text', imageDecorative: 'Decorative (no alt text)',
    imageWidth: 'Width (px)', imageFromUrl: 'From URL',
    // The heading menu's way back to a paragraph, and the code block's language menu (#1855).
    paragraph: 'Paragraph', plainText: 'Plain text', codeLanguage: 'Code language',
    // A list's style and start (#1856). The numbering styles are named by what they draw, in no language.
    listStyle: 'List style', listDisc: 'Disc', listCircle: 'Circle', listSquare: 'Square',
    listStartAt: 'Start at…', listStartNumber: 'Start number', listStartInvalid: 'Enter a whole number from 1.',
    // Images through a file provider (#1712): the popover's two tabs, the upload's file field and drop
    // zone, the line under the editing area while a pasted image uploads, and why one was not inserted.
    // {name} is the file's name, {reason} what the provider said, {size} the largest image kept inline.
    imageUpload: 'Upload', imageBrowse: 'Browse', imageFile: 'Image file', imageDrop: 'or drop an image here',
    imageFileRequired: 'Choose an image file', imageUploading: 'Uploading {name}', cancelUpload: 'Cancel upload',
    imageUploadFailed: 'Could not upload {name}: {reason}', imageTooLarge: '{name} is larger than {size} and was not inserted',
    apply: 'Apply', insert: 'Insert', cancel: 'Cancel',
    invalidUrl: 'Enter a valid address', altRequired: 'Describe the image, or mark it decorative',
    invalidWidth: 'Enter a width in whole pixels',
    // Videos from the allow-list (#1872): the toolbar button, the popover's field, the provider it
    // recognised and why an address is refused, the player's title and its remove button.
    // {provider} is the provider's name, YouTube or Vimeo.
    video: 'Insert video', videoUrl: 'Video URL', videoTitle: '{provider} video',
    videoUnsupported: 'Enter a YouTube or Vimeo link', removeVideo: 'Remove video',
    // The table button: its size grid (`tableSize` names a cell) and the menu it opens inside a table (#1696).
    table: 'Table', insertTable: 'Insert table', tableSize: '{rows} × {cols}',
    addRowBefore: 'Insert row above', addRowAfter: 'Insert row below', addColumnBefore: 'Insert column before',
    addColumnAfter: 'Insert column after', deleteRow: 'Delete row', deleteColumn: 'Delete column',
    deleteTable: 'Delete table', toggleHeaderRow: 'Header row',
    // Merge and split, the first column as headers, a cell's background, and Tab between cells (#1862).
    mergeCells: 'Merge cells', splitCell: 'Split cell', toggleHeaderColumn: 'Header column',
    cellBackground: 'Cell background', nextCell: 'Next cell', previousCell: 'Previous cell',
    clearCells: 'Clear selected cells', cellAboveBelow: 'Cell above or below', selectCells: 'Select cells',
    // The colour buttons and their panel; a swatch is named by the theme's role it takes its colour from.
    textColor: 'Text color', highlightColor: 'Highlight color', removeColor: 'Remove color', customColor: 'Custom color',
    colorMuted: 'Muted', colorPrimary: 'Primary', colorAccent: 'Accent', colorDanger: 'Danger',
    colorWarning: 'Warning', colorSuccess: 'Success', colorInfo: 'Info',
    subscript: 'Subscript', superscript: 'Superscript', indent: 'Increase indent', outdent: 'Decrease indent',
    clearFormatting: 'Clear formatting',
    // Text's size and font and a block's line height, from the theme (#1863): each menu and its choices.
    fontSize: 'Font size', fontSizeSmall: 'Small', fontSizeNormal: 'Normal', fontSizeLarge: 'Large',
    fontFamily: 'Font', fontFamilyDefault: 'Default', fontFamilyHeading: 'Heading', fontFamilyMono: 'Monospace',
    lineHeight: 'Line height', lineHeightDefault: 'Default', lineHeightTight: 'Tight', lineHeightNormal: 'Normal',
    lineHeightLoose: 'Loose',
    // The name of the source view's textarea, where the HTML is edited (#1867).
    sourceEditor: 'HTML source',
    // The find and replace panel (#1864): its name, fields, buttons, and the count of matches.
    find: 'Find', findReplace: 'Find and replace', replaceWith: 'Replace with', findPrevious: 'Previous match',
    findNext: 'Next match', matchCase: 'Match case', wholeWord: 'Whole word', toggleReplace: 'Toggle replace',
    replace: 'Replace', replaceAll: 'Replace all', closeFind: 'Close', findCount: '{current} of {total}',
    noResults: 'No results',
});
