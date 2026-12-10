// The keyboard runner's expectActiveDescendant waits for the attribute, as its focus checks wait for
// the focus (#1836). pdx-rich-text's suggestion list is a chunk loaded the first time a trigger is
// typed, so the active option can be named after the key's frame has settled. Under a full certify
// the scenario server once served that chunk late, and the runner, which read the attribute once,
// found none.
//
// The chunk is held back here on purpose, the way a loaded server holds it, so the check meets the
// list after it arrives.
import { test, expect } from './contracts/fixture';
import { goToScenario } from './contracts/measure';
import { settle } from './contracts/assertions';
import { expectActiveDescendant } from './contracts/active-descendant';
import { scenarioPage } from './contracts/generated/manifests';

/** How long the suggestion chunk is held back: longer than the key's settle, shorter than the expect timeout. */
const LATE_MS = 1500;

const INPUT = 'section:not([hidden]) [data-test="rt-panels"] [data-part="input"]';

test('a suggestion list that arrives after the key still has its first option named', async ({ page }) => {
    let held = 0;
    // A route that serves the chunk LATE_MS after it is asked for: the network's delay, not a wait of the test's.
    await page.route('**/suggestion-controller*', async (route) => {
        held++;
        await new Promise((resolve) => setTimeout(resolve, LATE_MS));
        await route.continue();
    });
    await goToScenario(page, 'rich-text-panels', 'neutral', { page: scenarioPage['rich-text-panels'] });
    await settle(page);
    await page.locator(INPUT).focus();

    for (const key of ['@', 'm', 'a']) {
        await page.keyboard.press(key);
        await settle(page);
    }

    await expectActiveDescendant(page, 'after @ma', { selector: INPUT, target: '.pdx-rt-suggestions [role="option"]:nth-child(1)' });
    // The control: the chunk was asked for and held, so the list did arrive late.
    expect(held, 'the suggestion chunk was not requested, so nothing was late').toBeGreaterThan(0);
});
