// A library string written when something opens follows a later change of the strings (#1756).
//
// The bare-mount sweep (`strings-follow-locale.test.ts`) sees what a component writes when it
// renders. Popovers, menus, dialogs, an editor and the rows of a list are built later, on a click,
// and wrote their strings once, then: opened before the app's language arrived, they stayed in
// English. Each scenario here opens one, replaces the strings with a marked copy of themselves, and
// nothing the library registers may be left in English anywhere on the page.

import { describe, it, expect, beforeAll, afterEach, vi } from 'vitest';
import { componentStringDefaults, createForm, setLibraryLocale } from '@pdxui/core';
import type { ComponentStrings } from '@pdxui/core';
import { cleanup, mount, tick } from './helpers';
import { englishDefaults, englishLeft, marked } from './strings-follow-locale-helpers';
import { openColumnChooser, closeColumnChooser } from '../../src/shared/column-chooser';
import { openFilterPopoverFor, closeFilterPopover, createEmptyState, type FilterFieldInfo } from '../../src/shared/filter-popover';
import { dialog } from '../../src/dialog/dialog-service';
import '../../src/filter-builder/pdx-filter-builder.pdx';
import '../../src/inline-edit/pdx-inline-edit.pdx';
import '../../src/wizard/pdx-wizard.pdx';
import '../../src/overlay/pdx-overlay-outlet.pdx';
import '../../src/json-editor/pdx-json-editor.pdx';
import '../../src/button/pdx-button.pdx';
import '../../src/field-list/pdx-field-list.pdx';
import '../../src/form-template/pdx-form-template.pdx';
import '../../src/tree-select/pdx-tree-select.pdx';

let english = new Set<string>();
let language: Record<string, ComponentStrings> = {};

beforeAll(() => {
    const defaults = componentStringDefaults();
    english = englishDefaults(defaults);
    language = marked(defaults);
});

afterEach(() => {
    closeColumnChooser();
    closeFilterPopover();
    dialog.closeAll();
    setLibraryLocale(null);
    cleanup();
    document.body.innerHTML = '';
    localStorage.clear();
});

/** Open the state, change the strings, and read what the page still says in English. */
async function englishAfterChange(open: () => Promise<void>): Promise<string[]> {
    await open();
    await tick(20);
    setLibraryLocale(language);
    await tick(20);
    return englishLeft(document.body, english);
}

const click = (sel: string, root: ParentNode = document) => {
    const target = root.querySelector<HTMLElement>(sel);
    if (!target) throw new Error(`nothing matches ${sel}`);
    target.click();
};

const anchor = (): HTMLElement => document.body.appendChild(document.createElement('button'));

// The app's own words are not English defaults: a label equal to one would read as left behind.
const FIELDS = [
    { field: 'name', label: 'Nome', type: 'string', operators: ['contains', 'eq'] },
    { field: 'category', label: 'Categoria', type: 'string', operators: ['in'],
      options: [{ label: 'Libri', value: 'Books' }, { label: 'Musica', value: 'Music' }] },
];

async function filterBuilder(attrs: Record<string, string> = {}): Promise<HTMLElement> {
    const el = await mount('pdx-filter-builder', attrs) as HTMLElement & { fields: unknown };
    el.fields = FIELDS;
    await tick(50);
    return el;
}

