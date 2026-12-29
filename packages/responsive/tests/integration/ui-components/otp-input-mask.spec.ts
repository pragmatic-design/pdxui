// `<pdx-otp-input mask>` is the masked PIN entry that `<pdx-pin-input>` was (#286, decision 48): with
// `mask` and no `label` its group is named «PIN», and with no `autocomplete` its cells are `off`. A
// `label` or an `autocomplete` set wins, and without `mask` nothing changes. Measured in a browser: the
// group's accessible name and what the form submits are not happy-dom's to tell.
import { test, expect, type Page } from './contracts/fixture';
import { openPage, loadMarkup } from './contracts/measure';

/** Put `html` in a fresh <form id="f"> and wait for its cells to build. */
async function form(page: Page, html: string): Promise<void> {
    await loadMarkup(page, html);
    await page.evaluate((markup) => {
        document.getElementById('f')?.remove();
        const f = document.createElement('form');
        f.id = 'f';
        f.innerHTML = markup;
        document.body.appendChild(f);
    }, html);
    await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
}

/** Each cell's type and autocomplete. */
async function cells(page: Page): Promise<{ type: string; autocomplete: string | null }[]> {
    return page.locator('#f pdx-otp-input input').evaluateAll((inputs) =>
        inputs.map((i) => ({ type: (i as HTMLInputElement).type, autocomplete: i.getAttribute('autocomplete') })));
}

test.beforeEach(async ({ page }) => { await openPage(page, '/gotchas.html?case=otp-input-mask'); });

test('with mask and no label, a group named «PIN» of password cells with autocomplete off', async ({ page }) => {
    await form(page, '<pdx-otp-input mask length="4"></pdx-otp-input>');
    await expect(page.getByRole('group', { name: 'PIN', exact: true })).toBeVisible();
    expect(await cells(page)).toEqual(Array(4).fill({ type: 'password', autocomplete: 'off' }));
});

test('with mask, a label and an autocomplete set win', async ({ page }) => {
    await form(page, '<pdx-otp-input mask length="4" label="Card PIN" autocomplete="one-time-code"></pdx-otp-input>');
    await expect(page.getByRole('group', { name: 'Card PIN', exact: true })).toBeVisible();
    expect(await cells(page)).toEqual(Array(4).fill({ type: 'password', autocomplete: 'one-time-code' }));
});

test('without mask, the code defaults stay: «Verification code» and one-time-code', async ({ page }) => {
    await form(page, '<pdx-otp-input length="4"></pdx-otp-input>');
    await expect(page.getByRole('group', { name: 'Verification code', exact: true })).toBeVisible();
    expect(await cells(page)).toEqual(Array(4).fill({ type: 'text', autocomplete: 'one-time-code' }));
});

test('in a form, the typed PIN is the entry under its name, once', async ({ page }) => {
    await form(page, '<pdx-otp-input mask length="4" name="pin"></pdx-otp-input>');
    await page.locator('#f pdx-otp-input input').first().click();
    await page.keyboard.type('4821');
    const entries = await page.evaluate(() => new FormData(document.getElementById('f') as HTMLFormElement).getAll('pin').map(String));
    expect(entries).toEqual(['4821']);
});

test('a single full-code edit fills every cell once and still allows keyboard replacement', async ({ page }) => {
    await form(page, '<pdx-otp-input name="otp" length="6"></pdx-otp-input>');
    const inputs = page.locator('#f pdx-otp-input input');
    await page.locator('#f pdx-otp-input').evaluate(el => {
        el.addEventListener('pdx-complete', e => {
            el.setAttribute('data-completed', (el.getAttribute('data-completed') ?? '') + (e as CustomEvent).detail.value);
        });
    });
    await inputs.first().fill('123456');
    await expect(page.locator('#f pdx-otp-input')).toHaveAttribute('data-completed', '123456');
    await expect(inputs.last()).toBeFocused();
    await inputs.last().press('ArrowLeft');
    await expect(inputs.nth(4)).toBeFocused();
    await page.keyboard.type('8');
    await expect(inputs.nth(4)).toHaveValue('8');
    await expect(inputs.last()).toBeFocused();
    await inputs.first().evaluate(input => {
        const data = new DataTransfer();
        data.setData('text/plain', '789-012');
        input.dispatchEvent(new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true }));
    });
    expect(await inputs.evaluateAll(nodes => nodes.map(n => (n as HTMLInputElement).value).join(''))).toBe('789012');
    expect(await page.locator('#f').evaluate(f => new FormData(f as HTMLFormElement).get('otp'))).toBe('789012');
});

test('OTP arrows follow the physical direction of the cells in RTL', async ({ page }) => {
    await form(page, '<pdx-otp-input dir="rtl" length="4"></pdx-otp-input>');
    const inputs = page.locator('#f pdx-otp-input input');
    await inputs.first().press('ArrowLeft');
    await expect(inputs.nth(1)).toBeFocused({ timeout: 1500 });
    await inputs.nth(1).press('ArrowRight');
    await expect(inputs.first()).toBeFocused();
});

test('shape tokens leave the native switch travel and OTP cell dimensions intact', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce', forcedColors: 'active' });
    await form(page, '<pdx-otp-input length="4" style="--pdx-otp-radius:50%"></pdx-otp-input>' +
        '<pdx-switch label="News" style="--pdx-switch-radius:3px"></pdx-switch>');
    const cell = page.locator('#f pdx-otp-input input').first();
    const toggle = page.locator('#f [role="switch"]');
    expect(await cell.evaluate(el => el.clientHeight === el.clientWidth)).toBe(true);
    expect(await cell.evaluate(el => getComputedStyle(el).borderRadius)).toBe('50%');
    expect(await toggle.evaluate(el => getComputedStyle(el).borderRadius)).toBe('3px');
    expect(await toggle.evaluate(el => getComputedStyle(el, '::before').borderRadius)).toBe('3px');
    const position = () => toggle.evaluate(el => new DOMMatrix(getComputedStyle(el, '::before').transform).m41);
    const off = await position();
    await toggle.press('Space');
    await expect(toggle).toBeChecked();
    await expect.poll(position).toBeGreaterThan(off);
});
