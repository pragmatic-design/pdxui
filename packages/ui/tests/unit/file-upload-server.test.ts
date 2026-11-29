// @vitest-environment node
// pdx-file-upload rendered on the server (#160), in Node with the server DOM a build installs. Its hint
// prints the size limit in the app's locale (#1524), and a static build of a page holding one (the
// showcase's) must write it: the locale is read from the host and the app, never from `document`,
// which a server render does not have.
//
// The app's locale, not a `lang` around the element: a server render builds the component before it
// is placed in its parent, so no ancestor's `lang` is there to read. And not the machine's: the
// expected text must not depend on the language of the computer running the suite.
//
// The server DOM is installed by the first import, and the rest are static, as in
// autocomplete-server.test.ts.

import './server-dom';
import { describe, it, expect, afterEach, vi } from 'vitest';
import { html, initI18n, setLocale } from '@pdxui/core';
import { renderToStringWithReport } from '@pdxui/core/server';
import '../../src/file-upload/pdx-file-upload.pdx';

afterEach(() => { setLocale('en-US'); vi.unstubAllGlobals(); });

describe('pdx-file-upload on the server', () => {
    it('renders its size hint in the app\'s locale, with no browser to read', () => {
        expect(typeof document, 'this suite runs with no DOM').toBe('undefined');
        // A machine in Italian ("1,5") and an app in English ("1.5"): the app's wins, on any machine.
        vi.stubGlobal('navigator', { language: 'it-IT' });
        initI18n({ locales: ['en-US', 'it-IT'], default: 'en-US', detect: false });
        setLocale('en-US');
        const { html: markup, skipped } = renderToStringWithReport(() =>
            html`<pdx-file-upload max-size="1572864"></pdx-file-upload>`);
        expect(skipped).toEqual([]);
        expect(markup).toContain('1.5 MB');
    });
});
