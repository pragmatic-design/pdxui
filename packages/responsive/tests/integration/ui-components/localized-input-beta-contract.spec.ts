// pdx-localized-input (#1024), measured in a browser. One text in several cultures, `{ [culture]:
// string }`. The cultures are a tablist, each tab named in its own language with a missing marker in its
// accessible name, the current culture first. There is one field per culture, with its `lang` and
// `dir`, named "label (language)". `required` asks every culture or the default one, through the form
// model's `missing` (#1039). The form submits the JSON.
import AxeBuilder from '@axe-core/playwright';
import { test, expect, type Page } from './contracts/fixture';
import { openPage, loadMarkup } from './contracts/measure';

/** Put `html` in a fresh <div id="f"> and wait for its components to render. */
async function mount(page: Page, html: string): Promise<void> {
    await loadMarkup(page, html);
    await page.evaluate((markup) => {
        document.getElementById('f')?.remove();
        const f = document.createElement('div');
        f.id = 'f';
        f.innerHTML = markup;
        document.body.appendChild(f);
    }, html);
    await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
}

// The mounted field (inside a <form> in some tests), not the one an `expandable` field renders inside
// its dialog (#1091).
const FIELD = '#f pdx-localized-input:not(pdx-dialog pdx-localized-input)';
const value = (page: Page) => page.locator(FIELD).evaluate((h) => (h as unknown as { value: unknown }).value);
const validity = (page: Page) => page.locator(FIELD).evaluate((h) => (h as unknown as { validity: ValidityState }).validity.valueMissing);

test.beforeEach(async ({ page }) => { await openPage(page, '/gotchas.html?case=localized-input-beta-contract'); });

test('the cultures are tabs named in their own language, the current one first, each a field with its lang', async ({ page }) => {
    await mount(page, `<pdx-localized-input label="Title" cultures='["it","en","fr"]'></pdx-localized-input>`);
    const tabs = page.locator('#f [role="tab"]');
    await expect(tabs).toHaveCount(3);
    // The page's locale is English: English first, the others in their order.
    expect(await tabs.evaluateAll((t) => t.map((x) => x.getAttribute('lang')))).toEqual(['en', 'it', 'fr']);
    await expect(tabs.first()).toHaveAttribute('aria-selected', 'true');
    await expect(page.getByRole('tab', { name: /^italiano/ })).toBeVisible();
    const field = page.getByRole('textbox', { name: 'Title (English)' });
    await expect(field).toBeVisible();
    await expect(field).toHaveAttribute('lang', 'en');
});

test('typing writes one culture of the value, and clearing it takes the culture off', async ({ page }) => {
    await mount(page, `<pdx-localized-input label="Title" cultures='["en","it"]'></pdx-localized-input>`);
    await page.getByRole('textbox', { name: 'Title (English)' }).fill('Hello');
    await expect.poll(() => value(page)).toEqual({ en: 'Hello' });
    await page.getByRole('tab', { name: /^italiano/ }).click();
    await page.getByRole('textbox', { name: 'Title (italiano)' }).fill('Ciao');
    await expect.poll(() => value(page)).toEqual({ en: 'Hello', it: 'Ciao' });
    await page.getByRole('textbox', { name: 'Title (italiano)' }).fill('');
    await expect.poll(() => value(page)).toEqual({ en: 'Hello' });
});

test('a culture with no text says so in its tab name, and stops saying so once filled', async ({ page }) => {
    await mount(page, `<pdx-localized-input label="Title" cultures='["en","it"]'></pdx-localized-input>`);
    await expect(page.getByRole('tab', { name: 'italiano, missing' })).toBeVisible();
    await page.getByRole('tab', { name: /^italiano/ }).click();
    await page.getByRole('textbox', { name: 'Title (italiano)' }).fill('Ciao');
    await expect(page.getByRole('tab', { name: 'italiano' })).toBeVisible();
    expect(await page.locator('#f pdx-localized-input').evaluate((h) => h.matches(':state(incomplete)'))).toBe(true);
});

test('required asks every culture; required-scope="default" asks the default one', async ({ page }) => {
    await mount(page, `<form><pdx-localized-input name="t" label="Title" required cultures='["en","it"]'></pdx-localized-input></form>`);
    await expect.poll(() => validity(page)).toBe(true);
    await page.getByRole('textbox', { name: 'Title (English)' }).fill('Hello');
    await expect.poll(() => validity(page), 'one of two cultures').toBe(true);
    await page.getByRole('tab', { name: /^italiano/ }).click();
    await page.getByRole('textbox', { name: 'Title (italiano)' }).fill('Ciao');
    await expect.poll(() => validity(page)).toBe(false);

    await mount(page, `<form><pdx-localized-input name="t" label="Title" required required-scope="default" default-culture="en" cultures='["en","it"]'></pdx-localized-input></form>`);
    await expect.poll(() => validity(page)).toBe(true);
    await page.getByRole('textbox', { name: 'Title (English)' }).fill('Hello');
    await expect.poll(() => validity(page), 'the default culture is enough').toBe(false);
});

