The `file-picker` block shows the folder tree unless `:show-tree="false"`.
Add `manage` to edit your provider. The in-memory sample allows edits.
Cancel discards the choice, while a
completed folder or file operation persists. Enforce permissions on the server.

Use a `FileProvider` from `@pdxui/ui/file-provider` to adapt your backend.
For example, implement `list(path)` with a folder query returning a
`FileListing` and `stat(path)` with a lookup returning one `FileEntry`.
A DataSource can back that query, provided you map your IDs to stable paths
and return all children of the requested folder. Implement `createFolder(path)`
and `rename(path, name)` with commands returning the resulting entry,
`move(paths, to)` and `remove(paths)` with commands that resolve after commit.
Use `upload(path, file, options)` for the file stream and `download(path, options)`
for a blob or a URL. Reuse the same provider in the dialog and the main view.
Call `refresh()` on an open manager after writes from another client.

For a modal, copy `file-picker` with `npx pdx add file-picker`. Pass the editor's
provider, filter, initial path and optional multiple or preview flags. Commit
`$event.detail.entries` on `@pdx-pick`. Closing the dialog discards the draft selection.

For a single stored attachment outside the browser, use `pdx-file-preview` with the same provider and entry.

**Preview permissions.** Use `show-preview` with a FileProvider. A read-only
file can be previewed. For metadata only, return `permissions: { read: false,
write: false, delete: false }`, enforce access on the server and call
`refresh()` after a change. For text and media return a Blob and respect
the download signal and byte limit. See Providers for limits and URL ownership.
