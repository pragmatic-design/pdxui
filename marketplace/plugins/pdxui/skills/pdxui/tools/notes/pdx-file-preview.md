**Choose the smallest attachment view.** For a local File, bind
`<pdx-file-preview :file="attachment" />`. For a stored item, bind
`:entry="selected" :provider="storage"` instead. Changing the item or removing
the preview cancels reads, releases its object URLs and stops media.
If supplying a local thumbnail URL, its creator must revoke it.

Use `show-preview` on File Upload or File Manager for their built-in panes.
A standalone pane is useful on a ticket, in a review drawer or beside a form.
Text, CSV, Markdown, JSON, XML, YAML and code are literal up to 64 KiB and 2,048 lines. Images, PDFs and media downloads have a 16 MiB
limit. Use the `pdfView(source, name, onError)` snippet with `@defer (immediate)`, `pdx-pdf-viewer` and `createPdfjsEngine()` from `@pdxui/pdf/pdfjs` for on-demand inline PDF viewing of local files and provider Blobs. A provider URL opens in a new tab. Unsupported files show metadata. A provider
must enforce access and limits, including for URLs it returns. Use
`@pdx-preview-error` for telemetry, never upload on preview. See Providers.