test('the form submits the JSON under its name, and a reset puts the mounted value back', async ({ page }) => {
    await mount(page, `<form><pdx-localized-input name="t" label="Title" cultures='["en","it"]' value='{"en":"Hi"}'></pdx-localized-input></form>`);
    const submitted = () => page.evaluate(() => new FormData(document.querySelector('#f form') as HTMLFormElement).get('t'));
    await expect.poll(submitted).toBe('{"en":"Hi"}');
    await page.getByRole('tab', { name: /^italiano/ }).click();
    await page.getByRole('textbox', { name: 'Title (italiano)' }).fill('Ciao');
    await expect.poll(submitted).toBe('{"en":"Hi","it":"Ciao"}');
    await page.evaluate(() => (document.querySelector('#f form') as HTMLFormElement).reset());
    await expect.poll(() => value(page)).toEqual({ en: 'Hi' });
    await page.getByRole('tab', { name: /^English/ }).click();
    await expect(page.getByRole('textbox', { name: 'Title (English)' })).toHaveValue('Hi');
    await page.getByRole('tab', { name: /^italiano/ }).click();
    await expect(page.getByRole('textbox', { name: 'Title (italiano)' }), 'the reset reached the field').toHaveValue('');
});

test('the arrows, Home and End move between the tabs, and the selection follows', async ({ page }) => {
    await mount(page, `<pdx-localized-input label="Title" cultures='["en","it","fr"]'></pdx-localized-input>`);
    await page.locator('#f [role="tab"]').first().focus();
    await page.keyboard.press('ArrowRight');
    await expect(page.getByRole('tab', { name: /^italiano/ })).toBeFocused();
    await expect(page.getByRole('tab', { name: /^italiano/ })).toHaveAttribute('aria-selected', 'true');
    await page.keyboard.press('End');
    await expect(page.getByRole('tab', { name: /^français/ })).toBeFocused();
    await page.keyboard.press('Home');
    await expect(page.getByRole('tab', { name: /^English/ })).toBeFocused();
    expect(await page.locator('#f [role="tab"][tabindex="0"]').count()).toBe(1);
});

test('a right-to-left culture is written right to left', async ({ page }) => {
    await mount(page, `<pdx-localized-input label="Title" layout="stacked" cultures='["en","ar"]'></pdx-localized-input>`);
    await expect(page.locator('#f [data-part="field"][lang="ar"]')).toHaveAttribute('dir', 'rtl');
    await expect(page.locator('#f [data-part="field"][lang="en"]')).toHaveAttribute('dir', 'ltr');
});

test('stacked: no tablist, every culture a labelled field', async ({ page }) => {
    await mount(page, `<pdx-localized-input label="Title" layout="stacked" multiline cultures='["en","it"]'></pdx-localized-input>`);
    await expect(page.locator('#f [role="tablist"]')).toHaveCount(0);
    await expect(page.getByRole('textbox', { name: 'Title (English)' })).toBeVisible();
    await expect(page.getByRole('textbox', { name: 'Title (italiano)' })).toBeVisible();
    expect(await page.locator('#f [data-part="field"]').first().evaluate((e) => e.tagName)).toBe('TEXTAREA');
});

test('an empty culture shows the default culture\'s text as its placeholder', async ({ page }) => {
    await mount(page, `<pdx-localized-input label="Title" default-culture="en" layout="stacked" cultures='["en","it"]' value='{"en":"Hello"}'></pdx-localized-input>`);
    await expect(page.getByRole('textbox', { name: 'Title (italiano)' })).toHaveAttribute('placeholder', 'Hello');
});

test('disabled: every field is disabled', async ({ page }) => {
    await mount(page, `<pdx-localized-input label="Title" disabled layout="stacked" cultures='["en","it"]'></pdx-localized-input>`);
    await expect(page.getByRole('textbox', { name: 'Title (English)' })).toBeDisabled();
    await expect(page.getByRole('textbox', { name: 'Title (italiano)' })).toBeDisabled();
});

