// The English defaults of 'pdf-viewer', registered when the module that reads them loads, so an app
// that renders none of it does not load them before its first paint (#1975). The skill's
// component-strings.md lists every key from these modules; a language pack overrides them by key.
import { registerComponentStrings } from '@pdxui/core';

// pdx-pdf-viewer (#1714). `label` names the pages when the viewer's `label` is not set; `page` names
// each page and each thumbnail, and is what going to a page announces; `of` follows the page number
// field. `panel` is the side panel's button, `find` the find button and field; `match` counts the
// matches beside the field and is what moving between them announces.
registerComponentStrings('pdf-viewer', {
    label: 'PDF document', toolbar: 'Document tools', previous: 'Previous page', next: 'Next page',
    pageNumber: 'Page number', of: 'of {n}', page: 'Page {n} of {count}',
    zoomOut: 'Zoom out', zoomIn: 'Zoom in', zoom: 'Zoom', fitWidth: 'Fit width', fitPage: 'Fit page',
    rotate: 'Rotate clockwise', error: 'The document could not be opened.',
    panel: 'Side panel', thumbnails: 'Thumbnails', outline: 'Outline',
    find: 'Find in document', findPrevious: 'Previous match', findNext: 'Next match', closeFind: 'Close find',
    match: '{n} of {count}', noMatches: 'No matches',
    print: 'Print', preparingPrint: 'Preparing to print…', printError: 'The document could not be printed.',
    download: 'Download',
    // The signature fields (#1714): the design mode's toolbar and the kinds it places.
    fields: 'Signature fields', signature: 'Signature', initials: 'Initials', date: 'Date', text: 'Text',
    required: 'Required', removeField: 'Remove field', movableField: 'movable field',
    fieldInstructions: 'Arrow keys move the field; with Shift, further. Alt with the arrow keys resizes it. Delete removes it.',
    // A field's name, «Signature, page 2, required, filled in», joined with commas.
    fieldName: '{kind}, page {page}', isRequired: 'required', filled: 'filled in',
    // The sign mode's toolbar, and the pad a signature or initials are drawn in.
    signing: 'Signing', fieldsCount: 'Fields: {count}', fieldOf: 'Field {n} of {count}',
    previousField: 'Previous field', nextField: 'Next field',
    requiredLeft: 'Required fields left: {n}', readyToFinish: 'Every required field is filled in', finish: 'Finish',
    signatureTitle: 'Your signature', initialsTitle: 'Your initials', apply: 'Apply', cancel: 'Cancel',
});
