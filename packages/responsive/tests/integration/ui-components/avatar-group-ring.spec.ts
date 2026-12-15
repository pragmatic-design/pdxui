// Avatars that overlap in pdx-avatar-group are kept apart by a ring (#1921).
//
// The circles overlapped with nothing between them, so one person's initials ran into the next one's.
// A ring existed only as an opt-in class. Every avatar of a group, and its "+N", now carries a ring of
// at least 2px in the colour of the surface it sits on: `--pdx-avatar-group-ring`, which defaults to
// `--pdx-color-surface`. The colour is compared through a probe painted with the same token beside the
// group, so it holds whatever colour the theme gives the surface.
import { test, expect } from './contracts/fixture';
import { goToScenario } from './contracts/measure';
import { settle } from './contracts/assertions';
import { scenarioPage } from './contracts/generated/manifests';
import { THEMES } from '../../manifests/_themes';

const GROUP = 'pdx-avatar-group[data-test="ag"]';

for (const theme of THEMES) {
    for (const scheme of ['light', 'dark'] as const) {
        test(`${theme} ${scheme}: every overlapped avatar and the "+N" have a 2px ring in the surface colour`, async ({ page }) => {
            await goToScenario(page, 'avatar-group-stack', theme, { page: scenarioPage['avatar-group-stack'], scheme });
            await page.locator(`${GROUP} .pdx-avatar-group-overflow`).first().waitFor();
            await settle(page);
            const rings = await page.locator(GROUP).first().evaluate((group) => {
                const ctx = document.createElement('canvas').getContext('2d')!;
                const rgba = (c: string): string => {
                    ctx.clearRect(0, 0, 1, 1);
                    ctx.fillStyle = '#000';
                    ctx.fillStyle = c;
                    ctx.fillRect(0, 0, 1, 1);
                    return [...ctx.getImageData(0, 0, 1, 1).data].join(',');
                };
                // The surface colour as the group resolves it.
                const probe = document.createElement('span');
                probe.style.background = 'var(--pdx-color-surface)';
                group.appendChild(probe);
                const surface = rgba(getComputedStyle(probe).backgroundColor);
                probe.remove();
                const targets = [
                    ...group.querySelectorAll<HTMLElement>('.pdx-avatar-group-item > [data-part="root"]'),
                    ...group.querySelectorAll<HTMLElement>('.pdx-avatar-group-overflow'),
                ];
                return targets.map((el, i) => {
                    const shadow = getComputedStyle(el).boxShadow;
                    // Match: "<colour> 0px 0px 0px <spread>px". Groups: [1]=colour [2]=spread.
                    const m = /^(.*\S)\s+0px 0px 0px ([\d.]+)px$/.exec(shadow);
                    return { i, shadow, spread: m ? parseFloat(m[2]) : 0, same: m ? rgba(m[1]) === surface : false };
                });
            });
            expect(rings.length, 'the group shows avatars and a "+N"').toBeGreaterThanOrEqual(2);
            const bad = rings.filter((r) => r.spread < 2 || !r.same);
            expect(bad, 'a ring missing, thinner than 2px or not the surface colour').toEqual([]);
        });
    }
}
