import { test, expect } from '@playwright/test';

// Two surfaces a theme painted with no token to change them (#1996): the accent edge of a card, which
// the `pragmatic` family draws on every card, and the ground of `pdx-app-layout`. An app could only
// override them with a selector heavier than the theme's.
//
// `--pdx-card-accent-width` and `--pdx-card-accent-color` drive every accent edge: the
// `.pdx-card-accent` class and the edge `pragmatic` (top) and `pragmatic-gold` (left) put on a
// card. `--pdx-app-layout-bg` is the layout's ground. Unset, each paints what it painted before, and
// set on an element it reaches that element only, as a theme nested inside another theme expects.
// Measured in Chromium.

const HARNESS = '/demo/test-harness.html';

interface Edge { width: string; colour: string }

async function edge(page: import('@playwright/test').Page, theme: string, html: string, side: 'top' | 'left'): Promise<Edge> {
    return page.evaluate(([theme, html, side]) => {
        document.documentElement.setAttribute('pdx-theme', theme);
        document.documentElement.setAttribute('pdx-scheme', 'light');
        const box = document.createElement('div');
        box.innerHTML = html;
        document.body.appendChild(box);
        const cs = getComputedStyle(box.firstElementChild!);
        const out = { width: cs.getPropertyValue(`border-${side}-width`), colour: cs.getPropertyValue(`border-${side}-color`) };
        box.remove();
        return out;
    }, [theme, html, side] as const);
}

/** A colour as the page resolves it on a probe, to compare with a computed border colour. */
async function colour(page: import('@playwright/test').Page, css: string): Promise<string> {
    return page.evaluate((css) => {
        const i = document.createElement('i');
        i.style.color = css;
        document.body.appendChild(i);
        const out = getComputedStyle(i).color;
        i.remove();
        return out;
    }, css);
}

test.beforeEach(async ({ page }) => { await page.goto(HARNESS); });

test('pragmatic: the card top edge is unchanged when no token is set', async ({ page }) => {
    const e = await edge(page, 'pragmatic', '<div class="pdx-surface-card">x</div>', 'top');
    expect(e.width).toBe('3px');
    expect(e.colour).toBe(await colour(page, 'var(--pdx-color-primary)'));
});

test('pragmatic: the card top edge follows --pdx-card-accent-width and -color', async ({ page }) => {
    const e = await edge(page, 'pragmatic',
        '<div class="pdx-surface-card" style="--pdx-card-accent-width: 5px; --pdx-card-accent-color: rgb(10, 200, 30)">x</div>', 'top');
    expect(e.width).toBe('5px');
    expect(e.colour).toBe('rgb(10, 200, 30)');
});

test('pragmatic: --pdx-card-accent-width: 0 takes the edge away', async ({ page }) => {
    const e = await edge(page, 'pragmatic', '<div class="pdx-surface-card" style="--pdx-card-accent-width: 0px">x</div>', 'top');
    expect(e.width).toBe('0px');
});

test('pragmatic-gold: the card left edge follows the same tokens', async ({ page }) => {
    const e = await edge(page, 'pragmatic-gold',
        '<div class="pdx-surface-card" style="--pdx-card-accent-width: 6px; --pdx-card-accent-color: rgb(10, 200, 30)">x</div>', 'left');
    expect(e.width).toBe('6px');
    expect(e.colour).toBe('rgb(10, 200, 30)');
});

test('the .pdx-card-accent class reads the tokens in every theme; a status accent keeps its colour', async ({ page }) => {
    const plain = await edge(page, 'neutral',
        '<div class="pdx-surface-card pdx-card-accent" style="--pdx-card-accent-width: 5px; --pdx-card-accent-color: rgb(10, 200, 30)">x</div>', 'top');
    expect(plain).toEqual({ width: '5px', colour: 'rgb(10, 200, 30)' });
    const danger = await edge(page, 'neutral',
        '<div class="pdx-surface-card pdx-card-accent-danger" style="--pdx-card-accent-width: 5px; --pdx-card-accent-color: rgb(10, 200, 30)">x</div>', 'top');
    expect(danger.width).toBe('5px');
    expect(danger.colour).toBe(await colour(page, 'var(--pdx-color-danger)'));
});

test('pdx-app-layout paints --pdx-app-layout-bg, and --pdx-color-bg when it is unset', async ({ page }) => {
    const [unset, set] = await page.evaluate(() => {
        document.documentElement.setAttribute('pdx-theme', 'pragmatic');
        const box = document.createElement('div');
        box.innerHTML = '<pdx-app-layout></pdx-app-layout><pdx-app-layout style="--pdx-app-layout-bg: rgb(10, 200, 30)"></pdx-app-layout>';
        document.body.appendChild(box);
        const [a, b] = [...box.children].map((el) => getComputedStyle(el).backgroundColor);
        box.remove();
        return [a, b];
    });
    expect(unset).toBe(await colour(page, 'var(--pdx-color-bg)'));
    expect(set).toBe('rgb(10, 200, 30)');
});
