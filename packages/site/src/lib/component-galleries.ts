// A component page's galleries: the full reactive demos, one module each, and its feature tabs.
//
// The ported showcase pages (generated into ../demos/) and the pages written for the site
// (../demos-authored/) are read from their own directories — a copy next to the ported ones would make
// two files claim one tag. Both are keyed as '../demos/comp-NAME.pdx', so the lookups see one set.
//
// A component page's route loader imports its first tab's module (routes/component.pdx), so a
// generated page holds that gallery and the app takes it over; the other tabs load when picked.

import { getComponent } from './manifest';
import { shortName } from './component-content';

const globs = { ...import.meta.glob('../demos/comp-*.pdx'), ...import.meta.glob('../demos-authored/comp-*.pdx') };
const modules: Record<string, () => Promise<unknown>> = {};
for (const key in globs) modules[`../demos/${key.slice(key.lastIndexOf('/') + 1)}`] = globs[key];

const PREFIX = '../demos/comp-';

// Some component tags don't match their showcase page name 1:1 — map them.
const ALIAS: Record<string, string> = {
    'password-input': 'password', 'search-input': 'search', 'otp-input': 'otp',
    'radio-group': 'radio',
    'col': 'row-col', 'row': 'row-col',
    'navigation-menu-item': 'navigation-menu',
};

/** The gallery a component's page is named after: its short name, or the showcase page it maps to. */
export function galleryBase(tag: string): string {
    const short = shortName(tag);
    return ALIAS[short] || short;
}

/** Whether a gallery module exists for this name. */
export function hasGalleryModule(name: string): boolean {
    return !!modules[`${PREFIX}${name}.pdx`];
}

/** Import a gallery's module, so `<app-comp-NAME>` is defined. */
export async function loadGalleryModule(name: string): Promise<void> {
    await modules[`${PREFIX}${name}.pdx`]?.();
}

export interface GalleryTab { name: string; label: string }

/**
 * The feature tabs: the base demo, then every comp-<base>-<feature>.pdx whose <base>-<feature> is not
 * itself a real component (a real sub-component has its own route).
 */
export function featureTabs(base: string): GalleryTab[] {
    const tabs: GalleryTab[] = [];
    if (modules[`${PREFIX}${base}.pdx`]) tabs.push({ name: base, label: 'Overview' });
    const variantPrefix = `${PREFIX}${base}-`;
    for (const key in modules) {
        if (!key.startsWith(variantPrefix)) continue;
        const variant = key.slice(PREFIX.length).replace('.pdx', '');
        if (getComponent(variant)) continue;
        const suffix = variant.slice(base.length + 1);
        tabs.push({ name: variant, label: suffix.split('-').map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(' ') });
    }
    return tabs;
}
