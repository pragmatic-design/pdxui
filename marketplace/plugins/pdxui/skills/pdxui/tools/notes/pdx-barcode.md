Use `pdx-barcode` for linear labels. Bind a string to `value` to keep leading zeros.
Default `code128` accepts 1–128 printable ASCII characters. For retail identifiers
pick `ean8`, `ean13` or `upca` and supply 7, 12 or 11 digits respectively to
compute the last digit, or include it for verification. Invalid data clears the
bars and displays an error. Empty input clears both. Keep the white margins.
Bind `:module-width="0.4"` for a 0.4 mm narrow bar on paper. Use `toSvg()`
on the mounted element for standalone artwork, checking for null. A reduced
preview cannot predict physical scan quality. Check a printed sample.
