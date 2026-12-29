// The English defaults of 'file-manager', registered when the module that reads them loads, so an app
// that renders none of it does not load them before its first paint (#1975). The skill's
// component-strings.md lists every key from these modules; a language pack overrides them by key.
import { registerComponentStrings } from '@pdxui/core';

// pdx-file-manager (#1710). `root` is the first crumb, the top folder's name. `newFolderName` is
// the name a new folder starts with, for the user to change; `newFolder` the button. The `error*`
// strings say why the provider refused, by the FileProviderError's code; `errorFailed` is any other
// failure. `deleteTitle` asks before deleting `{n}` entries.
registerComponentStrings('file-manager', {
    label: 'Files', root: 'Files', toolbar: 'File actions', newFolder: 'New folder', newFolderName: 'New folder',
    upload: 'Upload', rename: 'Rename', renameLabel: 'New name for {name}', delete: 'Delete', view: 'View',
    icons: 'Icons', details: 'Details', search: 'Search in this folder', name: 'Name', size: 'Size',
    modified: 'Modified', empty: 'This folder is empty', noMatch: 'Nothing here matches', choose: 'Choose',
    dropHint: 'Drop files here to upload',
    uploading: '{n, plural, one {Uploading # file…} other {Uploading # files…}}',
    uploaded: '{n, plural, one {# file uploaded} other {# files uploaded}}',
    deleteTitle: '{n, plural, one {Delete # item?} other {Delete # items?}}',
    deleteMessage: 'This cannot be undone.',
    deleted: '{n, plural, one {# item deleted} other {# items deleted}}',
    folders: 'Folders', moved: '{n, plural, one {# item moved} other {# items moved}}',
    // The context menu's entries (rename, delete, newFolder and upload are the toolbar's), what a
    // copy announces, and a column head's name while the details are sorted by it.
    open: 'Open', cut: 'Cut', copy: 'Copy', paste: 'Paste',
    copied: '{n, plural, one {# item copied} other {# items copied}}',
    sortedAscending: '{column}, sorted ascending', sortedDescending: '{column}, sorted descending',
    // The preview pane (`show-preview`): its name, what it says with no entry selected or none it
    // can draw, a PDF's link, and what a folder's details say it is.
    preview: 'Preview', closePreview: 'Close preview', previewEmpty: 'Select a file to preview it', previewNone: 'No preview available',
    openNewTab: 'Open in a new tab', folder: 'Folder',
    selectedCount: '{n, plural, one {# selected} other {# selected}}',
    errorNotFound: 'It is no longer there.', errorConflict: 'That name is already taken.',
    errorForbidden: 'You are not allowed to do that.', errorInvalid: 'That name cannot be used.',
    errorFailed: 'That did not work. Try again.',
});
