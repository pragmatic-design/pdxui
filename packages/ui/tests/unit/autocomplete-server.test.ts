// @vitest-environment node
// pdx-autocomplete rendered on the server (#160), in Node with the server DOM a build installs. With
// a value and suggestions, its list holds the matches — highlighted — and a build that generates a
// page with one (the showcase's records) has to write it, not stop on elements built by hand.
//
// The server DOM is installed by the first import, and the rest are static: imported in a hook, the
// component's whole graph had to load inside the hook's timeout, which it missed under the pre-push
// gate's load.

import './server-dom';
import { describe, it, expect } from 'vitest';
import { html } from '@pdxui/core';
import { renderToStringWithReport } from '@pdxui/core/server';
import '../../src/autocomplete/pdx-autocomplete.pdx';

describe('pdx-autocomplete on the server', () => {
    it('renders its matches, highlighted, with nothing left as an empty host', () => {
        expect(typeof document, 'this suite runs with no DOM').toBe('undefined');
        const { html: markup, skipped } = renderToStringWithReport(() =>
            html`<pdx-autocomplete value="mil" :suggestions=${['Milan', 'Rome']}></pdx-autocomplete>`);
        expect(skipped).toEqual([]);
        // The matched part inside a <mark>, the comments the renderer leaves around a binding allowed;
        // since #1680 the mark is a row of the matcher's parts, with its row attribute.
        expect(markup).toMatch(/<mark\b[^>]*>(?:<!--[^>]*-->)*Mil(?:<!--[^>]*-->)*<\/mark>/);
        expect(markup).not.toMatch(/<mark\b[^>]*>(?:<!--[^>]*-->)*Rome/);
    });
});
