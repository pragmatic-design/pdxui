---
title: Providers
description: How a component that shows a backend's data talks to it — through an object you hand it, never a URL — for notifications and files; and the engine that draws PDF documents, with the signature fields placed and filled in over them.
order: 9.5
---

# Providers

Some components show data that lives on a server and changes there: notifications, files, comments.
They do not fetch it. You give them a **provider**, a plain object with the methods the component
needs, and the component calls those methods. Where the data comes from, how it is authenticated, how
errors are retried and what the payload looks like stay in your code, in one place.

The pattern has three parts, the same for every component that uses it:

- **An interface**, exported by the component's module: the methods it calls and the shapes it expects.
  Optional methods turn features on: a component offers what its provider can do and nothing else.
- **An in-memory provider**, shipped beside it, for tests, demos and a screen built before its backend.
- **Your adapter**, which maps your backend's payload onto those shapes. It is the only part that knows
  your API.

A provider is a property, not an attribute: set it from a script, or bind it with `:provider`.

```html
<pdx-notification-center :provider="notifications" toast></pdx-notification-center>
```

Changing the property swaps the source: the component drops what it loaded, reads the first page
from the new provider and, if it subscribed to the old one, stops listening to it. Removing the
element stops listening too.

## Notifications

`pdx-notification-center` is an inbox behind a bell. Its provider, `NotificationProvider`, comes from
`@pdxui/ui/notification-center`:

| Method | Required | What the component does with it |
|---|---|---|
| `list(cursor?)` | yes | The first page when the provider is set, then each `next` when the list is scrolled to its end. Returns `{ items, next?, unread? }`, newest first. |
| `markRead(ids)` | yes | A notification was opened. |
| `markAllRead()` | yes | "Mark all as read". |
| `remove(id)` | no | Each notification gets a remove button. |
| `subscribe(onItem)` | no | Notifications arrive live: each counts in the badge, goes to the top of the list, is announced to a screen reader and, with `toast`, shows a toast. Returns the function that stops it. |

A notification is `{ id, title, body?, time, read, href?, icon?, tone? }`. `time` is an ISO string, a
timestamp or a `Date`. `href` makes the notification a link. `tone` (`info`, `success`, `warning`,
`danger`) colours its unread mark.

The badge counts what the page says is unread. When `list` returns `unread`, that is the count at the
source, across every page. Without it, the badge counts the unread notifications loaded so far.

### An adapter

```ts
const notifications: NotificationProvider = {
  async list(cursor) {
    const res = await api.get('/notifications', { after: cursor });
    return { items: res.rows.map(toItem), next: res.nextCursor, unread: res.unreadTotal };
  },
  markRead: (ids) => api.post('/notifications/read', { ids }),
  markAllRead: () => api.post('/notifications/read-all'),
  subscribe(onItem) {
    const stream = new EventSource('/notifications/stream');
    stream.onmessage = (e) => onItem(toItem(JSON.parse(e.data)));
    return () => stream.close();
  },
};
```

`toItem` is the one function that knows your payload. Every component that takes a provider works
this way, so an adapter is all you write to put a new backend behind it.

### In tests and demos

```ts
import { createMemoryNotificationProvider } from '@pdxui/ui/notification-center';

const provider = createMemoryNotificationProvider({ items: seed, pageSize: 20 });
provider.push({ id: 'n1', title: 'Server restarted', time: new Date().toISOString(), read: false });
```

`push` plays the part of the server: the notification is added and sent to every subscriber. The
provider keeps its state in memory, so a test reads `provider.items` to see what was marked read.

## Files

A file provider is shared by every component that shows files, so it has its own module instead of
a component's: `FileProvider` and its types come from `@pdxui/ui/file-provider`, the in-memory one
from `@pdxui/ui/file-provider/memory`, one over HTTP from `@pdxui/ui/file-provider/http`. An app
imports only the one it uses.

Paths are absolute and use `/`: the root is `/`, and a folder's children are `/<folder>/<name>`.

