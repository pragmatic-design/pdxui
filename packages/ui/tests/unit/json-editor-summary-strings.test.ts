// `<pdx-json-editor>`'s summary beside a complex field is library strings (#1761).
//
// It read "2 item(s)", "empty" and "set", written as English literals: an app could not translate them,
// and the shipped Italian could not reach them. Now they are `json-editor.items` (an ICU plural),
// `json-editor.none` and `json-editor.set`, and a language set after the editor rendered reaches them.
import { describe, it, expect, afterEach } from 'vitest';
import { setComponentStrings, clearComponentStrings } from '@pdxui/core';
import { cleanup, tick } from './helpers';
import '../../src/json-editor/pdx-json-editor.pdx';
import '../../src/button/pdx-button.pdx';

type Editor = HTMLElement & { schema: unknown; value: unknown };

const SCHEMA = {
    label: 'Config',
    fields: [
        { k: 'contacts', label: 'Contacts', type: 'objectList', fields: [{ k: 'label', label: 'Label', type: 'text' }] },
        { k: 'address', label: 'Address', type: 'object', fields: [{ k: 'city', label: 'City', type: 'text' }] },
    ],
};

const ITALIAN = { items: '{n, plural, one {# voce} other {# voci}}', none: 'vuoto', set: 'impostato' };

async function mountEditor(value: unknown): Promise<Editor> {
    document.body.innerHTML = '<pdx-json-editor></pdx-json-editor>';
    const el = document.body.firstElementChild as Editor;
    el.schema = SCHEMA;
    el.value = value;
    await tick(100);
    return el;
}

/** The summaries, in the schema's order: the list's, then the object's. */
const summaries = (el: Element) => [...el.querySelectorAll('.jcomplex-s')].map(s => s.textContent);

afterEach(() => {
    clearComponentStrings();
    cleanup();
    document.body.innerHTML = '';
});

describe('pdx-json-editor: a complex field\'s summary is library strings', () => {
    it('reads json-editor.items, with its plural, and json-editor.set', async () => {
        setComponentStrings('json-editor', ITALIAN);
        expect(summaries(await mountEditor({ contacts: [{ label: 'a' }, { label: 'b' }], address: { city: 'Torino' } })))
            .toEqual(['2 voci', 'impostato']);
        expect(summaries(await mountEditor({ contacts: [{ label: 'a' }], address: null })))
            .toEqual(['1 voce', 'vuoto']);
    });

    it('reads json-editor.none for an empty list', async () => {
        setComponentStrings('json-editor', ITALIAN);
        expect(summaries(await mountEditor({ contacts: [], address: null }))[0]).toBe('vuoto');
    });

    it('follows strings set after the editor rendered', async () => {
        const el = await mountEditor({ contacts: [{ label: 'a' }, { label: 'b' }], address: null });
        setComponentStrings('json-editor', ITALIAN);
        await tick();
        expect(summaries(el)).toEqual(['2 voci', 'vuoto']);
    });

    it('the control: in English it is "2 items", "1 item", "empty" and "set"', async () => {
        expect(summaries(await mountEditor({ contacts: [{ label: 'a' }, { label: 'b' }], address: { city: 'Torino' } })))
            .toEqual(['2 items', 'set']);
        expect(summaries(await mountEditor({ contacts: [{ label: 'a' }], address: null })))
            .toEqual(['1 item', 'empty']);
    });
});
