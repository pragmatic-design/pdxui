Use `pdx-code-scanner` to read photos or camera frames and `createCodeReader`
for custom controls. Use `pdx-barcode` and `pdx-qr-code` to generate symbols.
Restrict `formats` to the required names, e.g. `qr_code` or `code_128,ean_13`.
Use `source="file"` to omit the camera. Start only after a gesture.
Clear stale state on `pdx-scan-start`. Handle `pdx-scan` via
`event.detail.codes` (an array of format and rawValue pairs). Show text,
validate before use, and never follow a decoded link automatically.
Use `continuous` for repeated scans and `stop()` to cancel. Deduplicate IDs
at the order level. Keep manual entry available on `pdx-scan-error`.
Native support varies. For missing formats supply an app-owned `:fallback`
that loads a local detector on demand and releases resources on abort.
