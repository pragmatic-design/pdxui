Use `pdx-qr-code` for a string that should be readable by a scanner. The
symbol is generated locally. For a public URL use an ordinary anchor beside
the QR bound to the same address. Give the QR a meaningful `label` and avoid
secrets, especially in a static page. Start with `level="M"`. A higher level
such as Q or H adds redundancy and can make the symbol larger. Empty text
clears it. Oversized or malformed text replaces it with a localized error.
Keep all four sides clear. Use `size` in CSS pixels for a preview and
`module-width` in millimetres for print. The rendered element's `toSvg()`
returns the printable SVG string or null. Check a physical proof.