test('rotated rail keeps flags upright, names readable and keyboard focus on the active language', async ({ page }) => {
    await mount(page, `<pdx-localized-input layout="rail" rotated flags multiline rows="12" label="Description"
        cultures='["en","it","ar","pt-BR","zh-Hant"]' regions='{"en":"GB","it":"IT"}' value='{"en":"Light"}'></pdx-localized-input>`);
    const list = page.getByRole('tablist');
    const tabs = list.getByRole('tab');
    await expect(tabs.first()).toHaveText('English');
    await expect(tabs.first()).toHaveAccessibleName('English');
    await expect(tabs.nth(1)).toHaveAccessibleName(/italiano.*missing/);
    await expect(tabs.nth(2).locator('pdx-flag')).toHaveCount(0);
    await expect(tabs.nth(3).locator('pdx-flag')).toHaveJSProperty('region', 'BR');
    const image = tabs.first().locator('img');
    await expect(image).toBeVisible();
    await expect(image).toHaveAttribute('aria-hidden', 'true');
    for (const dir of ['ltr', 'rtl']) {
        await list.evaluate((el, direction) => el.parentElement!.dir = direction, dir);
        const label = tabs.first().getByText('English', { exact: true });
        await expect(label).toHaveCSS('writing-mode', 'vertical-rl');
        const text = (await label.boundingBox())!;
        const flag = (await image.boundingBox())!;
        expect(text.height).toBeGreaterThan(text.width);
        expect(flag.width).toBeGreaterThan(flag.height);
        expect(flag.y + flag.height).toBeLessThanOrEqual(text.y);
        expect(await list.evaluate(el => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
    }
    await tabs.first().focus();
    await page.keyboard.press('ArrowDown');
    await expect(tabs.nth(1)).toBeFocused();
    await expect(tabs.nth(1)).toHaveAttribute('aria-selected', 'true');
    const result = await new AxeBuilder({ page }).include('#f').withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
    expect(result.violations.map(v => v.id)).toEqual([]);
});

test('the language rail scrolls to the focused culture without growing the editor', async ({ page }) => {
    await mount(page, `<pdx-localized-input layout="rail" multiline rows="4" label="Description"
        cultures='["en","it","fr","de","nl","en-US","en-GB","es","pt-BR","ar"]'></pdx-localized-input>`);
    const list = page.getByRole('tablist');
    const tabs = list.getByRole('tab');
    await expect(list).toHaveAttribute('aria-orientation', 'vertical');
    await tabs.first().focus();
    await page.keyboard.press('End');
    await expect(tabs.last()).toBeFocused();
    await expect(tabs.last()).toBeInViewport();
    await expect(page.getByRole('textbox')).toHaveAttribute('dir', 'rtl');
    const size = await list.evaluate(el => [el.clientHeight, el.scrollHeight, el.scrollTop, el.scrollWidth - el.clientWidth]);
    expect(size[0]).toBeLessThan(size[1]);
    expect(size[2]).toBeGreaterThan(0);
    expect(size[3]).toBeLessThanOrEqual(1);
    const result = await new AxeBuilder({ page }).include('#f').withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
    expect(result.violations.map(v => v.id)).toEqual([]);
});

test('axe finds nothing, in tabs and stacked', async ({ page }) => {
    const axe = async () => (await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
        .include('#f')
        .disableRules(['color-contrast'])
        .analyze()).violations.map((v) => `${v.id} (${v.nodes.length})`);
    await mount(page, `<pdx-localized-input label="Title" cultures='["en","it","ar"]' value='{"en":"Hi"}'></pdx-localized-input>`);
    expect(await axe()).toEqual([]);
    await mount(page, `<pdx-localized-input label="Title" layout="stacked" cultures='["en","it"]'></pdx-localized-input>`);
    expect(await axe()).toEqual([]);
});

// #1091: `expandable` opens every culture in a dialog. A modal keeps the focus while it is open and gives
// it back to the button that opened it; the dialog's fields are the same value.
test('expandable: the dialog traps the focus, edits the value live, and gives the focus back on Escape', async ({ page }) => {
    await mount(page, `<pdx-localized-input label="Title" expandable cultures='["en","it"]' value='{"en":"Hello"}'></pdx-localized-input>`);
    const opener = page.getByRole('button', { name: 'All languages' });
    await opener.click();
    const dialog = page.getByRole('dialog', { name: 'Title' });
    await expect(dialog).toBeVisible();
    const focusInDialog = () => page.evaluate(() => !!document.activeElement?.closest('[role="dialog"]'));
    await expect.poll(focusInDialog).toBe(true);
    // Tab cycles inside the dialog: past its last control it comes back to its first, never to the page.
    for (let i = 0; i < 6; i++) {
        await page.keyboard.press('Tab');
        expect(await focusInDialog(), `Tab ${i + 1} left the dialog`).toBe(true);
    }
    await dialog.getByRole('textbox', { name: 'Title (italiano)' }).fill('Ciao');
    await expect.poll(() => value(page)).toEqual({ en: 'Hello', it: 'Ciao' });
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await expect(opener).toBeFocused();
});

test('expandable: axe finds nothing on the field and on its open dialog', async ({ page }) => {
    const axe = async () => (await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
        .disableRules(['color-contrast'])
        .analyze()).violations.map((v) => `${v.id} (${v.nodes.length})`);
    await mount(page, `<pdx-localized-input label="Title" expandable flags cultures='["en-GB","it-IT"]' value='{"en-GB":"Hi"}'></pdx-localized-input>`);
    expect(await axe()).toEqual([]);
    await page.getByRole('button', { name: 'All languages' }).click();
    await expect(page.getByRole('dialog', { name: 'Title' })).toBeVisible();
    expect(await axe()).toEqual([]);
});

test('flag layout carries its region flags into the live dialog', async ({ page }) => {
    await mount(page, `<pdx-localized-input label="Title" layout="flag" expandable cultures='["en-GB","it-IT","ar"]'></pdx-localized-input>`);
    await page.getByRole('button', { name: 'All languages' }).click();
    const flags = page.getByRole('dialog').locator('.pdx-localized-row-label pdx-flag');
    await expect(flags).toHaveCount(2);
    await expect(flags.first()).toBeVisible();
    await expect(flags.last()).toBeVisible();
});