| Method | Required | What it does |
|---|---|---|
| `list(path)` | yes | The entries directly inside a folder: `{ entries }`. |
| `stat(path)` | yes | One entry. |
| `createFolder(path)` | yes | Creates a folder whose parent exists, and returns it. |
| `rename(path, name)` | yes | A new name in the same folder; returns the entry as it is now. |
| `move(paths, to)` | yes | Moves each entry into the folder `to`. |
| `copy(paths, to)` | no | Copies each entry, a folder with what is inside it. Without it, a component offers no copy. |
| `remove(paths)` | yes | Removes each entry, a folder with everything in it. |
| `upload(path, file, { onProgress, signal })` | yes | Puts the file in a folder under its own name, and returns the new entry. `signal` aborts it. |
| `replace(path, file, { onProgress, signal })` | no | Gives the file at `path` the new content and type; its path and name stay, and it returns the entry as it is now. An aborted replace keeps the old content. Without it, a component saves a copy. |
| `download(path, options?)` | yes | The file's content as a `Blob`, or a URL it can be fetched from. |
| `thumbnail(path, size, signal?)` | no | A URL of a picture of the file. Without it, a component shows an icon. |

With `show-preview` the [file manager](/components/pdx-file-manager) requests an image
thumbnail first. Plain text, video and audio require a click. Text is displayed literally.
For preview downloads, honour `options.signal` and `options.maxBytes` (64 KiB for text,
16 MiB for images, PDF and media). The HTTP provider stops reading when the decoded
body exceeds that limit. The pane also checks returned blobs from older providers.
URLs for images and PDF remain under the provider's control. For text and media return
a blob so the pane can check its size. Unknown formats show metadata only.

An entry is `{ path, name, kind, size?, modified?, mime?, permissions? }`. `kind` is `file` or
`folder`; `modified` is an ISO string; `permissions` is `{ write, delete, read? }`. Omitting
permissions allows all three. Existing read-only files with `write: false`
and `delete: false` can still be opened.

Set `read: false` when the user may see a file's name and metadata but cannot
access its contents. File Manager skips thumbnails and downloads, disables
Open and Copy and excludes the whole selection from Choose if it includes
a restricted file. On permission changes call `refresh()` to update the
listing and discard stale previews. The flag applies to files. To hide
metadata or restrict folder navigation, filter the provider's listing.

Enforce access on the server for every operation, including thumbnails,
downloads and copies of folders containing restricted files. The in-memory
provider checks downloads and copies locally. A listing cannot revoke bytes
or URLs already delivered to the browser.

Every provider refuses the same way: it rejects with a `FileProviderError` whose `code` says why, so a
component can tell the user.

| `code` | When |
|---|---|
| `not-found` | No entry at the path, or a folder was expected and it is a file. |
| `conflict` | The name is taken in the target folder, or a folder would move inside itself. |
| `forbidden` | The entry's permissions refuse it, or the root would be renamed or removed. |
| `invalid` | A name that is empty, `.`, `..` or holds a `/`. |

A change that is refused changes nothing: a `move` of three entries where one is locked moves none.

### Pick files in a dialog

Copy the `file-picker` block with `npx pdx add file-picker`. Pass the same
`provider` as the editor and an initial `path`. The built-in button opens
a modal with a fresh selection. Use `filter="image/*"` for a single cover,
or `multiple filter=".txt,.csv"` to attach documents. Add `preview` for a
reading pane. The folder tree is visible by default. Set `:show-tree="false"`
to hide it. Pass `manage` to enable file and folder changes on your provider.
Changes take effect immediately, even if the user later cancels the selection.
Without a provider the example uses an editable in-memory library.
The app receives `@pdx-pick` with `$event.detail.entries` when
the user confirms. Cancel and Escape preserve the last confirmed choice.
A filter only controls which files are listed. The provider enforces access.
See the [File Manager demo](/components/pdx-file-manager) and
[Image Editor](/components/pdx-image-editor).

### Preview an attachment

Use `show-preview` on [File Upload](/components/pdx-file-upload) to check
the selected file before sending it. The preview works without an upload URL.
On a review screen, use [File Preview](/components/pdx-file-preview) separately
to place the document beside the fields the reviewer needs to check.

