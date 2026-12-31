import { test, expect, hydrated } from './fixture';

test('button reference activates the native control and respects the form and disabled states', async ({ page }) => {
    await page.goto('/components/pdx-button');
    await hydrated(page);
    const form = page.locator('#button-ref-test');
    await page.evaluate(() => {
        const form = document.createElement('form');
        form.id = 'button-ref-test';
        form.innerHTML = '<pdx-button type="submit">Save</pdx-button>';
        const events: string[] = [];
        for (const name of ['click', 'submit', 'reset']) {
            form.addEventListener(name, e => {
                if (name !== 'click') e.preventDefault();
                events.push(name + ':' + (e.target as HTMLElement).localName);
                form.dataset.events = events.join(',');
            });
        }
        document.body.appendChild(form);
    });
    const control = form.locator('pdx-button');
    const native = control.getByRole('button');
    await expect(native).toHaveAttribute('type', 'submit');
    await control.evaluate(el => (el as HTMLElement).click());
    await expect(form).toHaveAttribute('data-events', 'click:button,submit:form');
    await control.evaluate(el => (el as HTMLElement).focus({ preventScroll: true }));
    await expect(native).toBeFocused();
    await control.evaluate(el => (el as HTMLElement).blur());
    await expect(native).not.toBeFocused();
    await control.evaluate(el => el.setAttribute('type', 'reset'));
    await expect(native).toHaveAttribute('type', 'reset');
    await control.evaluate(el => (el as HTMLElement).click());
    const all = 'click:button,submit:form,click:button,reset:form';
    await expect(form).toHaveAttribute('data-events', all);
    for (const flag of ['disabled', 'loading']) {
        await control.evaluate((el, name) => el.setAttribute(name, ''), flag);
        await expect(native).toBeDisabled();
        await control.evaluate(el => (el as HTMLElement).click());
        await expect(form).toHaveAttribute('data-events', all);
        await control.evaluate((el, name) => el.removeAttribute(name), flag);
        await expect(native).toBeEnabled();
    }
});

for (const tag of ['checkbox', 'radio', 'switch', 'toggle']) {
    test(tag + ' ref delegates focus and activation even after reconnect', async ({ page }) => {
        await page.goto('/components/pdx-' + tag);
        await hydrated(page);
        const host = page.locator('#choice-ref-test');
        await page.evaluate(tag => {
            const control = document.createElement('pdx-' + tag);
            control.id = 'choice-ref-test';
            control.setAttribute('label', 'Test choice');
            control.textContent = 'Test choice';
            document.body.appendChild(control);
        }, tag);
        const native = host.locator(tag === 'toggle' ? 'button' : 'input');
        await expect(native).toBeVisible();
        await host.evaluate(el => { el.remove(); document.body.appendChild(el); });
        await expect(native).toBeVisible();
        await host.evaluate(el => (el as HTMLElement).focus({ preventScroll: true }));
        await expect(native).toBeFocused();
        await host.evaluate(el => (el as HTMLElement).blur());
        await expect(native).not.toBeFocused();
        await host.evaluate(el => (el as HTMLElement).click());
        if (tag === 'toggle') await expect(native).toHaveAttribute('aria-pressed', 'true');
        else await expect(native).toBeChecked();
    });
}

test('button API teaches DOM activation, event binding and the PDX action error separately', async ({ page }) => {
    await page.goto('/components/pdx-button');
    await hydrated(page);
    await page.locator('#view-api').click();
    const api = page.locator('#api');
    await expect(api.locator('pre').first()).toContainText('control?.click()');
    await expect(api).toContainText('@click=');
    await expect(api.locator('pre').first()).toContainText('element.onclick = handleClick');
    await expect(api.getByRole('cell', { name: 'onclick', exact: true })).toBeVisible();
    const button = page.locator('pdx-button').filter({ has: page.locator('button:enabled') }).first();
    expect(await button.evaluate(host => {
        const element = host as HTMLElement;
        let calls = 0;
        const previous = element.onclick;
        try {
            element.onclick = event => { if (event.currentTarget === element) calls++; };
            element.click();
            return calls;
        } finally { element.onclick = previous; }
    })).toBe(1);
    await expect(api).toContainText("addEventListener('click'");
    await expect(api.getByRole('cell', { name: 'click', exact: true })).toBeVisible();
    await expect(api.getByRole('cell', { name: 'pdx-action-error', exact: true })).toBeVisible();
    await expect(api.getByRole('cell', { name: 'click()', exact: true })).toBeVisible();
});
