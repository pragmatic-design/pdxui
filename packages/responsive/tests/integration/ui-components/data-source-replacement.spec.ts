import { test, expect } from './contracts/fixture';
import { openPage, loadMarkup } from './contracts/measure';

test('mounted controls follow replacement, removal and a move between providers', async ({ page }) => {
    await openPage(page, '/gotchas.html?case=data-source-replacement');
    const markup = `<pdx-data-source id="outer">
        <pdx-data-source id="inner"><pdx-select id="first"></pdx-select><pdx-select id="second"></pdx-select></pdx-data-source>
    </pdx-data-source><pdx-data-source id="other"></pdx-data-source>`;
    await loadMarkup(page, markup);
    await page.evaluate(html => document.body.insertAdjacentHTML('afterbegin', html), markup);
    const setData = (id: string, label: string | null) => page.locator(id).evaluate((el, text) => {
        Object.assign(el, { data: text === null ? null : [{ id: 1, value: 1, label: text }] });
    }, label);
    const check = async (id: string, label: string) => {
        await page.locator(id + ' [data-part="root"]').first().click();
        const options = page.locator('[role="option"]:visible');
        await expect(options).toHaveText([label]);
        await page.keyboard.press('Escape');
        await expect(options).toHaveCount(0);
    };
    await setData('#outer', 'Parent');
    await check('#first', 'Parent');
    await setData('#inner', 'Initial');
    await check('#second', 'Initial');
    await setData('#inner', 'Revised');
    await check('#first', 'Revised');
    await check('#second', 'Revised');
    await setData('#inner', null);
    await check('#first', 'Parent');
    await setData('#other', 'Other');
    await page.locator('#second').evaluate(el => document.querySelector('#other')!.append(el));
    await setData('#outer', 'Updated');
    await check('#first', 'Updated');
    await check('#second', 'Other');
});
