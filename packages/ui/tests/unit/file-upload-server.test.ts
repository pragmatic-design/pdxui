// @vitest-environment node
// pdx-file-upload rendered on the server (#160), in Node with the server DOM a build installs. Its hint
// prints the size limit in the page's locale (#1524), and a static build of a page holding one (the
// showcase's) must write it: the locale is read from the host, never from `document`, which a server
// render does not have.
//
// The server DOM is installed by the first import, and the rest are static, as in
// autocomplete-server.test.ts.

import './server-dom';
import { describe, it, expect } from 'vitest';
import { html } from '@pdxui/core';
import { renderToStringWithReport } from '@pdxui/core/server';
import '../../src/file-upload/pdx-file-upload.pdx';

describe('pdx-file-upload on the server', () => {
    it('renders its size hint in the page\'s locale, with no browser to read', () => {
        expect(typeof document, 'this suite runs with no DOM').toBe('undefined');
        const { html: markup, skipped } = renderToStringWithReport(() =>
            html`<div lang="it-IT"><pdx-file-upload max-size="1572864"></pdx-file-upload></div>`);
        expect(skipped).toEqual([]);
        expect(markup).toContain('1,5 MB');
    });
});