const SCENARIOS: [string, () => Promise<void>][] = [
    ['the filter builder\'s field picker', async () => {
        const el = await filterBuilder();
        click('.pdx-fb-add-btn', el);
    }],
    ['the filter builder\'s saved-filters menu, empty', async () => {
        const el = await filterBuilder({ 'saved-key': 'orders' });
        click('[data-part="saved"]', el);
        await tick(30);
    }],
    ['the saved-filters menu\'s name field', async () => {
        const el = await filterBuilder({ 'saved-key': 'orders' });
        click('[data-part="saved"]', el);
        await tick(30);
        click('.pdx-fb-saved-save');
    }],
    ['a text filter popover, with its second condition', async () => {
        const field: FilterFieldInfo = { field: 'name', label: 'Name', type: 'text' };
        openFilterPopoverFor(field, createEmptyState(field), anchor(), { onApply() {}, onClear() {}, onClose() {} });
    }],
    ['a set filter popover, searchable', async () => {
        const field: FilterFieldInfo = { field: 'city', label: 'City', type: 'enum', setFilter: true,
            options: [{ label: 'Torino', value: 'Torino' }, { label: 'Milano', value: 'Milano' }] };
        openFilterPopoverFor(field, createEmptyState(field), anchor(), { onApply() {}, onClear() {}, onClose() {} });
    }],
    ['an enum filter popover', async () => {
        const field: FilterFieldInfo = { field: 'tier', label: 'Tier', type: 'enum',
            options: [{ label: 'Gold', value: 'gold' }] };
        openFilterPopoverFor(field, createEmptyState(field), anchor(), { onApply() {}, onClear() {}, onClose() {} });
    }],
    ['the column chooser', async () => {
        openColumnChooser([{ field: 'name', header: 'Name', visible: true }], anchor(), { onToggle() {}, onReorder() {} });
    }],
    ['an inline edit, open', async () => {
        const el = await mount('pdx-inline-edit', {}) as HTMLElement & { value: unknown };
        el.value = 'John Doe';
        await tick(50);
        el.querySelector<HTMLElement>('.pdx-inline-edit-display')!
            .dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }));
    }],
    ['a wizard with steps', async () => {
        const el = document.createElement('pdx-wizard');
        for (let i = 0; i < 2; i++) {
            const step = document.createElement('div');
            step.setAttribute('data-wizard-step', '');
            step.setAttribute('data-label', `Passo ${i + 1}`);
            el.appendChild(step);
        }
        document.body.appendChild(el);
        await vi.waitFor(() => expect(el.querySelector('[data-wizard-next]')?.textContent).toBeTruthy());
    }],
    ['a confirm dialog', async () => {
        await mount('pdx-overlay-outlet');
        void dialog.confirm({ title: 'Delete it' });
        await tick(50);
    }],
    ['an alert dialog', async () => {
        await mount('pdx-overlay-outlet');
        void dialog.alert({ title: 'Fatto' });
        await tick(50);
    }],
    // With a row: the summary of an empty list is an English literal, not a library string (#1761).
    ['the json editor\'s list dialog', async () => {
        document.body.innerHTML = '<pdx-json-editor></pdx-json-editor>';
        const el = document.body.firstElementChild as HTMLElement & { schema: unknown; value: unknown };
        el.schema = { label: 'Config', fields: [{ k: 'contacts', label: 'Contacts', type: 'objectList', fields: [
            { k: 'label', label: 'Label', type: 'text' }] }] };
        el.value = { contacts: [{ label: 'Casa' }] };
        await tick(100);
        click('.jcomplex-b', el);
        await tick(100);
    }],
    ['a field list with no rows', async () => {
        const list = document.createElement('pdx-field-list') as HTMLElement & Record<string, unknown>;
        list.setAttribute('name', 'lines');
        list.form = createForm({ initialValues: { lines: [] } });
        list.itemFields = [{ name: 'product', type: 'text', label: 'Product' }];
        document.body.appendChild(list);
        await vi.waitFor(() => expect(list.querySelector('.pdx-field-list')).not.toBeNull());
    }],
    ['a field list with a row', async () => {
        const list = document.createElement('pdx-field-list') as HTMLElement & Record<string, unknown>;
        list.setAttribute('name', 'lines');
        list.form = createForm({ initialValues: { lines: [{ product: 'p' }] } });
        list.itemFields = [{ name: 'product', type: 'text', label: 'Product' }];
        document.body.appendChild(list);
        await vi.waitFor(() => expect(list.querySelectorAll('.pdx-field-list-row')).toHaveLength(1));
    }],
    ['a form template\'s list, empty', async () => {
        const el = document.createElement('pdx-form-template') as HTMLElement & { schema: unknown; showActions: boolean };
        document.body.appendChild(el);
        await tick();
        el.showActions = false;
        el.schema = { fields: [{ name: 'contacts', type: 'list', label: 'Contacts',
            itemFields: [{ name: 'mail', type: 'email', label: 'Email' }] }] };
        await tick(50);
    }],
    ['a tree select with no options, open', async () => {
        const el = await mount('pdx-tree-select', {}) as HTMLElement & { options: unknown };
        el.options = [];
        await tick(50);
        click('[role="combobox"]', el);
    }],
];

describe('a string written when something opens follows a later change of the strings', () => {
    for (const [name, open] of SCENARIOS) {
        it(name, async () => {
            const left = await englishAfterChange(open);
            expect(left, `${name} kept the English it wrote before the strings changed: ${left.join(', ')}`).toEqual([]);
        });
    }
});
