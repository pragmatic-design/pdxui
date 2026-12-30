import { signal } from '@pdxui/core';

// Let the active page pause motion while either of the site's menus covers it.
export const navigationOpen = signal(false);