```pdx
<template>
  <pdx-file-upload label="Delivery note" ::value="notes" />
  <pdx-file-preview :file="notes[0] ?? null" />
</template>

<script>
let notes = $signal<File[]>([]);
</script>
```

For a stored document bind `:entry="selected" :provider="files"` instead.
A local `file` takes precedence. Selecting another file or removing the viewer
cancels pending provider reads, stops playback and releases object URLs the
viewer created. If you supply a local image's `thumbnail` URL, release it
yourself when done.

The viewer renders text, CSV, TSV, Markdown, JSON, XML, YAML, CSS and source
files as literal text. It never executes a script or turns Markdown into HTML.
When the server supplies no media type or `application/octet-stream`, the
extension identifies common text files such as `.ts`, `.py` and `.sql`.
Text is limited to 64 KiB and 2,048 lines. Files containing a null character
are rejected. Stored text needs an explicit click on Preview.

The browser handles audio and video playback. PDFs open in a new tab by
default. To keep the reader on the page, supply a `pdfView` snippet. This adds a
Preview button for local files and for providers returning a Blob. A provider
that returns a URL still gets an external link. Closing the preview releases
the embedded viewer. The PDF engine loads its decoder on the first preview.

```pdx
<template>
  <pdx-file-upload label="Contract" accept=".pdf" ::value="documents" />
  <pdx-file-preview :file="documents[0] ?? null">
    @snippet pdfView(source, name, onError) {
      @defer (immediate) {
        <pdx-pdf-viewer :engine="engine" :src="source" :filename="name" :label="name" @pdx-error="onError()" />
      }
    }
  </pdx-file-preview>
</template>

<script>
import { createPdfjsEngine } from '@pdxui/pdf/pdfjs';
const engine = createPdfjsEngine();
let documents = $signal<File[]>([]);
</script>
```

The download limits above also
apply to local files. Listen for `pdx-preview-error` to distinguish a failed
read, size limit, unsupported response or decoding error. Dismissing a
preview does not report an error.

### Over HTTP

`createHttpFileProvider({ baseUrl, headers?, fetch?, thumbnails?, replace? })` speaks a small REST contract.
A server that implements it needs no adapter on the client. A read sends the path in the query; a
change sends JSON.

| Route | Body | Answer |
|---|---|---|
| `GET {baseUrl}/list?path=` | | `{ entries }` |
| `GET {baseUrl}/stat?path=` | | an entry |
| `POST {baseUrl}/folders` | `{ path }` | the new folder |
| `POST {baseUrl}/rename` | `{ path, name }` | the entry |
| `POST {baseUrl}/move` | `{ paths, to }` | nothing |
| `POST {baseUrl}/copy` | `{ paths, to }` | nothing |
| `POST {baseUrl}/remove` | `{ paths }` | nothing |
| `POST {baseUrl}/upload?path=` | multipart, the file in the field `file` | the new entry |
| `POST {baseUrl}/replace?path=` | multipart, the file in the field `file`; `path` is the file's | the entry; asked for only with `replace: true` |
| `GET {baseUrl}/download?path=` | | the file's bytes |
| `GET {baseUrl}/thumbnail?path=&size=` | | an image; asked for only with `thumbnails: true` |

A refusal is a status: 404 `not-found`, 409 `conflict`, 403 `forbidden`, 400 or 422 `invalid`. A JSON
body `{ code, message }` can say it more precisely, and its `code` wins over the status. Any other
failing status rejects with a plain `Error`.

`headers` is an object, or a function called at every request, so a token that is refreshed is the one
sent:

```ts
import { createHttpFileProvider } from '@pdxui/ui/file-provider/http';

const files = createHttpFileProvider({
  baseUrl: '/api/files',
  headers: () => ({ Authorization: `Bearer ${auth.token()}` }),
});
```

A backend with an API of its own gets an adapter instead, written against `FileProvider` like the
notifications one above.

### In tests and demos

```ts
import { createMemoryFileProvider } from '@pdxui/ui/file-provider/memory';

const files = createMemoryFileProvider({
  entries: [
    { path: '/docs/' },
    { path: '/docs/readme.txt', content: 'hello', mime: 'text/plain' },
    { path: '/locked/', permissions: { write: false, delete: false } },
  ],
});
```

