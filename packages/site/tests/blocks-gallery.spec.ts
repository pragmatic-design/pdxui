/**
 * The blocks' gallery (#1683): a page per category of the registry `pdx add` copies from, generated
 * in the showcase from packages/blocks and ported here. Each block is rendered live, with its
 * `pdx add` line and its source.
 */
import { test, expect, hydrated } from './fixture';
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';

const BLOCKS = fileURLToPath(new URL('../../blocks/', import.meta.url));
/** Every block of the registry, with its category, read from the registry itself. */
const blocks = readdirSync(BLOCKS, { withFileTypes: true })
    .filter((e) => e.isDirectory() && !['scripts', 'node_modules'].includes(e.name))
    .map((e) => JSON.parse(readFileSync(join(BLOCKS, e.name, 'block.json'), 'utf8')) as { name: string; title: string; category: string });
const slug = (category: string) => category.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
/** The block's tag, by the compiler's rule: a file already named with the prefix keeps its name (`app-frame`). */
const tagOf = (name: string) => (name.startsWith('app-') ? name : `app-${name}`);

test('the registry has blocks to show', () => {
    // A zero here would make every test below pass by checking nothing.
    expect(blocks.map((b) => b.name)).toContain('result-404');
});

test('the blocks index links each category, and the header links the index', async ({ page }) => {
    await page.goto('/blocks');
    await hydrated(page);
    await expect(page.locator('header .site-nav a[href="/blocks"]')).toHaveCount(1);
    for (const category of new Set(blocks.map((b) => b.category))) {
        await expect(page.locator(`.blocks-grid a[href="/blocks/${slug(category)}"]`)).toHaveText(category);
    }
});

for (const block of blocks) {
    test(`${block.name}: its category page renders it live, with its pdx add line and its source`, async ({ page }) => {
        await page.goto(`/blocks/${slug(block.category)}`);
        await hydrated(page);
        const entry = page.locator(`[data-block="${block.name}"]`);
        await expect(entry.locator(tagOf(block.name)).first(), 'the block is not rendered').toBeVisible();
        // Live: the block's own components drew themselves, not only its tag. A visible one: a child
        // can be hidden at this width by design, as the sidebar blocks' menu button is beside the page.
        await expect(entry.locator(`${tagOf(block.name)} > *:visible`).first()).toBeVisible();
        await expect(entry.locator('.block-add')).toHaveText(`npx pdx add ${block.name}`);
        await expect(entry.locator('.source-block code').first()).toContainText('<template>');
    });
}
