// @vitest-environment node
// pdx-segmented rendered on the server (#1778): an option that names an icon is drawn as a
// `<pdx-icon>` in the markup. The template names the tag, declared `@lazy` in the script, so the
// server writes it and the component loads `pdx-icon` itself, in the browser only: a static build
// of a page holding a segmented with icons (the theme picker's scheme control) must not skip it.
//
// This file's module graph has no pdx-icon, as a page that renders no other icon: the server writes
// the element empty, as a client render does before the definition arrives — a prop is the client's
// property, never an attribute (render-string-parity.test.ts) — and the client's binding gives it its
// name when it hydrates. segmented-server-icon.test.ts renders it with pdx-icon defined.
//
// The server DOM is installed by the first import, and the rest are static, as in
// file-upload-server.test.ts.

import './server-dom';
import { describe, it, expect } from 'vitest';
import { html } from '@pdxui/core';
import { renderToStringWithReport } from '@pdxui/core/server';
import '../../src/segmented/pdx-segmented.pdx';

describe('pdx-segmented on the server', () => {
    it('renders an option\'s icon element, with no browser to read and no pdx-icon loaded', () => {
        expect(typeof document, 'this suite runs with no DOM').toBe('undefined');
        expect(typeof customElements === 'undefined' ? undefined : customElements.get('pdx-icon'), 'pdx-icon is not loaded here').toBeUndefined();
        const { html: markup, skipped } = renderToStringWithReport(() =>
            html`<pdx-segmented options='[{"label":"Light","value":"light","icon":"sun"}]'></pdx-segmented>`);
        expect(skipped).toEqual([]);
        expect(markup).toMatch(/<button[^>]*data-value="light"[^>]*>(?:(?!<\/button>).)*<pdx-icon><\/pdx-icon>(?:(?!<\/button>).)*Light/s);
    });

    it('the control: an option with no icon renders no icon element', () => {
        const { html: markup, skipped } = renderToStringWithReport(() =>
            html`<pdx-segmented options='[{"label":"Light","value":"light"}]'></pdx-segmented>`);
        expect(skipped).toEqual([]);
        expect(markup).not.toContain('<pdx-icon');
    });
});
