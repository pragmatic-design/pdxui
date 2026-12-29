// These advanced pages retain their URLs and API, reached through the parent gallery.
export const galleryExtensions: Readonly<Record<string, string>> = { 'video-editor': 'video-player' };

// Some component tags don't match their showcase page name 1:1 — map them.
export const galleryAliases: Readonly<Record<string, string>> = {
    ...galleryExtensions,
    'password-input': 'password', 'search-input': 'search', 'otp-input': 'otp',
    'radio-group': 'radio', 'calendar': 'date-picker',
    'col': 'row-col', 'row': 'row-col',
    'navigation-menu-item': 'navigation-menu',
};

// Feature tabs have the playground of their base component. Some combined
// galleries start with a different tag from their route name.
const targets: Readonly<Record<string, string>> = {
    'data-grid-virtual': 'data-grid',
    'data-grid-grouping': 'data-grid',
    'data-grid-editing': 'data-grid',
    'data-grid-selection': 'data-grid',
    'data-grid-filtering': 'data-grid',
    'data-grid-toolbar': 'data-grid',
    'chart-advanced': 'chart',
    'chart-specialized': 'chart',
    'form-composition': 'form',
    'form-advanced': 'form',
    'number-masked': 'number-input',
    'password-search': 'password-input',
    'otp-pin': 'otp-input',
    'otp': 'otp-input',
    'password': 'password-input',
    'search': 'search-input',
    'row-col': 'row',
    'skeleton': 'spinner',
    'overlay-stack': 'dialog',
};

/** Place the playground after the first example. Providers have live state controls instead. */
export function galleryPlayground(page: string): string | undefined {
    if (['provide', 'data-source', 'overlay-outlet'].includes(page)) return;
    return 'pdx-' + (targets[page] ?? page);
}
