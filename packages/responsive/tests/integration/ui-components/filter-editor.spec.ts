import { test, expect, type Page } from './contracts/fixture';
import { openPage, loadMarkup } from './contracts/measure';

const dialog = '.pdx-dg-filter-popover';
const input = dialog + ' pdx-input input';
const field = { field: 'code', label: 'Code', type: 'text' };
const condition = { field: 'code', operator: 'contains', value: '00123' };
const chip = '.pdx-fb-chip-label';

async function mount(page: Page, initial: unknown[] = [condition]) {
    const markup = '<pdx-filter-builder></pdx-filter-builder>';
    await openPage(page, '/gotchas.html?case=filter-editor');
    await loadMarkup(page, markup);
    await page.evaluate(({ initial, field }) => {
        const builder = document.createElement('pdx-filter-builder');
        Object.assign(builder, { fields: [field], value: initial });
        document.body.appendChild(builder);
        document.addEventListener('focusin', e => {
            if (e.target instanceof Element && e.target.closest('.pdx-dg-filter-popover')) {
                document.body.dataset.entries = String(Number(document.body.dataset.entries ?? 0) + 1);
            }
        });
    }, { initial, field });
    await expect(page.locator(chip)).toBeVisible();
}

async function settled(page: Page) {
    await expect(page.locator(input).first()).toBeVisible();
    await page.evaluate(() => new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))));
}

test('pointer opens on the named dialog, keyboard enters the value directly', async ({ page }) => {
    await mount(page);
    await page.locator(chip).click();
    await settled(page);
    await expect(page.getByRole('dialog', { name: 'Code' })).toBeFocused();
    await expect(page.locator('body')).toHaveAttribute('data-entries', '1');
    await page.keyboard.press('Escape');
    await expect(page.locator(chip)).toBeFocused();
    await page.keyboard.press('Enter');
    await settled(page);
    await expect(page.locator(input).first()).toBeFocused();
    await expect(page.locator('body')).toHaveAttribute('data-entries', '2');
});

