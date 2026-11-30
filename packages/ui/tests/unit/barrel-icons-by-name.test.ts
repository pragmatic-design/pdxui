// The barrel loads icons by name, not the whole set (#1566).
//
// `import '@pdxui/ui'` registered every component and, first, the whole «pragmatic» icon set: 359
// icons, 16.3 KB gzipped, on every app that imports it — the CDN build and @pdxui/framework's root
// with it. Everywhere else an icon is loaded for the name that is drawn (#333): the compiler imports
// the literal names, the resolver loads any other name of the set once, on demand. The barrel opted
// out of that so that no name had to load; it loads by name now, as the rest of the library does, and
// `registerPragmaticIcons()` stays the call for an app that wants the set up front.
//
// This file is its own module graph: it imports the barrel and reads the icon map.

import { describe, it, expect, beforeEach } from 'vitest';
import { cleanup, tick } from './helpers';
import '../../src/index';
import { definedIcon } from '../../src/icon/icon-map';

/** `zap`: an icon of the set that no component draws, so only the whole set would have put it here. */
const UNUSED = 'zap';

describe('the barrel loads icons by name (#1566)', () => {
    beforeEach(cleanup);

    it('puts no icon on the page that nothing drew: not the whole set', () => {
        expect(definedIcon(UNUSED)).toBeUndefined();
    });

    it('an icon drawn by name is loaded, and drawn once it arrives', async () => {
        const el = document.createElement('pdx-icon');
        el.setAttribute('name', UNUSED);
        document.body.appendChild(el);
        await tick();
        // The load of one icon module: awaited for what it does, not for a time.
        for (let i = 0; i < 50 && !el.querySelector('svg'); i++) await tick(10);
        expect(el.querySelector('svg'), 'the icon did not arrive').not.toBeNull();
        expect(definedIcon(UNUSED)).toBeTruthy();
    });

    it('the control: an icon a component imports is on the page at once', () => {
        // pdx-empty-state imports `inbox`, its default, and hands it to defineIcons when it loads.
        expect(definedIcon('inbox')).toBeTruthy();
    });
});
