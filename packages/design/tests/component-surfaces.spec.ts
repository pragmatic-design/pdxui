import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';

const sheet = (name: string) => readFileSync(new URL('../src/' + name + '.css', import.meta.url), 'utf8');
const component = (name: string) => sheet('components/' + name);

test('Neutral tab rules work without scope and stop at a nested theme', async ({ page }) => {
    const tab = '<pdx-tabs><div data-tab-panel></div></pdx-tabs>';
    await page.setContent('<style>:root{--pdx-color-surface: green}' + component('tabs') + '</style>'
        + tab + '<section pdx-theme="neutral">' + tab + '<aside pdx-theme="material">' + tab + '</aside></section>');
    await expect(page.locator('[data-tab-panel]').first()).toHaveCSS('background-color', 'rgb(0, 128, 0)');
    await expect(page.locator('[data-tab-panel]').nth(1)).toHaveCSS('background-color', 'rgb(0, 128, 0)');
    await expect(page.locator('aside [data-tab-panel]')).not.toHaveCSS('background-color', 'rgb(0, 128, 0)');
    expect(component('tabs')).not.toContain('@scope');
});

test('graph notes and keyboard focus honour theme tokens', async ({ page }) => {
    await page.setContent(`<style>${sheet('tokens')}:root{--pdx-color-text:green;--pdx-color-focus:purple}
        ${component('knowledge-graph-3d')}</style>
        <pdx-knowledge-graph-3d><canvas tabindex="0"></canvas><button data-note>Note</button></pdx-knowledge-graph-3d>`);
    await page.keyboard.press('Tab');
    await expect(page.locator('canvas')).toHaveCSS('outline-color', 'rgb(128, 0, 128)');
    await expect(page.locator('button')).toHaveCSS('color', 'rgb(0, 128, 0)');
    expect(component('knowledge-graph-3d')).not.toMatch(/#[\da-f]{3,8}\b|\bwhite\b(?!-)/i);
});

test('a drag preview clears the modal but stays below notifications', async ({ page }) => {
    await page.setContent(`<style>:root{--pdx-z-modal:70;--pdx-z-toast:90}${component('kanban-tools')}</style>
        <div class="pdx-kanban-header pdx-kanban-preview"></div>`);
    const z = await page.locator('div').evaluate(el => Number(getComputedStyle(el).zIndex));
    expect(z).toBeGreaterThan(70);
    expect(z).toBeLessThan(90);
});

test('keyboard outlines use the theme focus colour', () => {
    const names = ['captcha', 'chat', 'code-scanner', 'speech-button', 'video-player', 'video-editor',
        'map', 'block-editor', 'code-editor', 'diff-viewer', 'knowledge-graph', 'color-gradient'];
    for (const name of names) expect(component(name), name).toContain('var(--pdx-color-focus)');
});

test('the focused controls use the theme colour even when other rules already reference it', async ({ page }) => {
    const controls = {
        captcha: '<div data-part="actions"><button>Verify</button></div>',
        chat: '<button data-command="send">Send</button>',
        'code-scanner': '<button>Camera</button>',
        'speech-button': '<button>Dictate</button>',
        'video-player': '<div data-part="controls"><button data-part="playButton">Play</button></div>',
        'video-editor': '<button data-part="prepare">Prepare</button>',
        map: '<button>Marker</button>',
        'block-editor': '<button>Insert</button>',
        'code-editor': '<button>Find</button>',
        'diff-viewer': '<button>Next</button>',
        'knowledge-graph': '<button>Zoom</button>',
        'color-gradient': '<div data-part="commands"><button>Add</button></div>',
    };
    await page.setContent('<style>' + sheet('tokens') + Object.keys(controls).map(component).join('\n')
        + ':root{--pdx-color-focus:purple}button{color:green}</style>'
        + Object.entries(controls).map(([name, html]) => '<pdx-' + name + '>' + html + '</pdx-' + name + '>').join(''));
    for (const name of Object.keys(controls)) {
        await page.keyboard.press('Tab');
        const button = page.locator('pdx-' + name + ' button');
        await expect(button).toBeFocused();
        const style = await button.evaluate(node => {
            const css = getComputedStyle(node);
            return [css.outlineColor, css.outlineStyle];
        });
        expect.soft(style, name).toEqual(['rgb(128, 0, 128)', 'solid']);
    }
});

test('File Manager keeps an error pane when the preview module and its stylesheet fail', async ({ page }) => {
    await page.setContent('<style>' + sheet('tokens') + component('file-manager') + '</style>'
        + '<div class="pdx-file-manager-body"><p class="pdx-file-manager-preview" data-part="previewError">Failed</p></div>');
    const error = page.locator('p');
    expect(await error.evaluate(node => parseFloat(getComputedStyle(node).paddingInlineStart))).toBeGreaterThan(0);
    await expect(error).toHaveCSS('border-top-style', 'solid');
});

test('Material vertical tabs show a single selected edge', async ({ page }) => {
    await page.setContent('<style>' + sheet('tokens') + component('tabs') + sheet('themes/material') + '</style>'
        + '<section pdx-theme="material"><pdx-tabs orientation="vertical"><div class="pdx-tabs">'
        + '<button class="pdx-tab" aria-selected="true">Layers</button>'
        + '<span class="pdx-tab-indicator"></span></div></pdx-tabs></section>');
    await expect(page.locator('.pdx-tab-indicator')).toHaveCSS('display', 'block');
    await expect(page.locator('button')).toHaveCSS('border-inline-start-width', '0px');
});

test('forced colours preserve dial selection, hand and Gantt marks', async ({ page }) => {
    await page.emulateMedia({ forcedColors: 'active' });
    await page.setContent(`<style>${component('time-dial')}${component('gantt')}</style>
        <div class="pdx-dial-face"><span></span><button aria-pressed="true">8</button><button>9</button></div>
        <pdx-gantt><button data-part="bar"></button><button data-milestone></button></pdx-gantt>`);
    const paint = (selector: string, pseudo?: string) => page.locator(selector).evaluate(
        (el, part) => getComputedStyle(el, part).backgroundColor, pseudo);
    expect(await paint('.pdx-dial-face span')).not.toBe(await paint('.pdx-dial-face'));
    expect(await paint('[aria-pressed]')).not.toBe(await paint('.pdx-dial-face button:last-child'));
    for (const [selector, part] of [['[data-part=bar]', '::after'], ['[data-milestone]', '::before']]) {
        expect(await paint(selector, part)).not.toBe(await paint(selector));
    }
});

test('a native toast action can receive clicks', async ({ page }) => {
    await page.setContent(`<style>${component('toast')}</style><div class="pdx-toast-container"><button>Undo</button></div>`);
    await expect(page.locator('button')).toHaveCSS('pointer-events', 'auto');
});

test('Material overlays the label only for a direct floating control', async ({ page }) => {
    const input = '<pdx-input><input placeholder=" "></pdx-input>';
    const field = (control: string) => '<div class="pdx-form-field"><label class="pdx-field-label">Name</label>'
        + '<div class="pdx-form-field-input">' + control + '</div></div>';
    await page.setContent(`<style>${sheet('themes/material')}</style><section pdx-theme="material">
        <div class="pdx-floating-label">${field(input)}</div>
        <div class="pdx-floating-label">${field('<div>' + input + '</div>')}</div></section>`);
    await expect(page.locator('label').first()).toHaveCSS('grid-row-start', '1');
    await expect(page.locator('label').last()).toHaveCSS('grid-row-start', 'auto');
});

test('a footer can project text or an unlabelled element and hides when empty', async ({ page }) => {
    await page.setContent(`<style>${component('bottom-sheet')}</style>
        <pdx-bottom-sheet><div class="pdx-bottom-sheet">
            <div class="pdx-bottom-sheet-body"></div><div class="pdx-bottom-sheet-footer">Actions</div>
        </div></pdx-bottom-sheet>`);
    const footer = page.locator('.pdx-bottom-sheet-footer');
    await expect(footer).toHaveCSS('display', 'flex');
    await footer.evaluate(node => node.replaceChildren(document.createElement('button')));
    await expect(footer).toHaveCSS('display', 'flex');
    await footer.evaluate(node => node.replaceChildren(document.createElement('slot')));
    await expect(footer).toHaveCSS('display', 'none');
    await footer.evaluate(node => node.replaceChildren());
    await expect(footer).toHaveCSS('display', 'none');
});

for (const name of ['video-player', 'block-editor', 'diff-viewer', 'knowledge-graph']) {
    test(name + ' leaves application surfaces and nested slider geometry intact', async ({ page }) => {
        await page.setContent(`<style>
            @layer surfaces { .pdx-button { padding: 17px; border: 5px solid; }
                .pdx-slider-label { padding: 13px; } }
            @layer components { ${component(name)} }
        </style>
        <pdx-${name}><button class="pdx-button">Send</button>
            <pdx-slider><span class="pdx-slider-label">42</span></pdx-slider>
        </pdx-${name}>`);
        await expect(page.locator('button')).toHaveCSS('border-top-width', '5px');
        await expect(page.locator('button')).toHaveCSS('padding-top', '17px');
        await expect(page.locator('span')).toHaveCSS('padding-top', '13px');
    });
}
