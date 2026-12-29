// The English defaults of 'file-upload', registered when the module that reads them loads, so an app
// that renders none of it does not load them before its first paint (#1975). The skill's
// component-strings.md lists every key from these modules; a language pack overrides them by key.
import { registerComponentStrings } from '@pdxui/core';

// `drop` is the dropzone's text and name when `label` is not set. `remove` names a
// file's × after the file; `rejected` is one refused file under the zone, `{reason}` one of
// tooLarge / notAccepted / tooMany; the upload errors show in the file's row.
registerComponentStrings('file-upload', {
    preview: 'Preview', previewName: 'Preview {name}',
    remove: 'Remove {name}', drop: 'Drop files here or click to browse', maxSize: 'Max {size}',
    rejected: '{name}: {reason}', tooLarge: 'File too large (max {size})', notAccepted: 'File type not accepted',
    tooMany: 'Too many files (max {n})', uploadFailed: 'Upload failed ({status})', networkError: 'Network error',
    // With `directory` (#1704): the zone's label, and why a dropped folder is refused when it cannot be read.
    dropFolder: 'Drop a folder here or click to browse', unreadable: 'Could not be read',
    // With `edit` (#1861): the dialog an image is edited in before it is added, and its two buttons.
    editTitle: 'Edit {name}', editApply: 'Apply', editCancel: 'Cancel',
});
