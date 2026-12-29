import { test, expect } from './contracts/fixture';
import { openPage, loadMarkup } from './contracts/measure';

for (const theme of ['material', 'neutral']) {
    for (const dir of ['ltr', 'rtl']) {
        test(`${theme} ${dir} floating label stays named, clear of the value and keeps the field still`, async ({ page }) => {
            await page.setViewportSize({ width: 360, height: 640 });
            await page.emulateMedia({ reducedMotion: 'reduce' });
            await openPage(page, '/gotchas.html?case=form-field-floating&theme=' + theme);
            const html = `<pdx-form-field dir="${dir}" class="pdx-floating-label" label="City">
                <pdx-input placeholder=" "></pdx-input>
            </pdx-form-field>`;
            await loadMarkup(page, html);
            await page.evaluate(markup => document.body.insertAdjacentHTML('afterbegin', markup), html);
            const input = page.getByRole('textbox', { name: 'City' });
            const label = page.locator('.pdx-floating-label label');
            await expect(input).toBeVisible();
            await label.scrollIntoViewIfNeeded();
            const top = () => label.evaluate(el => el.getBoundingClientRect().top);
            // The input upgrades after its host and may still be applying the
            // theme's border widths. Start from the settled initial geometry.
            await input.evaluate(el => Promise.all(el.parentElement!.getAnimations({ subtree: true }).map(a => a.finished)));
            const before = await top();
            const box = await input.boundingBox();
            await label.click();
            await expect(input).toBeFocused();
            if (theme === 'material') expect(await top()).toBeLessThan(before - 4);
            else expect(await top()).toBe(before);
            await input.fill('Milano');
            await input.blur();
            await expect(input).toHaveAccessibleName('City');
            const bottom = await label.evaluate(el => el.getBoundingClientRect().bottom);
            const text = await input.evaluate(el => el.getBoundingClientRect().top + parseFloat(getComputedStyle(el).paddingTop));
            expect(bottom).toBeLessThanOrEqual(text + 1);
            expect(await input.boundingBox()).toEqual(box);
            await input.fill('');
            await input.blur();
            expect(await top()).toBe(before);
        });
    }
}