test('one Enter applies once, preserving a text code and a safe next action', async ({ page }) => {
    await mount(page);
    await page.locator(chip).press('Enter');
    await settled(page);
    const editor = page.locator(input).first();
    await editor.fill('0042');
    await editor.evaluate(el => el.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', isComposing: true, bubbles: true })));
    await expect(editor).toBeVisible();
    await editor.press('Enter');
    await expect(page.locator(chip)).toBeFocused();
    await expect(page.locator('pdx-filter-builder')).toHaveJSProperty('value', [{ ...condition, value: '0042' }]);
    await page.keyboard.press('Enter');
    await settled(page);
    await expect(editor).toHaveValue('0042');
    await page.keyboard.press('Escape');
    await page.keyboard.press('Tab');
    await expect(page.locator('.pdx-fb-chip-remove')).toBeFocused();
});

test('a saved OR with an empty-value operator survives Apply until explicitly removed', async ({ page }) => {
    const filters = [{ logic: 'or', filters: [condition, { field: 'code', operator: 'isnull', value: null }] }];
    await mount(page, filters);
    const apply = page.getByRole('button', { name: 'Apply', exact: true });
    await page.locator(chip).click();
    await settled(page);
    await expect(page.locator(dialog + ' .pdx-dg-fp-condition').nth(1)).toBeVisible();
    await apply.click();
    await expect(page.locator('pdx-filter-builder')).toHaveJSProperty('value', filters);
    await page.locator(chip).click();
    await settled(page);
    await page.locator(dialog + ' .pdx-dg-fp-add-cond:visible').click();
    await apply.click();
    await expect(page.locator('pdx-filter-builder')).toHaveJSProperty('value', [condition]);
});

test.describe('grid filter on touch', () => {
    test.use({ hasTouch: true, viewport: { width: 390, height: 800 } });
    test('a tap does not enter the input and cancelling an edit preserves the applied code', async ({ page }) => {
        await openPage(page, '/gotchas.html?case=filter-editor-grid');
        const grid = `<pdx-data-grid show-toolbar filterable columns='[{"field":"code","header":"Code","type":"text"},{"field":"city","header":"City"}]' data='[{"id":1,"code":"00123","city":"Rome"},{"id":2,"code":"123","city":"Rome"}]'></pdx-data-grid>`;
        await loadMarkup(page, grid);
        await page.evaluate(html => document.body.insertAdjacentHTML('beforeend', html), grid);
        const funnels = page.locator('.pdx-dg-filter-icon');
        await funnels.first().tap();
        await settled(page);
        await expect(page.locator(dialog)).toBeFocused();
        const editor = page.locator(input).first();
        await editor.fill('00123');
        await editor.press('Enter');
        const cells = page.locator('[role="gridcell"][data-field="code"]');
        await expect(cells).toHaveText(['00123']);
        await funnels.first().tap();
        await settled(page);
        await editor.fill('123');
        await page.keyboard.press('Escape');
        await funnels.nth(1).tap();
        await settled(page);
        await editor.fill('Rome');
        await editor.press('Enter');
        await expect(cells).toHaveText(['00123']);
        await funnels.first().tap();
        await settled(page);
        await expect(editor).toHaveValue('00123');
    });
});

test('boolean filters offer all, yes and no and keep false as a boolean', async ({ page }) => {
    await mount(page);
    const builder = page.locator('pdx-filter-builder');
    const filter = { field: 'paid', operator: 'eq', value: true };
    await builder.evaluate((el, filter) => {
        Object.assign(el, { fields: [{ field: 'paid', label: 'Paid', type: 'boolean' }], value: [filter] });
    }, filter);
    await page.locator(chip).filter({ hasText: 'Paid' }).click();
    const panel = page.getByRole('dialog', { name: 'Paid' });
    await expect(panel.getByRole('radio', { name: 'Yes' })).toBeChecked();
    await panel.getByRole('radio', { name: 'No' }).check();
    await panel.getByRole('button', { name: 'Apply' }).click();
    await expect(builder).toHaveJSProperty('value', [{ ...filter, value: false }]);
    await expect(page.locator(chip)).toContainText('No');
    await page.locator(chip).press('Enter');
    await expect(panel.getByRole('radio', { name: 'No' })).toBeChecked();
    await panel.getByRole('radio', { name: 'All' }).check();
    await panel.getByRole('button', { name: 'Apply' }).click();
    await expect(builder).toHaveJSProperty('value', []);
});

test('a value-free operator keeps its indicator and a cancelled draft does not mark a column', async ({ page }) => {
    await openPage(page, '/gotchas.html?case=filter-editor-date');
    const grid = `<pdx-data-grid show-toolbar filterable columns='[{"field":"day","type":"date","header":"Day","filterOperators":["today","eq"]}]' data='[{"id":1,"day":"2025-01-01"}]'></pdx-data-grid>`;
    await loadMarkup(page, grid);
    await page.evaluate(html => document.body.insertAdjacentHTML('beforeend', html), grid);
    const funnel = page.locator('.pdx-dg-filter-icon').first();
    await funnel.press('Enter');
    const panel = page.getByRole('dialog', { name: 'Day' });
    await expect(panel).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(funnel).not.toHaveClass(/active/);
    await funnel.press('Enter');
    await panel.getByRole('button', { name: 'Apply' }).click();
    await expect(funnel).toHaveClass(/active/);
    await expect(page.locator('.pdx-dg-toolbar-chip').first()).toHaveText('Day Today');
});

test('a saved set uses distinct values on demand and preserves null, codes and typed keys', async ({ page }) => {
    await mount(page);
    const builder = page.locator('pdx-filter-builder');
    const filter = { field: 'status', operator: 'notin', value: [null, '00123'] };
    await builder.evaluate((el, filter) => {
        Object.assign(el, {
            fields: [{ field: 'status', filterSet: true, options: [{ value: '00123', label: 'New' }] }],
            source: {
                distinctValues: async (name: string) => {
                    el.setAttribute('data-read', name);
                    return [null, '00123', 0, 'A|B', '__pdx_blank__'];
                },
                setFilter: (args: unknown) => el.setAttribute('data-query', JSON.stringify(args)),
            },
            value: [filter],
        });
    }, filter);
    await expect(page.locator(chip)).toContainText('(Blanks), New');
    await expect(builder).not.toHaveAttribute('data-read');
    await page.locator(chip).press('Enter');
    const panel = page.getByRole('dialog', { name: 'Status' });
    await expect(builder).toHaveAttribute('data-read', 'status');
    await expect(panel.getByLabel('(Blanks)')).toBeChecked();
    await expect(panel.getByLabel('New')).toBeChecked();
    for (const name of ['0', 'A|B', '__pdx_blank__']) await panel.getByLabel(name, { exact: true }).check();
    await panel.getByRole('button', { name: 'Apply' }).click();
    const result = [{ ...filter, value: [...filter.value, 0, 'A|B', '__pdx_blank__'] }];
    await expect(builder).toHaveJSProperty('value', result);
    await expect(builder).toHaveAttribute('data-query', JSON.stringify(result));
    await page.locator(chip).press('Enter');
    await expect(panel.getByLabel('A|B')).toBeChecked();
    await page.keyboard.press('Escape');
});

test('both filter editors use the currency of the grid cell, including after a schema update', async ({ page }) => {
    await mount(page);
    const builder = page.locator('pdx-filter-builder');
    await builder.evaluate(el => Object.assign(el, {
        fields: [{ field: 'amount', type: 'currency', currency: 'EUR', filterOperators: ['gt'] }],
        value: [{ field: 'amount', operator: 'gt', value: 120 }],
    }));
    await expect(page.locator(chip)).toContainText('€');
    await builder.evaluate(el => {
        Object.assign(el, { fields: [{ field: 'amount', type: 'currency', currency: 'GBP', label: 'Cost' }] });
    });
    await expect(page.locator(chip)).toContainText('Cost');
    await expect(page.locator(chip)).toContainText('£');
    const grid = `<pdx-data-grid show-toolbar filterable columns='[{"field":"amount","header":"Cost","type":"currency","currency":"GBP","filterSet":true}]' data='[{"id":1,"amount":120},{"id":2,"amount":null}]'></pdx-data-grid>`;
    await loadMarkup(page, grid);
    await page.evaluate(html => document.body.insertAdjacentHTML('beforeend', html), grid);
    await page.locator('.pdx-dg-filter-icon').first().press('Enter');
    const panel = page.getByRole('dialog', { name: 'Cost' });
    await panel.getByLabel(/£/).check();
    await panel.getByLabel('(Blanks)').check();
    await panel.getByRole('button', { name: 'Apply' }).click();
    await expect(page.locator('.pdx-dg-toolbar-chip').first()).toContainText(/£.*\(Blanks\)/);
});

test('a rejected distinct read closes the picker and a cancelled retry never reopens it', async ({ page }) => {
    await mount(page);
    const builder = page.locator('pdx-filter-builder');
    await builder.evaluate(el => {
        let first = true;
        el.addEventListener('pdx-load-error', () => el.setAttribute('data-error', 'true'));
        Object.assign(el, {
            fields: [{ field: 'city', filterSet: true }], value: [],
            source: { distinctValues: async () => {
                if (first) { first = false; throw new Error('offline'); }
                return new Promise(resolve => el.addEventListener('finish', () => resolve(['Paris']), { once: true }));
            } },
        });
    });
    const add = builder.locator('[data-part="add"]');
    await add.click();
    await page.getByRole('button', { name: 'City' }).click();
    await expect(builder).toHaveAttribute('data-error', 'true');
    await expect(add).toHaveAttribute('aria-expanded', 'false');
    await add.click();
    await page.getByRole('button', { name: 'City' }).click();
    await page.mouse.click(2, 2);
    await builder.dispatchEvent('finish');
    await expect(add).toHaveAttribute('aria-expanded', 'false');
    await expect(page.getByRole('dialog')).toHaveCount(0);
});

test('a remote single choice honours the field override without loading all distinct values', async ({ page }) => {
    await mount(page);
    const builder = page.locator('pdx-filter-builder');
    await builder.evaluate(el => {
        Object.assign(el, {
            fields: [
                { field: 'code', label: 'Code', type: 'text', operators: ['eq'] },
                {
                    field: 'city', type: 'enum', multiple: false, filterSet: true, filterOperators: ['notin'],
                    optionsSource: async () => [{ label: 'Paris', value: 0 }, { label: 'Rome', value: '01' }],
                },
            ],
            value: [],
            source: { distinctValues: async () => { el.setAttribute('data-read', 'all'); return []; } },
        });
    });
    await builder.locator('[data-part="add"]').click();
    await page.getByRole('button', { name: 'City' }).click();
    const panel = page.getByRole('dialog', { name: 'City' });
    await panel.getByRole('radio', { name: 'Paris' }).check();
    await panel.getByRole('radio', { name: 'Rome' }).check();
    await expect(panel.getByRole('radio', { name: 'Paris' })).not.toBeChecked();
    await panel.getByRole('button', { name: 'Apply' }).click();
    await expect(builder).not.toHaveAttribute('data-read');
    await expect(builder).toHaveJSProperty('value', [{ field: 'city', operator: 'notin', value: ['01'] }]);
    await expect(page.locator(chip)).toContainText('Rome');
});

test('applying an empty checklist removes its chip and restores focus', async ({ page }) => {
    await mount(page);
    const builder = page.locator('pdx-filter-builder');
    await builder.evaluate(el => {
        Object.assign(el, {
            fields: [{ field: 'city', type: 'enum', searchable: true, options: [{ label: 'Rome', value: 7 }] }],
            value: [{ field: 'city', operator: 'in', value: [7] }],
        });
    });
    await page.locator(chip).press('Enter');
    const panel = page.getByRole('dialog', { name: 'City' });
    await expect(panel.getByRole('textbox')).toBeVisible();
    await panel.getByLabel('Rome').uncheck();
    await panel.getByRole('button', { name: 'Apply' }).click();
    await expect(builder).toHaveJSProperty('value', []);
    await expect(page.locator(chip)).toHaveCount(0);
    await expect(builder.locator('[data-part="add"]')).toBeFocused();
});

test('advanced conditions mount on demand, explain the draft and restore focus on removal', async ({ page }) => {
    await mount(page);
    await page.locator(chip).press('Enter');
    await settled(page);
    const panel = page.getByRole('dialog', { name: 'Code' });
    const conditions = panel.locator('.pdx-dg-fp-condition');
    await expect(conditions).toHaveCount(1);
    const add = panel.locator('.pdx-dg-fp-add-cond').first();
    await add.press('Enter');
    await expect(conditions).toHaveCount(2);
    const logic = panel.locator('.pdx-dg-fp-logic-btn');
    await expect(logic.first()).toBeFocused();
    await logic.last().press('Enter');
    await expect(logic.last()).toHaveAttribute('aria-pressed', 'true');
    await conditions.last().locator('pdx-input input').first().fill('Rome');
    await expect(panel.locator('output')).toContainText(/00123.*OR.*Rome/);
    await expect(page.locator(chip)).not.toContainText('Rome');
    await panel.locator('.pdx-dg-fp-add-cond').last().press('Enter');
    await expect(add).toBeFocused();
    await expect(conditions).toHaveCount(1);
    await add.press('Enter');
    await expect(conditions.last().locator('pdx-input input').first()).toHaveValue('');
    await page.keyboard.press('Escape');
    await expect(page.locator(chip)).toBeFocused();
});

test('open-ended ranges survive a narrow RTL edit without horizontal overflow', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 640 });
    await mount(page);
    const builder = page.locator('pdx-filter-builder');
    const range = { field: 'cost', operator: 'between', value: [null, 100] };
    await builder.evaluate((el, range) => {
        Object.assign(el, {
            dir: 'rtl',
            fields: [{ field: 'cost', label: 'Outstanding amount for the current reporting period', type: 'currency', currency: 'EUR' }],
            value: [range],
        });
    }, range);
    await expect(page.locator(chip)).toContainText('€');
    expect(await builder.evaluate(el => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
    await page.locator(chip).click();
    const panel = page.getByRole('dialog');
    await expect(panel).toHaveAttribute('dir', 'rtl');
    await expect(panel.locator('pdx-number-input input').last()).toHaveValue(/100/);
    const operator = await panel.locator('pdx-select').first().boundingBox();
    const from = await panel.locator('pdx-number-input').first().boundingBox();
    expect(from!.y).toBeGreaterThanOrEqual(operator!.y + operator!.height);
    expect(await panel.evaluate(el => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
    await panel.getByRole('button', { name: 'Apply' }).click();
    await expect(builder).toHaveJSProperty('value', [range]);
});

test('English conditions inside an RTL dialog keep their closing quote after the code', async ({ page }) => {
    await mount(page, [{ logic: 'or', filters: [condition, { ...condition, value: '00125' }] }]);
    await page.locator('pdx-filter-builder').evaluate(el => el.setAttribute('dir', 'rtl'));
    await page.locator(chip).press('Enter');
    const panel = page.getByRole('dialog', { name: 'Code' });
    await expect(panel).toHaveAttribute('dir', 'rtl');
    for (const label of [page.locator(chip), panel.locator('output')]) {
        await expect(label).toContainText('00125"');
        const gap = await label.evaluate(el => {
            const text = el.firstChild!;
            const left = (index: number) => {
                const range = document.createRange();
                range.setStart(text, index);
                range.setEnd(text, index + 1);
                return range.getBoundingClientRect().left;
            };
            const last = text.textContent!.length - 1;
            return left(last) - left(last - 1);
        });
        expect(gap).toBeGreaterThan(0);
    }
});