A path that ends with `/` is a folder; the folders a path names are created with it. The tree lives in
memory and keeps the permissions it was given, so a test sees the same refusals a server would make.

### The file manager

`<pdx-file-manager>` shows a folder of a provider: a folder tree, a breadcrumb, a toolbar (new folder,
upload, rename, delete, the view, search in the folder) and the entries as details or icons. The folder
shown is the `path` model, the selection the `selected` model; the tree opens down to the folder shown,
however it was reached, and asks the provider for a branch when it opens. Delete asks before it
removes. Entries dragged onto a folder, in the list or in the tree, are moved there with the provider's
`move`; a folder that refuses writing takes no drop. Ctrl+X, Ctrl+C and Ctrl+V cut, copy and paste
into the folder shown (copy only when the provider has `copy`); a right click, Shift+F10 or the menu
key opens a menu of what can be done on the selection, or in the folder off the entries; the column
heads of the details sort by name, size or date. `show-tree="false"` leaves the tree out.
`show-preview` adds a pane showing the entry selected: an image as a picture (the provider's
`thumbnail` when it has one, else what `download` gives), a PDF with a way to open it in a new tab (a
link when `download` gives a URL; content is opened as a PDF, whatever its bytes), and every entry's
type, size and date. The pane goes under the files where the file manager is narrow, beside them where
it is wide. `download` gives a file's content with its type: a picture without one is not drawn. Upload opens the
system's file picker, and files dropped anywhere on the list are uploaded too: both go through the
provider's `upload`, into the folder shown, with one progress bar for the lot. Up to three
files upload at once by default. Set `concurrency` to change the limit. The
[transfer examples](/infra/transfers) also show how to resume a download. A refusal is shown to
the user in words, by its `code`.

```html
<pdx-file-manager :provider="files" ::path="folder" @pdx-open="preview($event.detail.entry)"></pdx-file-manager>
```

With `pick` it is a picker: no rename, delete or upload, and Choose, or a double click on a file, emits
`pdx-pick` with `{ entries }`. `filter` takes an `accept` list and shows the files it admits and every
folder; `selection-mode="single"` takes one entry at a time.

```html
<pdx-file-manager :provider="files" pick filter="image/*" selection-mode="single" @pdx-pick="attach($event.detail.entries)"></pdx-file-manager>
```

After a change the provider made elsewhere, `refresh()` lists the folder again.

### Editing a document with images

Pass the same provider to [Rich Text](/components/pdx-rich-text) and the image
picker. Choose **Image** and **Browse** to insert a stored file. The editor asks
for an alternative description or an explicit decorative choice. For a photo that
needs cropping, rotation or filters, use File Upload's `edit` tools before upload.
The gallery's **Prepare an image** example writes the result to `/images`. Only
the edited file goes to the store. A failed transfer leaves the document intact.
Closing the picker cancels pending insertion even when a provider ignores its
abort signal.

### Adding an editor command

Import the types and preset from `@pdxui/ui/rich-text/extensions`. Supplying
`extensions` replaces the default kit, so include `MinimalKit`, `StarterKit`
or `DocumentKit` if you want its commands and history. Give the extension
and command distinct names that the editor does not already use.

A command checks its availability without changing anything when called without
`dispatch`. With a dispatcher, make the edit in one transaction. Use the same
command in the keymap. Put its name in the toolbar string to show the button,
for example `toolbar="review | undo redo"`. The button's `label` is a key in
the `rich-text` component strings. Register its default text and translate that
key with your other [component strings](/docs/i18n). The shortcut label uses
the same key. The **Review selected text** example shows a command that
preserves the selection and participates in undo.

## PDF documents

