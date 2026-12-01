⚠️ **An app with a Content-Security-Policy allows `blob:` images, or every flag is an empty box.**
Each flag is drawn from a `blob:` URL the component makes (the URL sanitiser admits no SVG data URL),
so `img-src` needs `blob:` beside `'self'`: `img-src 'self' data: blob:`. Without it the browser
refuses the image, the element keeps its size and shows nothing, and only the console says why
(a `securitypolicyviolation` on `img-src`). `pdx-image` needs the same for a picked file's preview.
