// @vitest-environment node
// pdx-segmented rendered on the server with pdx-icon defined (#1778), as on a page whose other
// components load it: the `@lazy` tag is still the template's element, so the server renders it as the
// component it is — its host and its container — and not as a bare tag.
//
// The server DOM is installed by the first import, and the rest are static, as in
// file-upload-server.test.ts.

import './server-dom';
import { describe, it, expect } from 'vitest';
import { html } from '@pdxui/core';
import { renderToStringWithReport } from '@pdxui/core/server';
import '../../src/icon/pdx-icon.pdx';
import '../../src/segmented/pdx-segmented.pdx';

describe('pdx-segmented on the server, pdx-icon defined', () => {
    it('renders the option\'s icon as the component it is', () => {
        const { html: markup, skipped } = renderToStringWithReport(() =>
            html`<pdx-segmented options='[{"label":"Light","value":"light","icon":"sun"}]'></pdx-segmented>`);
        expect(skipped).toEqual([]);
        expect(markup).toMatch(/<pdx-icon[^>]*\bdata-pdx-ssr="\d+"[^>]*><span class="pdx-icon-container"/);
        expect(markup).toContain('Light');
    });
});
