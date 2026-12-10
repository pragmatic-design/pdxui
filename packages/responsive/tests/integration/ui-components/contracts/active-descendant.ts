/**
 * The keyboard runner's `expectActiveDescendant` check: the element the control's
 * aria-activedescendant names, matched against a selector. The id is generated; the element it
 * must reach is not.
 */
import { expect, type Page } from '@playwright/test';

export interface ActiveDescendantExpectation {
    /** The control that carries aria-activedescendant. */
    selector: string;
    /** What the element it names must match. */
    target: string;
}

/** What `selector`'s aria-activedescendant names, and whether that matches `target`. */
async function readActiveDescendant(page: Page, expected: ActiveDescendantExpectation) {
    return page.evaluate(({ selector, target }) => {
        const owner = document.querySelector(selector);
        const id = owner?.getAttribute('aria-activedescendant');
        const el = id ? document.getElementById(id) : null;
        return { id: id ?? null, matches: !!el && el.matches(target), text: el?.textContent?.trim() ?? null };
    }, expected);
}

/**
 * Fails, with `at` in the message, unless the control comes to name an element that matches
 * `target`. Waited for, as the runner's focus checks are: the list a key opens can be a module that
 * is still arriving (pdx-rich-text's suggestions, #1836). One that never names it still fails, at the
 * expect timeout, with what it named last.
 */
export async function expectActiveDescendant(page: Page, at: string, expected: ActiveDescendantExpectation): Promise<void> {
    let found = await readActiveDescendant(page, expected);
    await expect.poll(async () => {
        found = await readActiveDescendant(page, expected);
        return found.matches;
    }, { message: `${at}: ${expected.selector} aria-activedescendant is not ${expected.target}` }).toBe(true)
        .catch((error: Error) => {
            throw new Error(`${at}: ${expected.selector} aria-activedescendant="${found.id}" (${found.text}) is not ${expected.target}\n${error.message}`);
        });
}