`<pdx-pdf-viewer>` shows a PDF document's pages, read and drawn by an **engine**: the same pattern, for
a library rather than a backend. The contract is `@pdxui/ui/pdf-engine`, and the engines are in
`@pdxui/pdf`. The first is [pdf.js](https://github.com/mozilla/pdf.js), which the app installs beside it
(Apache 2.0, see [Licensing](/docs/licensing)):

```bash
npm i @pdxui/pdf pdfjs-dist
```

```html
<pdx-pdf-viewer :engine="engine" src="/contracts/2026-04.pdf"></pdx-pdf-viewer>

<script>
import { createPdfjsEngine } from '@pdxui/pdf/pdfjs';
const engine = createPdfjsEngine();
</script>
```

An app that never shows a PDF ships no engine: the viewer imports none, and creating the pdf.js engine
loads nothing until the first document opens. pdf.js then parses in a module worker of its own. `pdx()`
configures the dev server for it, so opening the first document does not reload the page.

`src` takes a URL, or the document's bytes as a property: a `Blob` (a `File` from an input), an
`ArrayBuffer` or a `Uint8Array`. The pages scroll in one column and only those near the viewport are
drawn. Each page is a group named «Page 3 of 12», and the text over it is a layer the viewer draws from
the engine's text runs: it is what is selected, copied and read by a screen reader. The `page`, `zoom`
(`fit-width`, `fit-page` or a factor, `1` being 100%) and `rotation` (0, 90, 180, 270) are models:

```html
<pdx-pdf-viewer :engine="engine" :src="file" ::page="page" zoom="fit-page"
  @pdx-load="pages = $event.detail.pageCount" @pdx-error="failed($event.detail.error)"></pdx-pdf-viewer>
```

On the pages, N and P go to the next and previous page, Home and End to the first and last, + and −
zoom, 0 fits the width, R and Shift+R turn; `goToPage(n)`, `zoomIn()`, `zoomOut()` and `rotate()` do
the same from a script.

The toolbar opens a side panel, the model `panel`: the pages' `thumbnails`, or the document's
`outline` when it has one, each entry going to its page. Ctrl+F (⌘F) opens the find field: every match
is marked over the drawn text, Enter and Shift+Enter step through them, and `find(text)`,
`findNext()` and `findPrevious()` do it from a script. `print()` prints every page as the document has
it, one per sheet, and `download()` saves the document under `filename`:

```html
<pdx-pdf-viewer :engine="engine" src="/contract.pdf" filename="contract" panel="thumbnails"></pdx-pdf-viewer>
```

### Signature fields

With `mode="design"` an author places fields on the pages: `signature`, `initials`, `date` and `text`,
each added in the middle of the page shown, then dragged and resized with the pointer, or moved with the
arrow keys and resized with Alt and the arrows; Delete removes one, and the field bar marks it required
or not. The model `fields` holds them, each `{ id, page, rect, kind, required, assignee? }` with its
`rect` in PDF points from the page's top left, so a field stays on the same words at any zoom or turn.
With `mode="sign"` a signer is taken through them, the required ones first and each in reading order:
a signature or initials open a pad, a date fills itself in with today's, a text field is typed in. Finish
fires `pdx-sign` with one value per field, in the order of `fields`, each `{ fieldId, image?, text? }`
(a drawing as a PNG data URL):

```html
<pdx-pdf-viewer :engine="engine" :src="contract" mode="sign" :fields="fields"
  @pdx-sign="send($event.detail.values)"></pdx-pdf-viewer>
```

The viewer collects; it does not change the document. Writing the values into the PDF (flattening
them onto the pages) and a cryptographic signature (PKI, PAdES) belong to the server, which has the
document, the signer's identity and the certificates: send it the document's id and the values.

### Another engine

An engine is an object with `load(source)`, which returns a document: its `pageCount`, each page's
`pageSize(n)` in points, and `render(n, canvas, { scale, rotation, pixelRatio })`. Its text is optional:
`textRuns(n)` gives each run of text with its position, and without it the pages are drawn with no text
layer; `search(query)` is optional too, and without it the viewer searches the runs; `outline()` gives the
bookmarks, each with its title, its page (or `null`, for a link out of the document) and those under
it, and without it the panel has thumbnails only. The engine gives
data, never markup: the viewer draws the text layer and the selection the same way for every engine,
so replacing pdf.js is changing one property. Every engine passes the conformance suite in the
repository, `packages/pdf/tests/conformance.ts`.
