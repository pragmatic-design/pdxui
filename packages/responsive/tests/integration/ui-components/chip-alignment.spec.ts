import { test, expect } from './contracts/fixture';
import { openPage, loadMarkup } from './contracts/measure';

for (const size of ['sm', 'md', 'lg']) {
    test(`chip ${size}: a removable label stays in place and the avatar and button mirror`, async ({ page }) => {
        await openPage(page, '/gotchas.html?case=chip-alignment');
        const avatar = 'data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" width="16" height="16"/%3E';
        const chips = ['ltr', 'rtl'].map(dir => `
            <div dir="${dir}">
                <pdx-chip size="${size}" label="Design" avatar='${avatar}'></pdx-chip>
                <pdx-chip size="${size}" label="Design" avatar='${avatar}' removable></pdx-chip>
            </div>`).join('');
        await loadMarkup(page, chips);
        await page.evaluate(html => document.body.insertAdjacentHTML('afterbegin', '<div id="chips">' + html + '</div>'), chips);
        const roots = page.locator('#chips [data-part=root]');
        await expect(roots).toHaveCount(4);
        const metrics = await roots.evaluateAll(async nodes => {
            await document.fonts.ready;
            return nodes.map(root => {
                const rect = root.getBoundingClientRect();
                const icon = root.querySelector('img')!.getBoundingClientRect();
                const range = document.createRange();
                const body = root.querySelector('[data-part=body]')!;
                const text = [...body.childNodes].find(n => n.nodeType === Node.TEXT_NODE && n.textContent?.includes('Design'))!;
                range.selectNodeContents(text);
                const offset = (box: DOMRect) => box.y + box.height / 2 - (rect.y + rect.height / 2);
                const remove = root.querySelector('button')?.getBoundingClientRect();
                const rtl = getComputedStyle(root).direction === 'rtl';
                return {
                    end: remove && (rtl ? remove.left - rect.left : rect.right - remove.right),
                    inset: rtl ? rect.right - icon.right : icon.left - rect.left,
                    icon: offset(icon),
                    text: offset(range.getBoundingClientRect()),
                    remove: offset(remove ?? rect),
                };
            });
        });
        expect(metrics[3].end).toBeCloseTo(metrics[1].end!, 1);
        for (const m of metrics) {
            expect(Math.abs(m.icon)).toBeLessThan(0.1);
            expect(Math.abs(m.remove)).toBeLessThan(0.1);
            expect(m.text).toBeCloseTo(metrics[0].text, 1);
            expect(m.inset).toBeCloseTo(metrics[0].inset, 1);
        }
    });
}
